<p align="center">
  <img src="public/icon-192.png" alt="Life" width="96" height="96">
</p>

<h1 align="center">Life</h1>

<p align="center">
  <strong>A private planner for your calendar, tasks, money, meals, fitness, habits and notes.</strong><br>
  Everything stays on your device. No account, no tracking, nothing to set up.
</p>

<p align="center">
  <a href="https://github.com/Moalei/life/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Moalei/life?color=cb492c&label=release"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-3f7d4e"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/Windows%20%C2%B7%20Mac%20%C2%B7%20Linux%20%C2%B7%20Android%20%C2%B7%20Web-1f1b14">
  <a href="https://github.com/Moalei/life/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Moalei/life/actions/workflows/ci.yml/badge.svg"></a>
</p>

<p align="center">
  <img src="docs/screenshots/today.png" alt="Life's Today screen" width="860">
</p>

Life runs as a desktop app on Windows, Mac and Linux, as an Android app, or in any browser. Your data lives on
the device you use, and one backup file moves it to another. It looks like a paper planner on purpose: warm
colors, a serif for headings, and a different color for each part of your life.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/money-networth.png" alt="Net worth, assets and projections"></td>
    <td width="50%"><img src="docs/screenshots/money-plan.png" alt="Zero-based monthly budget plan"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/habits-categories.png" alt="Habits grouped into Morning, Afternoon and Evening"></td>
    <td width="50%"><img src="docs/screenshots/today-dark.png" alt="Dark theme"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/review.png" alt="The weekly review"></td>
    <td width="50%"><img src="docs/screenshots/calendar.png" alt="Month view of the calendar"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/phone-today.png" alt="Life on a phone" width="240">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-money.png" alt="Money on a phone" width="240">
</p>

## Get it running

