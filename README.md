# Life

A private, all-in-one personal life planner — calendar, tasks & kanban boards, finance ledger, meal planning,
fitness, habits, goals, journal, notes, and build-your-own trackers. Think Notion + Trello, aimed at everyday life.

It's local-first: **your data stays on your computer** (nothing is uploaded, no account). It runs as a desktop
app on Windows, Mac and Linux, or in any browser.

## Get it running

**Windows — no setup:** double-click `Life-<version>-windows-portable.exe`. That's the whole app in one file:
no installer, no admin rights, nothing else to download. (It uses Microsoft Edge WebView2, which is part of
Windows 10 and 11.)

**Linux — no setup:** make `Life-<version>-linux-x86_64.AppImage` executable (`chmod +x`, or *Properties →
Allow executing*) and double-click it. A `.deb` is also built for Debian/Ubuntu if you prefer installing.

**Mac — no setup:** open `Life-<version>-mac.dmg` and drag Life to Applications (or unzip
`Life-<version>-mac.zip`). One app runs on both Apple Silicon and Intel Macs (macOS 10.15 or later). Life isn't
signed with a paid Apple developer certificate, so the first time macOS says it can't check the app: open
*System Settings → Privacy & Security*, scroll down and click **Open Anyway** (once; after that it opens normally).

**Any computer with a browser:** unzip `life-<version>-web.zip` and run its `start` launcher (needs Python 3), or
host the `app` folder on any static web host.

### The desktop app

- **Your data is a file on your computer**, saved as you go: `%APPDATA%\Life\life-data.json` on Windows,
  `~/Library/Application Support/Life/life-data.json` on a Mac, `~/.local/share/Life/life-data.json` on Linux. Saves are atomic (a crash never leaves a half-written file),
  the previous version is kept as `life-data.json.bak`, and a daily copy goes to `backups/` (last 30 days).
  If the file is ever damaged, Life restores the newest good copy on start and tells you.
- **Tray icon:** closing the window keeps Life running in the tray so reminders still fire; quit from the tray.
  Optional *Start Life when I sign in* (starts quietly in the tray). Both in *Settings → Desktop app*.
- **System notifications** for reminders when Life is in the background, plus the in-app ones.
- Only one copy runs at a time; it remembers its window size and position; links open in your browser.

### Moving between computers

Everything is in *Settings → Your data*, and backups work across Windows, Mac, Linux and the web version:

- **Export backup / Import backup** — save one `.json` file, open it on the other device. Importing shows what's
  in the file and lets you **Replace** your data (move to this device) or **Merge** (keep everything from both).
  An import can be undone right after, and the desktop app saves a safety copy first.
- **Sync folder** (desktop) — pick a folder your computers share (OneDrive, Dropbox, Google Drive, a network
  drive, a USB stick). Each computer keeps its own up-to-date copy there (`Life backup - <computer>.json`) and
  never overwrites another's. When another computer has saved newer data, Life offers to bring it in at start-up.
- **Automatic backups** (desktop) — restore any of the daily copies from the same screen.

## What's inside

| Area | What you get |
| --- | --- |
| **Today** | Customizable dashboard: focus, schedule, tasks, habits, health check-in, meals, workout, money, goals, upcoming, quick capture |
| **Calendar** | Month / week / agenda views, recurring + multi-day events, task deadlines, workouts and bills as optional layers |
| **Reminders & notifications** | Standalone reminders (one-off or repeating), plus reminders on events, task due times, habits and upcoming bills. Toasts, sound, a notification center with snooze, and an unread badge in the tab title |
| **Tasks & Boards** | Multiple kanban boards with drag & drop, checklists, labels, priorities, due dates; list view with filters |
| **Habits** | Per-weekday schedules, 14-day grid, streaks, 30-day rates |
| **Goals** | Milestone-driven progress, target dates, areas of life |
| **Finance** | Ledger with running balances + CSV export, accounts & net worth, budgets, savings goals, recurring bills/paychecks that auto-post |
| **Meals** | Weekly planner, recipes, calorie tracking, auto-built grocery list, copy last week |
| **Fitness** | Workout log with sets/reps/weight, routines + weekly schedule, strength progress, body metrics |
| **Journal & Health** | Mood, energy, sleep, water, daily journal and trends |
| **Notes** | Markdown pages with checklists, pinning, search |
| **Collections** | Your own databases: pick a template (books, trips, contacts, subscriptions, plants…) or start blank, then add/rename/retype fields; table, board and gallery views |

