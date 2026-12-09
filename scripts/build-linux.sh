#!/usr/bin/env bash
# Build the Linux desktop app (AppImage + .deb) inside Docker, from any OS that has Docker.
# Output: release/Life-<version>-linux-x86_64.AppImage and release/life_<version>_amd64.deb
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
IMAGE=life-linux-build

docker build -t "$IMAGE" scripts/linux
# Build from a clean copy of the sources inside the container (keeps Windows/macOS node_modules and
# target folders out of it); cargo and npm caches live in named volumes so rebuilds are quick.
docker run --rm \
  -v "$(pwd -W 2>/dev/null || pwd)":/host:ro \
  -v life-cargo-registry:/root/.cargo/registry \
  -v life-linux-target:/build/src-tauri/target \
  -v life-linux-out:/out \
  "$IMAGE" bash -c '
    set -e
    mkdir -p /build && cd /host
    tar --exclude=./node_modules --exclude=./dist --exclude=./release --exclude=./src-tauri/target --exclude=./.git -cf - . | (cd /build && tar xf -)
    cd /build
    npm ci --no-audit --no-fund
    npx tauri build --bundles appimage deb
    # the target folder is kept between builds, so take only this version'"'"'s files
    V=$(node -p "require(\"./package.json\").version")
    rm -rf /out/* && cp "src-tauri/target/release/bundle/appimage/Life_${V}_amd64.AppImage" "src-tauri/target/release/bundle/deb/Life_${V}_amd64.deb" /out/
  '
mkdir -p release
CID=$(docker create -v life-linux-out:/out "$IMAGE")
docker cp "$CID":/out/. release/
docker rm "$CID" >/dev/null
mv "release/Life_${VERSION}_amd64.AppImage" "release/Life-$VERSION-linux-x86_64.AppImage"
chmod +x release/*.AppImage 2>/dev/null || true
ls -lh release/
