#!/usr/bin/env sh
# Start Life on Linux / macOS. Needs Python 3 (preinstalled on most systems).
cd "$(dirname "$0")" || exit 1
for py in python3 python; do
  if command -v "$py" >/dev/null 2>&1 && "$py" -c 'import sys; sys.exit(0 if sys.version_info[0] >= 3 else 1)' 2>/dev/null; then
    exec "$py" serve.py
  fi
done
echo "Life needs Python 3 to run its local server, and it wasn't found."
echo "Install it from https://www.python.org/downloads/ - or serve the ./app folder with any static web server."
exit 1