**How reminders work:** while Life is running (in the desktop app that includes sitting in the tray) it checks every 10 seconds. Anything that came due while it wasn't running is delivered when you start it (up to 24 hours back). The desktop app also shows system notifications when it's in the background; the web version notifies in-app only.

Press **Ctrl/⌘ + K** anywhere to search everything or jump to a page.

## Look & feel

Life is designed like a paper planner rather than a dashboard template:

- **Type:** Fraunces (a soft, characterful serif) for headings and numbers, Instrument Sans for the interface, Caveat for sticky-note handwriting. All bundled — no network calls, works offline.
- **Colour:** warm paper and ink neutrals, with a different colour for each part of life (Calendar blue, Money green, Meals orange…). Choose a paper tint (Cream, Sage, Blush, Mist), a light/dark theme, and your own accent in Settings.
- **Details:** a custom icon set and empty-state illustrations (emoji are reserved for things *you* pick), planner-divider tabs, pressed-paper buttons, inked checkboxes that draw their tick, a day timeline with a "now" marker, and sticky notes for your daily focus and quick capture.

## Make it yours

*Settings* lets you switch modules on/off, reorder and resize dashboard widgets, change theme and accent colour,
currency, week start, units, calorie/water/sleep goals, meal slots, and finance categories (Finance → Budgets).

Deleted something by mistake? Every delete, import and "erase everything" shows an **Undo** button for a few
seconds (or press Ctrl/⌘ + Z).

## Tech

React 19 + TypeScript + Vite, Zustand for state, hand-rolled SVG charts. The desktop app is a small
[Tauri 2](https://tauri.app) shell (`src-tauri/`, Rust) around the same web build: it adds the data file and
backups, sync folder, tray, native dialogs and notifications. The web build stores data in `localStorage`.

```
src/
  store.ts          single persisted store, add/update/remove actions, backup parse + merge
  types.ts          the whole data model
  demo.ts           sample-data generator
  lib/              dates, persistence, desktop bridge (platform.ts), undo, dialogs, reminders…
  components/       UI kit, charts, shared modals, command palette, data & desktop settings
  pages/            one file per area
src-tauri/          the desktop shell (Rust): data file, backups, sync folder, tray, notifications
scripts/            packaging, the Linux build (Docker), the web launchers
```

### Develop & build

```bash
npm install
npm run dev              # web app with hot reload, http://localhost:5173
npm run desktop          # desktop app with hot reload (needs Rust: https://rustup.rs)
npm run desktop:build    # desktop app for this computer -> src-tauri/target/release/ (on a Mac: Life.app + .dmg)
npm run desktop:linux    # Linux AppImage + .deb, built in Docker (from any OS) -> ./release
npm run package          # everything for a release -> ./release (portable exe, web zip, source zip)
```

Pushing a tag like `v1.0.0` to GitHub runs `.github/workflows/release.yml`, which builds the Windows portable
exe + installer, the Mac .dmg + zipped app (a Mac app can only be built on a Mac, so this is the way to get one
from Windows or Linux) and the Linux AppImage + .deb, and attaches them to the release. Bump `version` in
`package.json` first (the desktop app reads it from there).

To add a module: add its type(s) to `types.ts` and an array to `Lists` / `defaultData()`, build a page in
`pages/`, then register it in `lib/nav.ts` and the router in `App.tsx`.
