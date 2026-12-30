"""Revision-checked local edits. Independent review still closes completed work."""
import json
import store
import commands

USER = ('Local-user', 'atlas-board', 'local')
TEXT = {'title':160,'description':2048,'next':2048,'technology':2048,'blocker':2048,
        'codename':60,'test':2048,'pass':2048,'agent':50,'reasoning':32,'why':1024}
NOTES = {'title':90,'description':2048}


def save(data):
    if isinstance(data,dict) and "delete" in data:
        return delete_task(data)
    if isinstance(data,dict) and "release" in data:
        return owner_release(data)
    if isinstance(data,dict) and ("status" in data or "feedback" in data):
        return owner_edit(data)
    check = store.check
    check(isinstance(data,dict) and set(data)=={'id','revision','patch'}, 'Expected id, revision and patch')
    key = store.ident(data['id'])
    rev = store.number(data['revision'])
    patch = data['patch']
    note = key.startswith('NOTE-')
    limits = NOTES if note else {**TEXT, "custom_fields": 0}
    check(isinstance(patch,dict) and patch and patch.keys() <= limits.keys(), 'Only editable text can change')
    patch = {k:v if k == "custom_fields" else store.text(v,k,limits[k],k == "title" and not note)
             for k,v in patch.items()}
    with store.transaction(True) as db:
        result = db.execute('SELECT result FROM events JOIN heads USING(seq) WHERE heads.task_id=?',(key,)).fetchone()
        old = json.loads(result[0]) if result else None
        check((old or {}).get('revision',0)==rev,'This changed since you opened it. Copy your draft or reload the latest version.')
        if note:
            check(old is not None or set(patch)==set(NOTES), 'Supply the title and note text')
            new = dict(old or {'id':key,'status':'note'}, **patch)
            action = 'note'
            reason = new['title']+' â€” '+new['description'][:300]
        else:
            check(old and old['status']!='deleted', 'Unknown task')
            check(old['status']!='done','Reopen completed work before changing its brief.')
            new = dict(old, **patch)
            if patch.get('codename'):
                aliases = commands.guide('codes.json')
                for other,t in store.current(db).items():
                    if other!=key:
                        check(new['codename'].casefold() not in (other.casefold(),t.get('codename',aliases.get(other,'')).casefold()),
                              'That codename is already in use.')
            if 'blocker' in patch:
                if new['blocker']:
                    new['status'] = 'blocked'
                elif old['status'] == 'blocked':
                    new['status'] = 'open'
                if old['status'] != new['status']:
                    _check_transition(old, new, store.current(db), db)
            store.validate(new, require_brief=False)
            action = 'edit'
            reason = 'Edited '+', '.join({'next':'next action','pass':'pass condition','why':'assignment guidance','agent':'suggested agent','custom_fields':'custom fields'}.get(k,k) for k in patch)+'.'
            if old['status'] != new['status']:
                reason += ' Status: '+old['status']+' â†’ '+new['status']+'.'
            if 'title' in patch:
                reason += ' '+old['title']+' â†’ '+new['title']
        check(new!=old,'Nothing changed')
        new['revision']=rev+1
        return store.append(db,USER,action,reason,old,new)


def _check_transition(old, new, tasks, db):
    check = store.check
    status = new["status"]
    key = old["id"]
    check(not old["claim_thread"], f"Claimed by {old['owner']}. Ask that agent to release the task first.")
    check(old["status"] != "replaced", "Follow the replacement task. Its dependency links have already moved.")
    check(status != "replaced", "Use roadmap_restructure to create and link a replacement first.")
    check(status != old["status"], "This is already the current status.")
    # Old completed records may identify a previous reviewer in owner without a live claim.
    new.update(owner="", claim_thread="")
    new.pop("early_start", None)
    if old["status"] == "done":
        links = store.dependency_map(tasks)
        for item in tasks.values():
            check(item["status"] != "done" or key not in links[item["id"]],
                  f"Reopen completed dependent {item['id']} first.")
        new.pop("proof", None)
    if status == "review":
        check(not store.review_policy(db, key)[0], "Human review remains required. Choose Needs you.")
    tasks[key] = new
    store.check_graph(tasks)
    if status in ("active", "testing", *store.REVIEWS):
        store.check_prerequisites(new, tasks)
        store.check_resources(new, tasks)


def _approve(data, db, old, tasks):
    check = store.check
    key = old["id"]
    check(not old["claim_thread"], f"Ask {old['owner']} to release the task for review first.")
    check(old["status"] in store.REVIEWS, "Submit this task for review before approving completion.")
    check(data.get("confirm") == key, "Confirm the exact task ID to approve completion.")
    decision = store.text(data.get("reason"), "owner decision", 400, True)
    check(not old.get("owner_approval"), "Already approved. An independent reviewer must check this revision.")
    check(not old["blocker"], "Resolve the blocker before approving completion.")
    store.check_graph(tasks)
    store.check_prerequisites(old, tasks)
    check(store.review_policy(db, key)[1], "An identified implementer must submit the task for review first.")
    check(old["evidence"], "Attach the tested evidence before requesting approval.")
    receipts = {}
    for path in old["evidence"]:
        try:
            receipts[path] = store.receipt(path)
        except ValueError:
            continue
    check(receipts, "No available project evidence file. Ask the implementer to attach one.")
    revision = old["revision"] + 1
    approval = dict(decision=decision, reference=f"atlas-owner:{key}:{revision}",
                    review_revision=old["revision"], evidence=receipts)
    new = dict(old, revision=revision, status="human_review", owner_approval=approval)
    store.validate(new)
    event = store.append(db, USER, "owner_approval", "Owner approved for independent review. " + decision, old, new)
    return dict(event, pending_review=True,
                message="Owner approval recorded. An independent reviewer must verify the evidence and complete this task.")


