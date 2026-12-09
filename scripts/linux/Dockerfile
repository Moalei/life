# Build environment for Life's Linux app (AppImage + .deb).
# Ubuntu 22.04 keeps the glibc requirement low, so the AppImage runs on most current distributions.
FROM ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential curl wget file ca-certificates git pkg-config patchelf xdg-utils \
      libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal
ENV PATH=/root/.cargo/bin:$PATH
# linuxdeploy (used to make the AppImage) is itself an AppImage; containers have no FUSE
ENV APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=1
WORKDIR /src
