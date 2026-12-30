"""Project-owned milestone data, shared by every Atlas view and agent."""
import hashlib
import json
import re
from pathlib import Path
from hierarchy import dependency_map
from research import is_research


def load(root, record=None):
    if record and "milestones" in record:
        milestones = record["milestones"]
        return validate(milestones), digest(milestones)
    path = Path(root) / "docs" / "atlas-milestones.json"
    if not path.is_file():
        return [], ""
    if path.resolve() != path or path.stat().st_size > 262144:
        raise ValueError("Invalid milestone file")
    raw = path.read_bytes()
    value = json.loads(raw)
    milestones = validate(value.get("milestones"))
    return milestones, digest(milestones)


def digest(milestones):
    return hashlib.sha256(json.dumps(milestones, sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]


def validate(milestones):
    if not isinstance(milestones, list) or len(milestones) > 100:
        raise ValueError("Expected milestone list")
    ids, assigned = set(), set()
    for m in milestones:
        if not isinstance(m, dict) or set(m) != {"id", "title", "question", "gate", "tasks"}:
            raise ValueError("Invalid milestone fields")
        key = m["id"]
        if not isinstance(key, str) or not re.fullmatch(r"[a-z0-9-]{1,48}", key) or key in ids:
            raise ValueError("Invalid or duplicate milestone ID")
        ids.add(key)
        for field, maximum in (("title", 80), ("question", 180), ("gate", 500)):
            if not isinstance(m[field], str) or not 0 < len(m[field].strip()) <= maximum:
                raise ValueError("Incomplete milestone: " + key)
        if not isinstance(m["tasks"], list):
            raise ValueError("Expected task list: " + key)
        for task_id in m["tasks"]:
            if not isinstance(task_id, str) or not task_id or task_id in assigned:
                raise ValueError("Duplicate milestone task: " + str(task_id))
            assigned.add(task_id)
    return milestones


def placement(tasks, milestones):
    placed = {key: i for i, m in enumerate(milestones) for key in m["tasks"]}
    known = {m["id"]: i for i, m in enumerate(milestones)}
    for task in tasks:
        override = next((f["value"] for f in task.get("custom_fields", []) if f["id"] == "milestone"), "")
        if override in known:
            placed[task["id"]] = known[override]
    # Children without an explicit placement inherit their nearest placed ancestor.
    pending = {t["id"]:t.get("parent_id") for t in tasks if t.get("parent_id") and t["id"] not in placed}
    while pending:
        inherited = {key:placed[parent] for key,parent in pending.items() if parent in placed}
        if not inherited:
            break
        placed.update(inherited)
        for key in inherited:
            del pending[key]
    return placed


def note(db):
    row = db.execute("SELECT e.result FROM heads h JOIN events e USING(seq) WHERE h.task_id='NOTE-PLAN'").fetchone()
    return json.loads(row[0]) if row else None


def conflicts(tasks, milestones):
    placed = placement(tasks, milestones)
    links = dependency_map({t["id"]:t for t in tasks})
    # Research may lack a delivery stage. Follow actual gates through those
    # nodes so a delivery -> research -> later delivery chain is still caught.
    research = {t["id"] for t in tasks if is_research(t)}
    errors = []
    for task in tasks:
        key = task["id"]
        if key not in placed:
            continue
        if key in research:
            # An explicitly placed child of a delivery task still shares its stage.
            parent = task.get("parent_id")
            if parent in placed and parent not in research and placed[key] < placed[parent]:
                errors.append([key, parent])
            continue
        pending = list(links[key])
        seen = set()
        while pending:
            d = pending.pop()
            if d in seen:
                continue
            seen.add(d)
            if d in research:
                pending.extend(links[d])
            if d in placed and placed[d] > placed[key]:
                errors.append([d, key])
        parent = task.get("parent_id")
        if parent in placed and placed[key] < placed[parent]:
            errors.append([key, parent])
    return errors
