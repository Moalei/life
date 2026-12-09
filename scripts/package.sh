#!/usr/bin/env bash
# Build Life and put everything you can hand out in ./release:
#   Life-<version>-windows-portable.exe  the desktop app for Windows: one file, no install (when built on Windows)
#   life-<version>-web.zip               the web version (any OS with a browser + Python, or any web host)
#   life-<version>-source.zip            source code
# The Linux app (AppImage/.deb) is built with `npm run desktop:linux` (needs Docker) or by the GitHub workflow.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")
OUT=release
STAGE="$OUT/.staging"

zipdir() { # zipdir <folder-inside-stage> <zipfile>
  if command -v zip >/dev/null; then (cd "$STAGE" && zip -qr -X "../$(basename "$2")" "$1")
  else (cd "$STAGE" && python -m zipfile -c "../$(basename "$2")" "$1"); fi
}

# strip your user name and folders from the binary (see clean-paths.sh)
source scripts/clean-paths.sh

echo "==> Building the desktop app v$VERSION (this also builds the web app)"
npx tauri build --no-bundle
mkdir -p "$OUT"
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*) cp src-tauri/target/release/Life.exe "$OUT/Life-$VERSION-windows-portable.exe" || echo "!! could not replace the portable exe (is it running? close Life and run again)" ;;
  Linux*) cp src-tauri/target/release/Life "$OUT/Life-$VERSION-linux-x86_64" ;;
  Darwin*) cp src-tauri/target/release/Life "$OUT/Life-$VERSION-macos" ;;
esac

rm -rf "$STAGE" "$OUT/life-$VERSION-web.zip" "$OUT/life-$VERSION-source.zip"
mkdir -p "$STAGE/life-$VERSION-web/app" "$STAGE/life-$VERSION-source"

echo "==> Assembling the web version"
cp -R dist/. "$STAGE/life-$VERSION-web/app/"
cp scripts/launcher/serve.py scripts/launcher/start.sh scripts/launcher/start.command scripts/launcher/start.bat "$STAGE/life-$VERSION-web/"
cp scripts/launcher/README.txt "$STAGE/life-$VERSION-web/README.txt"
# Windows batch files want CRLF line endings
sed -i 's/$/\r/' "$STAGE/life-$VERSION-web/start.bat" 2>/dev/null || true
chmod +x "$STAGE/life-$VERSION-web/start.sh" "$STAGE/life-$VERSION-web/start.command" "$STAGE/life-$VERSION-web/serve.py"
zipdir "life-$VERSION-web" "life-$VERSION-web.zip"

echo "==> Assembling the source package"
# only what git tracks (or would track): no build output, no keys, but the Android project is included
git ls-files -z --cached --others --exclude-standard | tar --null -T - -cf - | (cd "$STAGE/life-$VERSION-source" && tar xf -)
zipdir "life-$VERSION-source" "life-$VERSION-source.zip"

rm -rf "$STAGE"
echo "==> Done"
ls -lh "$OUT"
