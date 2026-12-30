"""Read-only Atlas alert feed. A cursor is the last consumed ledger sequence per project."""
from contextlib import closing
import json
import sqlite3
from urllib.parse import parse_qs

import projects
import store


PAGE = 200
MAX_CURSOR = 2**53 - 1
# Look at consecutive event states, not today's task or inferred parent status.
# Strings embedded in the event payload (proof, files, notes) stay in SQLite.
TRANSITIONS = """
SELECT seq, task_id, at, reason, desk,
       json_extract(result, '$.title') AS title,
       json_extract(result, '$.description') AS description,
       json_extract(result, '$.next') AS next_action,
       json_extract(result, '$.status') AS status
FROM events
WHERE seq > ? AND seq <= ?
  AND action NOT IN ('seed', 'hierarchy', 'note', 'delete')
  AND json_extract(result, '$.status') IN ('testing','blocked','review','human_review','done')
  AND json_extract(prior, '$.status') <> json_extract(result, '$.status')
"""


def _preview(value):
    if not isinstance(value, str):
        return ""
    return value if len(value) <= 250 else value[:249] + "…"


def _cursor_map(pairs):
    out = {}
    for key, value in pairs:
        if key in out or type(value) is not int or not 0 <= value <= MAX_CURSOR:
            raise ValueError("Invalid cursor")
        projects._validate(key)
        out[key] = value
    return out


def parse_query(query):
    if not query:
        return {}, None
    params = parse_qs(query, keep_blank_values=True, strict_parsing=True, max_num_fields=1)
    if len(params) != 1 or not params.keys() <= {"cursors", "before"}:
        raise ValueError("Supply either cursors or before")
    field, (raw,) = next(iter(params.items()))
    try:
        values = json.loads(raw, object_pairs_hook=_cursor_map)
    except RecursionError as exc:
        raise ValueError("Invalid cursor map") from exc
    if not isinstance(values, dict):
        raise ValueError("Expected a cursor map")
    return (values, None) if field == "cursors" else ({}, values)


def _page(path, cursor, before):
    """A single read snapshot covers both the head and the bounded transition page."""
    if not path.is_file():
        if cursor or before:
            # This project previously had history. Keep its position while storage is absent.
            raise FileNotFoundError("Previously loaded ledger is offline")
        return [], cursor or 0, False
    # store.transaction() can create files or install schema guards, even on a read.
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        head = store.last_seq(db)
        if head < (cursor or before or 0):
            raise ValueError("Ledger is older than the requested history")
        if cursor == head:
            return [], cursor, False
        if cursor is None:
            upper = head if before is None else min(head, before - 1)
            rows = db.execute(TRANSITIONS + " ORDER BY seq DESC LIMIT ?", (0, upper, PAGE + 1)).fetchall()
            return rows[:PAGE][::-1], head, len(rows) > PAGE
        rows = db.execute(TRANSITIONS + " ORDER BY seq LIMIT ?", (cursor, head, PAGE + 1)).fetchall()
        # When more transitions are pending, never jump past the last one returned.
        more = len(rows) > PAGE
        return rows[:PAGE], rows[PAGE - 1]["seq"] if more else head, more


def feed(cursors, before=None):
    """Called under serve.lock. Save and restore the process-global project context."""
    alerts, positions, older, unavailable = [], {}, {}, []
    more = False
    previous = store.PROJECT, store.DB
    try:
        for project in projects.project_list():
            key = project["id"]
            if before is not None and key not in before:
                continue
            cursor = cursors.get(key) if before is None else None
            try:
                projects.select_project(key, initialize_demo=False)
                rows, head, pending = _page(store.DB, cursor, before[key] if before is not None else None)
            except (OSError, ValueError, sqlite3.Error):
                # One disconnected volume must not suppress the other boards or lose its position.
                unavailable.append(key)
                if before is not None:
                    older[key] = before[key]
                elif cursor is not None:
                    positions[key] = cursor
                continue
            if before is None:
                positions[key] = head
            if pending:
                if cursor is None:
                    older[key] = rows[0]["seq"]
                else:
                    more = True
            for row in rows:
                label = store.actor_label(row["reason"])
                alerts.append(dict(
                    project=key, project_name=project["name"], seq=row["seq"],
                    task_id=row["task_id"], title=row["title"], status=row["status"],
                    description=_preview(row["description"]), next=_preview(row["next_action"]),
                    at=row["at"], reason=label["step"], desk=row["desk"],
                    tool=label["tool"], chat=label["chat"], model=label["model"],
                ))
    finally:
        store.PROJECT, store.DB = previous
    alerts.sort(key=lambda a: (a["at"], a["project"], a["seq"]))
    result = dict(alerts=alerts, cursors=positions, more=more, older=older)
    if unavailable:
        result["unavailable"] = unavailable
    return result
