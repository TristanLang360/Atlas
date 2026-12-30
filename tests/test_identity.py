from support import AtlasCase
import store


class ClaudeSessionIdentity(AtlasCase):
    def test_a_separate_claude_session_can_close_reviewed_work(self):
        self.session(CLAUDE_CODE_SESSION_ID="claude-a")
        self.submit()
        self.session(CLAUDE_CODE_SESSION_ID="claude-b")
        self.assertEqual(self.write("update", desk="reviewer", patch={"status": "done"},
                                    proof=self.proof())["status"], "done")

    def test_the_implementing_claude_session_cannot_close_its_own_work(self):
        self.session(CLAUDE_CODE_SESSION_ID="claude-a")
        self.submit()
        with self.assertRaisesRegex(ValueError, "Independent reviewer required"):
            self.write("update", desk="reviewer", patch={"status": "done"}, proof=self.proof())

    def test_a_typed_thread_id_cannot_override_the_inherited_claude_session(self):
        self.session(CLAUDE_CODE_SESSION_ID="claude-a")
        with self.assertRaisesRegex(ValueError, "Thread differs"):
            store.identity("builder", "someone-else")

    def test_a_typed_thread_id_alone_still_cannot_sign_off(self):
        self.write("claim", thread_id="typed-a")
        self.write("release", thread_id="typed-a")
        self.assertEqual(store.identity("builder", "typed-b"), ("builder", "typed-b", "claimed"))

    def test_codex_identity_keeps_precedence(self):
        self.session(CODEX_THREAD_ID="codex-a", CLAUDE_CODE_SESSION_ID="claude-a")
        self.assertEqual(store.identity("builder"), ("builder", "codex-a", "environment"))
