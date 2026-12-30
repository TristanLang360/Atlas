"""Local JSON CLI. Supply a JSON argument or '-' for UTF-8 stdin."""
import argparse
import json
import sqlite3
import sys
from commands import TOOLS, routed as call, definitions
from store import compact


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=[*TOOLS, "tools"])
    parser.add_argument("json", nargs="?", default="{}")
    args = parser.parse_args()
    try:
        raw = sys.stdin.buffer.read(262145).decode("utf-8-sig") if args.json == "-" else args.json
        if len(raw) > 262144:
            raise ValueError("Payload too large")
        result = definitions() if args.command == "tools" else call(args.command, json.loads(raw))
        sys.stdout.buffer.write((compact(result) + "\n").encode())
    except (ValueError, RecursionError, sqlite3.Error, OSError) as exc:
        print(compact({"error": str(exc)}), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())



