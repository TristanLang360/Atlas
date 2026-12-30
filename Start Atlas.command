#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for py in python3 python3.14 python3.13 python3.12 python3.11; do
    if command -v "$py" >/dev/null && "$py" -c 'import sys,sqlite3;sys.exit(sys.version_info < (3,11))' 2>/dev/null; then
        exec "$py" -B atlas.py "$@"
    fi
done
echo "Install Python 3.11 or newer from python.org, then launch Atlas again." >&2
exit 1