def owner_edit(data):
    check = store.check
    key = store.ident(data.get("id"))
    rev = store.number(data.get("revision"), 1)
    with store.transaction(True) as db:
        tasks = store.current(db)
        old = tasks.get(key)
        check(old and old["revision"] == rev, "Task changed or was deleted. Review the current revision first.")
        new = dict(old, revision=rev + 1)
        if "feedback" in data:
            check(data.keys() == {"id", "revision", "feedback"}, "Send only the feedback and task revision.")
            check(old["status"] != "done", "Reopen completed work before changing feedback.")
            value = store.text(data["feedback"], "owner feedback", 2048)
            check(value != store.owner_feedback(old), "Feedback has not changed.")
            new["custom_fields"] = [f for f in old.get("custom_fields", []) if f["id"] != "owner-feedback"]
            if value:
                new["custom_fields"].append(dict(id="owner-feedback", label="Owner feedback", value=value))
            store.validate(new, require_brief=False)
            reason = "Owner feedback. " + value[:460] if value else "Owner cleared feedback."
            return store.append(db, USER, "owner_feedback", reason, old, new)
        status = data.get("status")
        check(status in store.STATUSES, "Unknown task status.")
        allowed = {"id", "revision", "status", "reason"}
        if status == "done":
            check(data.keys() <= allowed | {"confirm"}, "Approve using the task ID and your decision.")
            return _approve(data, db, old, tasks)
        if status == "blocked":
            allowed.add("blocker")
        check(data.keys() <= allowed, "Unexpected fields for a status change.")
        reason = store.text(data.get("reason", ""), "reason", 400, status == "dropped")
        new.update(status=status, blocker=store.text(data.get("blocker", ""), "blocker", 2048, status == "blocked"))
        _check_transition(old, new, tasks, db)
        store.validate(new, require_brief=status in ("active", "testing", *store.REVIEWS))
        report = f"Owner changed {old['status']} to {status}. " + (reason or new["blocker"][:400])
        return store.append(db, USER, "owner_status", report, old, new)



def owner_release(data):
    """Free a task whose agent session is gone. Never exposed to agents."""
    check = store.check
    check(set(data) == {"id", "revision", "release", "reason"}, "Supply the task ID, revision and reason")
    key = store.ident(data["id"])
    check(data["release"] == key, "Confirm the exact task ID")
    revision = store.number(data["revision"], 1)
    reason = store.text(data["reason"], "reason", 300, True)
    with store.transaction(True) as db:
        old = store.current(db).get(key)
        check(old and old["revision"] == revision, "Task changed or was deleted. Review it again.")
        check(old["status"] not in ("done", *store.RETIRED) and (old["owner"] or not store.released(old)),
              "This task is not reserved.")
        new = dict(old, owner="", claim_thread="", revision=revision + 1)
        if old["status"] in ("active", "open"):
            new["status"] = "unfinished"
        new.pop("early_start", None)
        report = f"Owner released the task from {old['owner'] or 'an unknown agent'}. {reason}"
        return store.append(db, USER, "owner_release", report, old, new)


def delete_task(data):
    check=store.check
    check(set(data)=={"id","revision","delete","dependents"}, "Supply the task ID and reviewed dependent revisions")
    key=store.ident(data["id"])
    check(data["delete"]==key, "Confirm the exact task ID")
    revision=store.number(data["revision"],1)
    with store.transaction(True) as db:
        tasks=store.current(db)
        old=tasks.get(key)
        check(old and old["revision"]==revision, "Task changed or was deleted. Review it again.")
        check(not store.children_of(tasks)[key], "Move or delete the subtasks before deleting their parent")
        parents=store.check_parent_change(None,old,tasks)
        dependents={t["id"]:t for t in tasks.values() if key in t["dependencies"]}
        expected={k:t["revision"] for k,t in dependents.items()}
        check(type(data["dependents"]) is dict and data["dependents"]==expected, "Dependency links changed. Review deletion again.")
        for linked,t in dependents.items():
            new=dict(t, dependencies=[d for d in t["dependencies"] if d!=key],revision=t["revision"]+1)
            new.pop("early_start",None)
            tasks[linked]=new
            store.append(db,USER,"edit","Removed prerequisite "+key+" after owner deletion.",t,new)
        del tasks[key]
        store.check_graph(tasks)
        store.touch_parents(db,USER,parents,key,dependents)
        # Old connected clients cannot resurrect the removed record through a stale update.
        db.execute("""CREATE TRIGGER IF NOT EXISTS prevent_deleted_task_write
            BEFORE INSERT ON events
            WHEN EXISTS(SELECT 1 FROM heads h JOIN events e USING(seq)
                        WHERE h.task_id=NEW.task_id AND e.action='delete')
            BEGIN SELECT RAISE(ABORT,'Task was deleted'); END""")
        deleted=dict(old, status="deleted",owner="",claim_thread="",revision=revision+1)
        return store.append(db,USER,"delete","Deleted task "+key+" — "+old["title"],old,deleted)
