"""Read-only research projection over the existing project journal."""
import re

FIELDS = ("hypothesis", "baseline", "result", "cost", "failure", "decision")


def is_research(t):
    fields = t.get("custom_fields")
    return str(t.get("area", "")).strip().casefold() == "research" or (
        isinstance(fields, list) and any(
            isinstance(f, dict) and f.get("id") == "work_kind" and
            str(f.get("value", "")).strip().casefold() == "research" for f in fields))


def related(t):
    """Soft IDs never participate in the dependency graph. Never parse arbitrary notes."""
    ids = {}
    for f in t.get("custom_fields", ()):
        if f["id"] == "related_tasks" or f.get("label", "").strip().casefold() == "related tasks":
            for value in f["value"].split(","):
                key = value.strip()
                if key != t["id"] and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,79}", key):
                    ids[key] = None
    return list(ids)


_INDEX_IDS = frozenset((*FIELDS, "work_kind", "related_tasks", "resources", "milestone",
                        "priority", "test", "pass", "owner-feedback"))
_INDEX_LABELS = frozenset((*FIELDS, "related tasks"))


def compact_study(t):
    """Drop unrelated replay payloads from read-only agent projections, never from a write."""
    if is_research(t) and t.get("custom_fields"):
        t["custom_fields"] = [f for f in t["custom_fields"]
                              if f["id"] in _INDEX_IDS or f["label"].strip().casefold() in _INDEX_LABELS]
    return t


def references(tasks, key):
    n = sum(1 for t in tasks if is_research(t) and key in related(t))
    if not n:
        return {}
    return {"related_research": {"count": n, "lookup": "roadmap_research", "related_to": key}}


def fields(t):
    custom = t.get("custom_fields", ())
    by_id = {f["id"]: f["value"] for f in custom}
    by_label = {f["label"].strip().casefold(): f["value"] for f in custom}
    return {key: by_id.get(key) or by_label.get(key) or None for key in FIELDS}


def index(task_id=None, related_to=None, status=None, search="", limit=10, offset=0):
    import store
    from agent_instructions import decision_check

    store.number(limit, 1, 100)
    store.number(offset)
    store.check(status is None or status in store.STATUSES, "Invalid status")
    search = store.text(search, "search", 160).casefold()
    if related_to is not None:
        store.ident(related_to)
    if task_id is not None:
        store.ident(task_id)
        store.check(not (related_to or search or status or offset), "Use task_id alone for research detail")
    snap = store.snapshot(limit=0, agent=True)
    db = {t["id"]: t for t in snap["tasks"]}
    records = [t for t in db.values() if is_research(t)]
    held = store.reservations(db.values())

    def link_state(key):
        return "present" if key in db else "deleted" if key in snap["deleted"] else "missing"

    def brief(t):
        row = {k: t[k] for k in ("id", "revision", "status", "title", "owner") if t.get(k)}
        if t["status"] != "done" and not store.has_claim(t):
            row.pop("owner", None)
        needs = [k for k in t.get("effective_dependencies", t["dependencies"]) if db[k]["status"] != "done"]
        busy = sorted({held[r] for r in store.resources(t) if r in held and held[r] != t["id"]})
        if needs:
            row["waiting_on"] = needs
        if busy:
            row["resource_holders"] = busy
        row["available"] = bool(t["status"] in ("open", "unfinished") and t["description"]
                                and t["next"] and store.released(t) and not busy and not needs)
        return row

    if task_id is not None:
        t = db.get(task_id)
        store.check(t and is_research(t), "Unknown research task")
        item = dict(brief(t), **fields(t), evidence=t["evidence"],
                    related_tasks={k: link_state(k) for k in related(t)})
        return dict(seq=snap["seq"], task=item,
                    decision_check=decision_check(t["status"]))

    terms = search.split()

    def matches_text(t):
        # Words can span fields. Do not search replay code or open evidence files.
        values = (t["id"], t["title"], t["description"], *fields(t).values(),
                  *related(t), *t["evidence"])
        summary = " ".join(filter(None, values)).casefold()
        return all(term in summary for term in terms)

    matches = [t for t in records if (not status or t["status"] == status)
               and (not related_to or related_to in related(t))
               and (not search or matches_text(t))]
    matches.sort(key=lambda t: t["id"])
    result = dict(seq=snap["seq"], total=len(matches), tasks=[brief(t) for t in matches[offset:offset+limit]])
    if related_to:
        result["target"] = {"id": related_to, "state": link_state(related_to)}
    return result
