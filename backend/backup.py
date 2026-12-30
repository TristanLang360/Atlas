"""Dated copies of the registry and every project journal, taken while Atlas is in use."""
from contextlib import closing
from datetime import datetime
import re
import shutil
import sqlite3
import sys
import time

import projects

KEEP = 14
STAMP = "%Y-%m-%d_%H%M%S"
_NAME = re.compile(r"\d{4}-\d{2}-\d{2}_\d{6}")


def _existing(root):
    """Finished backups, oldest first. Anything else in the folder belongs to the user."""
    if not root.is_dir():
        return []
    return sorted((p for p in root.iterdir() if _NAME.fullmatch(p.name) and p.is_dir()),
                  key=lambda p: p.name)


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
    partial = root / (name + ".partial")
    partial.mkdir(mode=0o700)
    saved, failed = [], []
    try:
        sources = [("registry", ("projects.sqlite",))]
        sources += [(p["id"], ("projects", p["id"], "roadmap.sqlite")) for p in projects.project_list()]
        for label, parts in sources:
            try:
                source = projects._storage(*parts)
                if not source.exists():
                    continue
                _copy(source, partial.joinpath(*parts))
                saved.append(label)
            except (OSError, ValueError, sqlite3.Error):
                failed.append(label)
        if not saved:
            raise OSError("Nothing could be backed up")
        path = partial.rename(root / name)
    except BaseException:
        shutil.rmtree(partial, ignore_errors=True)
        raise
    for old in _existing(root)[:-KEEP]:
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
