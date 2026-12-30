"""Dated copies of the registry and every project journal, taken while Atlas is in use."""
from contextlib import closing
from datetime import datetime
import json
import re
import shutil
import sqlite3
import sys
import time

import projects

KEEP = 14
STAMP = "%Y-%m-%d_%H%M%S"
_NAME = re.compile(r"\d{4}-\d{2}-\d{2}_\d{6}(?:_\d{6})?")
_MANIFEST = "atlas-backup-v1.json"


def _existing(root, *, complete=True):
    """Only Atlas snapshots with a valid final manifest enter rotation."""
    if not root.is_dir():
        return []
    found = []
    for path in root.iterdir():
        if not _NAME.fullmatch(path.name):
            continue
        try:
            marker = projects._storage("backups", path.name, _MANIFEST)
            data = json.loads(marker.read_text(encoding="utf-8"))
            if (isinstance(data, dict) and data.get("atlas_backup") == path.name
                    and isinstance(data.get("saved"), list) and data["saved"]
                    and isinstance(data.get("failed"), list)
                    and (not data["failed"]) == complete):
                found.append(path)
        except (OSError, ValueError):
            continue
    return sorted(found)


def _publish(partial, path):
    # Windows indexers may briefly hold a handle after SQLite closes.
    for delay in (0.025, 0.05, 0.1, 0.2, 0.4, None):
        try:
            return partial.rename(path)
        except PermissionError:
            if delay is None or path.exists():
                raise
            time.sleep(delay)


def _copy(source, target):
    """SQLite's online backup includes committed changes a plain file copy would miss."""
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True, timeout=8)) as live, \
                closing(sqlite3.connect(target)) as copy:
            live.backup(copy)
            if copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise sqlite3.DatabaseError("Backup failed its integrity check")
    except (OSError, sqlite3.Error):
        target.unlink(missing_ok=True)
        raise


def create(now=None):
    """Save every readable database, then drop backups beyond the newest KEEP."""
    root = projects._storage("backups")
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    name = (now or datetime.now()).strftime(STAMP)
    if (root / name).exists():
        name += datetime.now().strftime("_%f")
    partial = projects._storage("backups", name + ".partial")
    partial.mkdir(mode=0o700)
    saved, failed = [], []
    try:
        complete = _existing(root)
        last = complete[-1] if complete else None
        sources = [("registry", ("projects.sqlite",))]
        sources += [(p["id"], ("projects", p["id"], "roadmap.sqlite")) for p in projects.project_list()]
        for label, parts in sources:
            try:
                source = projects._storage(*parts)
                try:
                    source.stat()
                except FileNotFoundError:
                    # A newly registered project can legitimately have no journal.
                    # Losing a previously backed-up database is different.
                    if last and last.joinpath(*parts).is_file():
                        failed.append(label)
                    continue
                _copy(source, partial.joinpath(*parts))
                saved.append(label)
            except (OSError, ValueError, sqlite3.Error):
                failed.append(label)
        if not saved:
            raise OSError("Nothing could be backed up")
        manifest = dict(atlas_backup=name, saved=saved, failed=failed)
        (partial / _MANIFEST).write_text(json.dumps(manifest), encoding="utf-8")
        path = _publish(partial, root / name)
    except BaseException:
        shutil.rmtree(partial, ignore_errors=True)
        raise
    # A partial snapshot must never evict a successful restore point.
    for old in _existing(root, complete=not failed)[:-KEEP]:
        shutil.rmtree(old, ignore_errors=True)
    return {"path": path, "saved": saved, "failed": failed}


def daily(now=None):
    """Create today's backup unless one already exists."""
    now = now or datetime.now()
    today = now.strftime("%Y-%m-%d")
    if any(p.name.startswith(today) for p in _existing(projects._storage("backups"))):
        return None
    return create(now)


def run_daily(interval=3600):
    """Loop for the board's background thread. A failure is reported and retried."""
    while True:
        try:
            result = daily()
            if result and result["failed"]:
                print("Atlas backup skipped: " + ", ".join(result["failed"]), file=sys.stderr, flush=True)
        except Exception as failure:
            print(f"Atlas backup failed: {failure}", file=sys.stderr, flush=True)
        time.sleep(interval)
