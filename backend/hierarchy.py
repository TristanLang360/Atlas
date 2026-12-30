"""Hierarchical task membership and derived completion gates.

Only parent_id is journaled. Children and progress are computed from current
heads, so old records and individual task acceptance remain authoritative.
"""


def children_of(tasks):
    children = {key: [] for key in tasks}
    for task in tasks.values():
        parent = task.get("parent_id")
        if parent in children:
            children[parent].append(task["id"])
    return children


def dependency_map(tasks):
    children = children_of(tasks)
    return {key: list(dict.fromkeys(task["dependencies"] + children[key]))
            for key, task in tasks.items()}


def public_tasks(tasks):
    children = children_of(tasks)
    dependencies = dependency_map(tasks)
    result = {}
    for key, task in tasks.items():
        row = dict(task)
        if children[key]:
            pending = list(children[key])
            descendants = []
            while pending:
                child = pending.pop()
                descendants.append(child)
                pending.extend(children[child])
            leaves = [child for child in descendants if not children[child]]
            row.update(children=children[key], effective_dependencies=dependencies[key],
                       progress={"total": len(leaves),
                                 "done": sum(tasks[child]["status"] == "done" for child in leaves),
                                 "gates_total": len(descendants),
                                 "gates_done": sum(tasks[child]["status"] == "done" for child in descendants)})
        result[key] = row
    return result


def parent_change(old, new, tasks):
    """Identify affected parents; eligibility and revision checks occur in the write transaction."""
    before = (old or {}).get("parent_id") or ""
    after = (new or {}).get("parent_id") or ""
    if before == after:
        return []
    return [tasks[key] for key in dict.fromkeys((before, after)) if key in tasks]
