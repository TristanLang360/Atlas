"""Run locally only after direct owner consent for the exact out-of-order start."""
import argparse
import os
import projects
import store

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("task_id")
    p.add_argument("revision",type=int)
    p.add_argument("desk")
    p.add_argument("decision", help="Dated public reference to explicit owner consent")
    args = p.parse_args()
    projects.select_project()
    print(store.record_exception(args.task_id,args.revision,args.desk,os.environ["CODEX_THREAD_ID"],args.decision))

