#!/usr/bin/env bash
# Build the Android APK. Machine-specific paths are stripped from the build first (see clean-paths.sh).
# Needs the Android SDK/NDK and JDK set up as described in the README.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=scripts/clean-paths.sh
source scripts/clean-paths.sh
exec npx tauri android build --apk --target aarch64 "$@"
