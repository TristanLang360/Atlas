from support import AtlasCase
import editor
import store


class OwnerRelease(AtlasCase):
    def setUp(self):
        super().setUp()
        self.session(CLAUDE_CODE_SESSION_ID="crashed")

    def release(self, **changes):
        task = self.task()
        return editor.save({"id": "GUIDE-1", "revision": task["revision"], "release": "GUIDE-1",
                            "reason": "Session crashed", **changes})

    def test_a_stuck_task_becomes_claimable_by_another_session(self):
        self.write("claim")
        self.release()
        task = self.task()
        self.assertEqual((task["status"], task["owner"], task["claim_thread"]), ("unfinished", "", ""))
        self.session(CLAUDE_CODE_SESSION_ID="replacement")
        self.assertEqual(self.write("claim")["status"], "active")

    def test_history_records_the_owner_the_reason_and_the_previous_holder(self):
        self.write("claim")
        self.release()
        event = store.history("GUIDE-1", limit=1)[0]
        self.assertEqual((event["action"], event["desk"], event["attribution"]),
                         ("owner_release", "Local-user", "local"))
        self.assertIn("Session crashed", event["reason"])
        self.assertIn("builder", event["reason"])
        self.assertEqual(event["before"]["claim_thread"], "crashed")

    def test_a_reason_is_required(self):
        self.write("claim")
        with self.assertRaisesRegex(ValueError, "Missing reason"):
            self.release(reason="  ")

    def test_the_task_id_must_be_confirmed(self):
        self.write("claim")
        with self.assertRaisesRegex(ValueError, "Confirm the exact task ID"):
            self.release(release="GUIDE-2")

    def test_a_stale_revision_is_rejected(self):
        self.write("claim")
        with self.assertRaisesRegex(ValueError, "changed"):
            self.release(revision=1)

    def test_an_unclaimed_task_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "not reserved"):
            self.release()

    def test_the_former_holder_cannot_write_with_its_old_revision(self):
        self.write("claim")
        held = self.task()["revision"]
        self.release()
        with self.assertRaisesRegex(ValueError, "Revision conflict"):
            self.call("update", task_id="GUIDE-1", expected_revision=held, desk="builder",
                      reason="Late", patch={"next": "Late write"})

    def test_the_former_holder_still_counts_as_an_implementer(self):
        self.write("claim")
        self.release()
        with store.transaction() as db:
            self.assertEqual(store.review_policy(db, "GUIDE-1")[1], ["crashed"])

    def test_releasing_a_stuck_reviewer_keeps_review_status_and_owner_approval(self):
        self.submit()
        editor.save({"id": "GUIDE-1", "revision": self.task()["revision"], "status": "done",
                     "reason": "Looks right", "confirm": "GUIDE-1"})
        self.session(CLAUDE_CODE_SESSION_ID="reviewer")
        self.write("claim", desk="reviewer")
        self.release()
        task = self.task()
        self.assertEqual(task["status"], "human_review")
        self.assertEqual(task["owner_approval"]["decision"], "Looks right")

    def test_reserved_resources_are_freed(self):
        fields = [{"id": "resources", "label": "Resources", "value": "desktop:mac"}]
        self.write("update", patch={"custom_fields": fields})
        self.write("claim")
        self.release()
        with store.transaction() as db:
            self.assertEqual(store.reservations(store.current(db).values()), {})
