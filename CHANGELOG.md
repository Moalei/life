# Changelog

## 1.2.1
- The top bar on phones and narrow windows is vertically centered again. The Android app keeps its tighter spacing.
- Tapping no longer flashes a blue box, and rows and buttons no longer stay highlighted after a tap.
- Habits opens with today in view, habit names stay put as you scroll back, and the grid follows the card's corners.
- Dialogs dim the whole screen, not just the middle of the page.
- No stray line under the search box, placeholders that fit a phone, matching arrow buttons in Journal, and sample
  data opens at the top of Today.

## 1.2.0

**Money becomes a full financial center**
- **Assets & investments:** stocks, funds, crypto, retirement, property, vehicles and more, with gain/loss against
  what you put in, value history, an optional growth rate and monthly contribution.
- **Loans:** balance, rate and payoff date for each loan; record payments (split into interest and principal, and
  optionally into your ledger); an avalanche vs snowball payoff planner with the interest an extra payment saves.
- **Net worth:** accounts + assets − loans and card debt, a weekly snapshot trend, and a 1 / 5 / 10-year projection.
- **Budget planning:** a zero-based monthly plan (income minus budgets, bills, loan payments, investing and savings
  goals), spending limits, a 45-day bill and payday forecast and a 12-month cash chart.
- Loan due dates send reminders; the Today dashboard's Money card shows net worth.

**Region and units**
- Currency, first day of the week, 12 or 24-hour clock, kilograms or pounds, and kilometers or miles are now settings
  of their own (Settings → Region & units). A new install starts from your device's region, and *Match this device*
  puts them back. Changing units converts the workouts and measurements you already logged.
- Weekday names, calendar grids and the week start follow your choice everywhere, including the habit grid and Review.
- Monthly bills, tasks and income no longer drift when a month is short: something due on the 31st goes to Feb 28, then
  back to Mar 31.

**Capture faster**
- Quick add understands what you type: "call the plumber tomorrow at 5pm", "dentist friday 14:30 #health !high".
  A line under the box shows how it was read. Works in Tasks and Reminders.
- **Review:** a page for looking back at any week. What got done, how habits, mood, sleep, workouts and spending compare
  with the week before, and three prompts to write down.
- Journal shows what you wrote a week, a month or a year ago. Habits say a word at 7, 14, 21, 30 days and so on.

**Bring things in, take things out**
- **Calendar files:** import `.ics` files from Google Calendar, Apple Calendar or Outlook (time zones, repeating events,
  all-day and multi-day events, reminders), and export yours. Importing the same file twice doesn't double anything.
- **Bank files:** import a CSV from your bank into the ledger. Columns, separators, date order and amount formats
  (including separate in/out columns and card statements) are worked out for you, with a preview before anything is
  added. Rows already in your ledger are skipped, and payees you categorized before keep that category.
- Imports show what was added in the Undo bar. Merging a backup also converts its units and brings across the
  categories, goal areas and workout types it uses.

**Android app**
- `Life-<version>-android.apk`: the same app on your phone. Data stays on the phone; reminders are scheduled with
  Android so they appear while Life is closed; backup export/import use Android's file picker.
- Edge-to-edge layout that respects the status bar and camera cut-out, a hidden navigation bar (swipe to bring it
  back), a status bar that follows your theme, and multi-window support for Samsung and other phones.
- A proper launcher icon (adaptive, with themed-icon support).

**Categories and customization**
- **Categories** for habits, reminders, calendar events and notes: group and filter by Morning / Afternoon / Evening,
  Work / Home, or anything you like. Each has a color and an order; manage them in Settings → Categories.
  Reminders can be viewed by date or by category; picking an event category sets its color.
- Goal areas, workout types and meal slots are now lists you edit in Settings → Your lists.
- Repeating tasks: set a task to repeat and checking it off schedules the next one. Habits can have notes.
- Phone: swipe right to open the menu and left to close it; the Android back button closes the menu or a dialog first.
- A new install is now completely blank: no starter habits, and sample data keeps your own name instead of "Jordan".

**Fixes & polish**
- Keyboard shortcuts: press `?` for the list, `/` to search, `G` then a letter to jump to a page.
- A first-run choice of which parts of Life to show, and a print layout that puts plain ink on white.
- Copy and names use American spelling throughout, and the sample data is entirely in your units.
- Loading sample data no longer claims you just exported a backup.
- The Today timeline's "now" marker no longer cuts through its "No timed plans" message.
- Import wording makes sense on a phone; installer description no longer shows garbled characters.

## 1.1.2
- Phone fixes: Journal no longer spills off-screen, installable web-app icons, bigger touch targets.

## 1.1.1
- Mac support (universal `.dmg` and zip), Life's own title bar, tidier home screen, a menu that closes properly on
  small screens.

## 1.0.0
- First release: desktop app for Windows and Linux, cross-device backups, undo, system notifications and tray.
