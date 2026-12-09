# Contributing

Thanks for taking a look! Life is a small, privacy-first project, and bug reports, ideas and pull requests are welcome.

## Ground rules

- **Privacy is the point.** Life stores everything locally and makes no network calls. Please don't add analytics,
  accounts, telemetry or anything that sends a user's data off their device.
- **No setup for users.** Prefer solutions that work out of the box on every platform.
- Keep the look: warm paper-planner design, the existing icon set, no emoji in the interface except where a user
  chooses them.

## Running it

```bash
npm install
npm run dev            # web app with hot reload
npm run typecheck      # TypeScript
npm run build          # type-check + production build
npm run desktop        # desktop app (needs Rust: https://rustup.rs)
```

See the [README](README.md#develop--build) for desktop, Linux and Android builds.

## Pull requests

1. Open an issue first for anything big, so we can agree on the direction.
2. Keep changes focused; run `npm run typecheck` and try the page you touched at desktop and phone width.
3. If the change is user-visible, add a line to [CHANGELOG.md](CHANGELOG.md).

## Reporting bugs

Please say which platform (Windows / Mac / Linux / Android / web), the Life version (*Settings*), and what you
expected vs what happened. Don't paste backup files into issues: they contain your personal data.