Want a look first? **[Open the live demo](https://moalei.github.io/life/)** in your browser. It is the web version, and
everything you enter stays in that browser on your device. Choose *Look around with sample data* on the first screen.

Download the file for your device from the **[latest release](https://github.com/Moalei/life/releases/latest)**.

**Windows (no setup):** double-click `Life-<version>-windows-portable.exe`. That's the whole app in one file:
no installer, no admin rights, nothing else to download. (It uses Microsoft Edge WebView2, which is part of
Windows 10 and 11.)

**Linux (no setup):** make `Life-<version>-linux-x86_64.AppImage` executable (`chmod +x`, or *Properties →
Allow executing*) and double-click it. A `.deb` is also built for Debian/Ubuntu if you prefer installing.

**Mac (no setup):** open `Life-<version>-mac.dmg` and drag Life to Applications (or unzip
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

### The Android app

`Life-<version>-android.apk` is the same app on your phone: everything stays on the phone (saved as you go, daily
copies for 30 days), reminders are handed to Android so they still appear while Life is closed (it asks
permission for notifications the first time you have one), and *Export / Import backup* use Android's own file
picker, so you can move your data between phone and computer.

To install, copy the `.apk` to the phone, open it and allow *Install unknown apps* for the app you opened it from.
It is signed with a private key, so updates install over the top without losing data.

### Moving between computers

Everything is in *Settings → Your data*, and backups work across Windows, Mac, Linux and the web version:

- **Export backup / Import backup:** save one `.json` file, open it on the other device. Importing shows what's
  in the file and lets you **Replace** your data (move to this device) or **Merge** (keep everything from both).
  An import can be undone right after, and the desktop app saves a safety copy first.
- **Sync folder** (desktop): pick a folder your computers share (OneDrive, Dropbox, Google Drive, a network
  drive, a USB stick). Each computer keeps its own up-to-date copy there (`Life backup - <computer>.json`) and
  never overwrites another's. When another computer has saved newer data, Life offers to bring it in at start-up.
- **Automatic backups** (desktop): restore any of the daily copies from the same screen.

## What's inside

| Area | What you get |
| --- | --- |
| **Today** | A dashboard you can rearrange: focus, schedule, tasks, habits, health check-in, meals, workout, money, goals, what's coming up, quick notes |
| **Calendar** | Month, week and agenda views. Repeating and multi-day events, task deadlines, workouts and bills as optional layers. Import and export `.ics` files, so Google Calendar, Apple Calendar and Outlook all work |
| **Reminders** | One-off or repeating, with your own categories, plus reminders on events, tasks, habits and upcoming bills. Toasts, sound, and a notification center with snooze. Type "call mom tomorrow 5pm" and the date and time fill themselves in |
| **Tasks & boards** | Kanban boards with drag and drop, checklists, labels, priorities and due dates, plus a list view with filters. Quick add understands "dentist friday 3pm #health !high" |
| **Habits** | Per-weekday schedules, a 14-day grid, streaks, 30-day rates, and your own categories (Morning, Afternoon, Evening...) |
| **Goals** | Milestones, target dates and areas of life |
| **Journal** | Mood, energy, sleep, water and a daily entry, with trends, and what you wrote a week, a month or a year ago |
| **Review** | Any week at a glance: what got done, how habits, mood, sleep and spending compare with the week before, and three prompts to write down |
| **Money** | Ledger with running balances, CSV import from your bank's files and CSV export, accounts, assets and investments, loans (with an avalanche vs snowball payoff planner), net worth with projections, a zero-based budget plan with a 12-month cash forecast, savings goals, and recurring bills and paychecks that post on their own |
| **Meals** | Weekly planner, recipes, calorie tracking, a grocery list built from your plan, copy last week |
| **Fitness** | Workout log with sets, reps and weight, routines and a weekly schedule, strength progress, body metrics |
| **Notes** | Markdown pages with checklists, pinning and search |
| **Collections** | Your own databases: start from a template (books, trips, contacts, subscriptions, plants...) or a blank one, then add, rename and retype fields. Table, board and gallery views |

**How reminders work:** while Life is running (in the desktop app that includes sitting in the tray) it checks every 10 seconds. Anything that came due while it wasn't running is delivered when you start it (up to 24 hours back). The desktop app also shows system notifications when it's in the background; the web version notifies in-app only.

Press **Ctrl/⌘ + K** (or `/`) anywhere to search everything, and `?` for the rest of the keyboard shortcuts, such as `G` then `C` to jump to the calendar.

## Look & feel

- **Type:** Fraunces for headings and numbers, Instrument Sans for the interface, Caveat for the sticky notes. All three are bundled, so nothing is fetched from the network and it works offline.
- **Color:** warm paper and ink neutrals. Pick a paper tint (Cream, Sage, Blush, Mist), a light or dark theme, and your own accent in Settings.
- **Details:** a custom icon set and drawn empty states (emoji only appear where you choose them), a day timeline with a "now" marker, and sticky notes for your daily focus and quick capture. Pages print cleanly, in plain ink on white.

## Make it yours

**Categories** let you group and filter habits, reminders, calendar events and notes your own way (start with Morning / Afternoon / Evening, Personal / Work / Home, or make your own, each with a color and order). Goal areas, workout types and meal slots are your own lists too. On a phone, **swipe right to open the menu and left to close it**.

**Region and units** start from your device and you can change each one: currency, first day of the week, 12 or 24-hour clock, kilograms or pounds, kilometers or miles. Switching units converts what you have already logged.

*Settings* also lets you switch modules on or off, reorder and resize dashboard widgets, change theme and accent color, set calorie, water and sleep goals, edit meal slots, and edit finance categories (Money → Budget → Limits & categories).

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
npm run android:build    # Android APK -> src-tauri/gen/android/app/build/outputs (needs Android Studio's SDK + NDK, see below)
npm run package          # everything for a release -> ./release (portable exe, web zip, source zip)
```

Pushing a tag like `v1.2.1` to GitHub runs `.github/workflows/release.yml`, which builds the Windows portable
exe + installer, the Mac .dmg + zipped app (a Mac app can only be built on a Mac, so this is the way to get one
from Windows or Linux) and the Linux AppImage + .deb, and attaches them to the release. Bump `version` in
`package.json` first (the desktop app reads it from there).

Android: install Android Studio, then with the SDK location in `ANDROID_HOME`, an NDK in `NDK_HOME`, the JDK in
`JAVA_HOME` (Studio's bundled `jbr`) and `rustup target add aarch64-linux-android`, run `npm run android:build`.
Set `LIFE_KEYSTORE_PROPS` to a properties file (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`) to sign the
release build; keep that key somewhere safe and out of the repository, since the same key is needed for every update.
`npx tauri android dev` runs it on a connected phone or emulator.

The build scripts (`package`, `android:build`) source `scripts/clean-paths.sh`, which maps the folders on your computer
to neutral names, so the binaries don't carry your user name or project path in their error messages.

To add a module: add its type(s) to `types.ts` and an array to `Lists` / `defaultData()`, build a page in
`pages/`, then register it in `lib/nav.ts` and the router in `App.tsx`.

## License

Life is free and open source under the [MIT license](LICENSE). Contributions are welcome, see
[CONTRIBUTING.md](CONTRIBUTING.md); release history is in the [changelog](CHANGELOG.md), and
[SECURITY.md](SECURITY.md) explains how to report a vulnerability.
