from contextlib import closing
from datetime import datetime, timedelta
import sqlite3
from unittest.mock import patch
from support import AtlasCase
import projects

DAY = datetime(2026, 1, 1, 9)


def count(path):
    with closing(sqlite3.connect(path)) as db:
        return db.execute("SELECT count(*) FROM events").fetchone()[0]


class Backup(AtlasCase):
    def setUp(self):
        super().setUp()
        import backup
        self.backup = backup
        folder = self.home.parent / "Fieldwork"
        folder.mkdir()
        projects.register_project("fieldwork", "Fieldwork", folder)

    def folders(self):
        return sorted(p.name for p in (self.home / "backups").iterdir())

    def test_a_backup_includes_changes_still_in_the_write_ahead_log(self):
        path = self.home / "projects" / "demo" / "roadmap.sqlite"
        with closing(sqlite3.connect(path)) as reader:
            reader.execute("BEGIN")
            reader.execute("SELECT * FROM events").fetchall()
            self.write("claim", thread_id="a")
            self.assertGreater(path.with_name(path.name + "-wal").stat().st_size, 0)
            result = self.backup.create(DAY)
        self.assertEqual(count(result["path"] / "projects" / "demo" / "roadmap.sqlite"), 4)

    def test_a_backup_includes_the_project_registry(self):
        result = self.backup.create(DAY)
        with closing(sqlite3.connect(result["path"] / "projects.sqlite")) as db:
            self.assertEqual(db.execute("SELECT id FROM projects").fetchall(), [("fieldwork",)])

    def test_a_project_without_a_journal_is_not_a_failure(self):
        result = self.backup.create(DAY)
        self.assertEqual((result["saved"], result["failed"]), (["registry", "demo"], []))

    def test_one_damaged_project_does_not_stop_the_others(self):
        bad = self.home / "projects" / "fieldwork" / "roadmap.sqlite"
        bad.parent.mkdir()
        bad.write_bytes(b"not a database" * 100)
        result = self.backup.create(DAY)
        self.assertEqual((result["saved"], result["failed"]), (["registry", "demo"], ["fieldwork"]))
        self.assertFalse((result["path"] / "projects" / "fieldwork" / "roadmap.sqlite").exists())

    def test_daily_backs_up_once_per_day(self):
        self.assertIsNotNone(self.backup.daily(DAY))
        self.assertIsNone(self.backup.daily(DAY + timedelta(hours=8)))
        self.assertIsNotNone(self.backup.daily(DAY + timedelta(days=1)))

    def test_only_the_newest_fourteen_are_kept(self):
        for n in range(16):
            self.backup.create(DAY + timedelta(days=n))
        names = self.folders()
        self.assertEqual((len(names), names[0][:10]), (14, "2026-01-03"))

    def test_pruning_leaves_other_folders_alone(self):
        keep = self.home / "backups" / "my copy"
        keep.mkdir(parents=True)
        for n in range(15):
            self.backup.create(DAY + timedelta(days=n))
        self.assertTrue(keep.is_dir())

    def test_timestamp_alone_neither_suppresses_nor_owns_a_backup(self):
        keep = self.home / "backups" / DAY.strftime(self.backup.STAMP)
        keep.mkdir(parents=True)
        note = keep / "personal.txt"
        note.write_text("keep me")
        with patch.object(self.backup, "KEEP", 1):
            self.assertIsNotNone(self.backup.daily(DAY))
            self.backup.daily(DAY + timedelta(days=1))
        self.assertEqual(note.read_text(), "keep me")

    def test_partial_snapshots_retry_and_never_evict_last_complete_copy(self):
        initial = self.backup.create(DAY)
        copy = self.backup._copy

        def failure(source, target):
            if source.parent.name == "demo":
                raise OSError("temporary failure")
            copy(source, target)

        with patch.object(self.backup, "KEEP", 2):
            with patch.object(self.backup, "_copy", failure):
                for i in range(1, 5):
                    result = self.backup.daily(DAY + timedelta(days=i))
                    self.assertEqual(result["failed"], ["demo"])
            self.assertEqual(count(initial["path"] / "projects/demo/roadmap.sqlite"), 3)
            self.assertEqual(len(self.folders()), 3)
            retry = self.backup.daily(DAY + timedelta(days=4, hours=1))
            self.assertEqual(retry["failed"], [])
            self.assertEqual(count(retry["path"] / "projects/demo/roadmap.sqlite"), 3)

    def test_missing_previous_journal_is_partial(self):
        self.backup.create(DAY)
        journal = self.home / "projects/demo/roadmap.sqlite"
        journal.rename(journal.with_suffix(".offline"))
        self.assertEqual(self.backup.create(DAY + timedelta(days=1))["failed"], ["demo"])

    def test_transient_publish_failure_retries(self):
        partial = self.home / "staging"
        partial.mkdir()
        destination = self.home / "final"
        rename = type(partial).rename
        with patch.object(type(partial), "rename",
                          side_effect=[PermissionError("busy"), destination]) as call:
            self.assertEqual(self.backup._publish(partial, destination), destination)
            self.assertEqual(call.call_count, 2)
