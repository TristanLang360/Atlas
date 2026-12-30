"""Run each test against a throwaway data folder, never the real registry."""
import os
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
_TMP = tempfile.TemporaryDirectory(prefix="atlas tests ")
os.environ["ATLAS_MAC_HOME"] = str(Path(_TMP.name).resolve() / "unused")
sys.path[:0] = [str(ROOT / "backend"), str(ROOT)]

import commands
import paths
import projects
import store

SESSION_VARS = ("CODEX_THREAD_ID", "CLAUDE_CODE_SESSION_ID")


class AtlasCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="atlas case ")
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve() / "data"
        saved = {k: os.environ.pop(k, None) for k in SESSION_VARS}
        self.addCleanup(self._restore, saved, paths.HOME, projects.HOME, projects.DEMO, commands.HOME)
        paths.HOME = projects.HOME = commands.HOME = self.home
        projects.DEMO = self.home / "Example"
        projects.select_project("demo")

    @staticmethod
    def _restore(saved, home, registry_home, demo, command_home):
        paths.HOME, projects.HOME, projects.DEMO, commands.HOME = home, registry_home, demo, command_home
        for key, value in saved.items():
            os.environ.pop(key, None)
            if value is not None:
                os.environ[key] = value

    def session(self, **variables):
        """Become an agent process that inherited exactly these variables."""
        for key in SESSION_VARS:
            os.environ.pop(key, None)
        os.environ.update(variables)

    def call(self, name, **args):
        return commands.routed(name, dict(args, project="demo"))

    def task(self, key="GUIDE-1"):
        return self.call("query", task_id=key)["task"]

    def write(self, name, key="GUIDE-1", **args):
        return self.call(name, task_id=key, expected_revision=self.task(key)["revision"],
                         desk=args.pop("desk", "builder"), reason="Test", **args)

    def submit(self):
        """Claim, attach real evidence, submit and release for review."""
        (projects.DEMO / "checks.txt").write_text("three birds matched")
        self.write("claim")
        self.write("update", patch={"status": "review", "evidence": ["checks.txt"]})
        self.write("release")

    def proof(self):
        cases = zip(store.CHECKS, ("three", "four", "five", "six", "seven"))
        return dict({name: f"{n} birds shown => {n} correct matches" for name, n in cases},
                    review_revision=self.task()["revision"], files=["checks.txt"],
                    handoff="Lay out the guide", risks="Small sample")
