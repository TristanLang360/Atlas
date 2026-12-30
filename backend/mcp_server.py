"""Atlas local MCP stdio server. UTF-8 newline JSON-RPC, no network."""
import json
import os
import sqlite3
import sys
from commands import TOOLS, routed as call, definitions
from store import compact, inherited_session
from agent_instructions import INSTRUCTIONS

VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
MAX_LINE = 262144


def error(req_id, code, message):
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}


def result(value):
    return {"content": [{"type": "text", "text": compact(value)}]}


class Server:
    def __init__(self):
        self.initialized = False
        self.labels = {}

    def run(self, name, args):
        # Reuse presentation fields only. Never cache identity, project or revision.
        if not isinstance(args, dict) or "desk" not in args:
            return call(name, args)
        # Claude may give a resumed chat's MCP process a fresh startup ID.
        # Require corroboration from the current shell before journaling work.
        if not os.getenv("CODEX_THREAD_ID") and os.getenv("CLAUDE_CODE_SESSION_ID"):
            if args.get("thread_id") != inherited_session():
                raise ValueError("Claude Code writes require thread_id from the current shell's "
                                 "CLAUDE_CODE_SESSION_ID matching MCP. If different, restart "
                                 "with claude --resume <session-id> and reconnect Atlas.")
        key = (args.get("project"), args.get("desk"),
               args.get("thread_id") or inherited_session())
        if not all(v is None or isinstance(v, str) for v in key):
            return call(name, args)
        payload = {**self.labels.get(key, {}), **args}
        result = call(name, payload)
        self.labels[key] = {k:payload[k] for k in ("tool","chat") if payload.get(k)}
        return result

    def handle(self, msg):
        if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
            return error(None, -32600, "Invalid Request")
        if "id" not in msg:
            return None  # Never execute tools on notifications.
        req_id, method, params = msg["id"], msg["method"], msg.get("params", {})
        if type(req_id) not in (str, int):
            return error(None, -32600, "Invalid request ID")
        if type(params) is not dict:
            return error(req_id, -32602, "Invalid params")
        if method == "initialize":
            version = params.get("protocolVersion")
            response = {"protocolVersion": version if version in VERSIONS else VERSIONS[0],
                        "serverInfo": {"name": "atlas-roadmap", "version": "1.6.0"},
                        "capabilities": {"tools": {"listChanged": False}},
                        "instructions": INSTRUCTIONS}
            self.labels.clear()
            self.initialized = True
        elif method == "ping":
            response = {}
        elif not self.initialized:
            return error(req_id, -32002, "Initialize first")
        elif method == "tools/list":
            response = {"tools": definitions()}
        elif method == "tools/call":
            name = params.get("name")
            if not isinstance(name, str) or not name.startswith("roadmap_") or name[8:] not in TOOLS:
                return error(req_id, -32602, "Unknown tool")
            try:
                response = result(self.run(name[8:], params.get("arguments", {})))
            except ValueError as exc:
                response = {"isError": True, "content": [{"type": "text", "text": str(exc)}]}
            except (sqlite3.Error, OSError):
                response = {"isError": True, "content": [{"type": "text", "text": "Store unavailable. Check history before retry."}]}
        else:
            return error(req_id, -32601, "Method not found")
        return {"jsonrpc": "2.0", "id": req_id, "result": response}


def main():
    server = Server()
    stream = sys.stdin.buffer
    while line := stream.readline(MAX_LINE + 1):
        if len(line) > MAX_LINE:
            while line and not line.endswith(b"\n"):
                line = stream.readline(MAX_LINE + 1)
            out = error(None, -32600, "Request too large")
        else:
            try:
                out = server.handle(json.loads(line.decode("utf-8")))
            except (ValueError, RecursionError):
                out = error(None, -32700, "Parse error")
            except Exception:
                out = error(None, -32603, "Internal error. Check history before retry.")
        if out:
            sys.stdout.buffer.write((json.dumps(out, separators=(",", ":")) + "\n").encode())
            sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
