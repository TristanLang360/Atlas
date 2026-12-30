"""Initialize only the built-in example. Never overwrite an existing journal."""
import store

def initialize():
    with store.transaction() as db:
        if store.last_seq(db):
            return
    with store.transaction(True) as db:
        if store.last_seq(db):
            return
        who = ("atlas-demo", "", "unverified")
        reason = "First-run example"
        milestone = dict(id="first", title="First field guide", question="Can readers identify a bird?",
                         gate="A reader can find the right entry.", tasks=["GUIDE-1","GUIDE-2"])
        plan = dict(id="NOTE-PLAN", title="Delivery milestones", description="Example plan",
                    status="note", revision=1, milestones=[milestone], objective="Make a pocket bird guide.")
        store.append(db,who,"note",reason,None,plan)
        rows = [
          ("GUIDE-1","Choose three local birds","Research notes","Write one identifying feature per bird.",[]),
          ("GUIDE-2","Lay out the pocket guide","Design","Place each bird beside its identifying feature.",["GUIDE-1"])]
        for key,title,area,step,deps in rows:
            task=store.new_task(dict(id=key,title=title,area=area,description=step,next=step,
                dependencies=deps,test="Ask a reader to match three birds.",**{"pass":"Three correct matches."}))
            store.append(db,who,"seed",reason,None,task)
