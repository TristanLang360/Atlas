"""Atlas local project registry. Registration is a local CLI action only.

Store paths are process globals. Concurrent callers must serialize the entire
select_project + store operation, including evidence checks, with the same lock.
"""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import re
import sqlite3
import stat
import unicodedata

import store

from paths import HOME, DEMO
_RESERVED = re.compile(r"con|prn|aux|nul|com[0-9]|lpt[0-9]")


def _validate(slug, name=None):
    if (not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", slug)
            or _RESERVED.fullmatch(slug)):
        raise ValueError("Use a short lowercase project ID with letters, digits, hyphens or underscores")
    if name is not None and (
        not isinstance(name, str) or not 1 <= len(name) <= 80 or name.strip() != name
        or any(unicodedata.category(c).startswith("C") or c in "\\/<>:" for c in name)
    ):
        raise ValueError("Use a short display name without paths or control characters")


def _folder(raw):
    if not isinstance(raw, (str, Path)):
        raise ValueError("Provide the absolute path of an existing local project folder")
    path = Path(raw)
    if not path.is_absolute() or path.drive.startswith("\\\\") or str(path).startswith("//"):
        raise ValueError("Provide the absolute path of an existing local project folder")
    if os.name == "nt":
        import ctypes
        if ctypes.windll.kernel32.GetDriveTypeW(path.anchor) not in (2, 3, 6):
            raise ValueError("A local project folder is required")
    try:
        path = path.resolve(strict=True)
    except (OSError, RuntimeError) as exc:
        raise ValueError("Project folder unavailable") from exc
    if path == path.parent or path.drive.startswith("\\\\") or not path.is_dir():
        raise ValueError("Choose an existing local project directory below a drive root")
    return path


def _storage(*parts):
    """Reject a local redirect from a database or parent to another project."""
    path = HOME.parent
    if not path.is_absolute():
        raise ValueError("Atlas local storage is unavailable")
    for part in (HOME.name, *parts):
        path = path / part
        try:
            info = path.lstat()
        except FileNotFoundError:
            continue
        if (stat.S_ISLNK(info.st_mode)
                or getattr(info, "st_file_attributes", 0) & getattr(stat,"FILE_ATTRIBUTE_REPARSE_POINT",0)
                or (stat.S_ISREG(info.st_mode) and info.st_nlink > 1)):
            raise ValueError("Atlas storage must not be linked to another location")
    return path


def _entries(db):
    projects = {"demo": ("Example project", DEMO)}
    if db is not None:
        for key, name, root in db.execute("SELECT id, name, root FROM projects ORDER BY id"):
            _validate(key, name)
            if key in projects or not Path(root).is_absolute() or Path(root) == DEMO:
                raise ValueError("Invalid Atlas registry entry")
            projects[key] = (name, Path(root))
    return projects


def _read():
    manifest = _storage("projects.sqlite")
    if not manifest.exists():
        return _entries(None)
    with closing(sqlite3.connect(manifest.as_uri() + "?mode=ro", uri=True, timeout=8)) as db:
        return _entries(db)


def project_list():
    """Do not publish the local paths in responses."""
    return [{"id": key, "name": row[0]} for key, row in _read().items()]


def register_project(slug, name, root):
    """Bind a stable ID once. Never derive a database location from the project folder."""
    if name is None:
        raise ValueError("A display name is required")
    _validate(slug, name)
    folder = _folder(root)
    if slug == "demo" or folder == DEMO:
        raise ValueError("Example project is already registered")
    manifest = _storage("projects.sqlite")
    manifest.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(manifest, timeout=8)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS projects("
                   "id TEXT PRIMARY KEY, name TEXT NOT NULL, root TEXT NOT NULL UNIQUE)")
        db.execute("BEGIN IMMEDIATE")
        for key, (label, path) in _entries(db).items():
            if key == slug and label == name and path == folder:
                return {"id": slug, "name": name}
            if key == slug or path == folder or name.casefold() == label.casefold():
                raise ValueError("Project ID, display name or folder already registered")
        db.execute("INSERT INTO projects VALUES(?,?,?)", (slug, name, str(folder)))
    return {"id": slug, "name": name}


def select_project(slug=None, *, initialize_demo=True):
    """Return the registered ID. An unrecognized working directory has no fallback."""
    entries = _read()
    if slug is None:
        cwd = Path.cwd().resolve(strict=True)
        matches = [key for key, (_, root) in entries.items() if cwd.is_relative_to(root)]
        if not matches:
            raise ValueError("No Atlas project here. Start in a registered folder or select a registered ID")
        slug = max(matches, key=lambda k: len(entries[k][1].parts))
    _validate(slug)
    if slug not in entries:
        raise ValueError("Unknown Atlas project ID")
    if slug == "demo" and initialize_demo:
        _storage("Example").mkdir(parents=True,exist_ok=True)
    folder = entries[slug][1]
    if _folder(folder) != folder:
        raise ValueError("The project folder has moved")
    db = _storage("projects", slug, "roadmap.sqlite")
    store.PROJECT, store.DB = folder, db
    if slug == "demo" and initialize_demo:
        from demo import initialize
        initialize()
    return slug


def main():
    parser = argparse.ArgumentParser(description="Manage local Atlas projects")
    sub = parser.add_subparsers(dest="command", required=True)
    add = sub.add_parser("register")
    add.add_argument("slug")
    add.add_argument("name")
    add.add_argument("root")
    sub.add_parser("list")
    args = parser.parse_args()
    try:
        value = project_list() if args.command == "list" else register_project(args.slug, args.name, args.root)
    except (OSError, ValueError, sqlite3.Error) as exc:
        parser.error(str(exc))
    print(json.dumps(value))


if __name__ == "__main__":
    main()
