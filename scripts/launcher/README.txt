LIFE - your private planner
===========================

Calendar, tasks, money, meals, fitness, habits, journal, notes and your own
trackers - all in one place. Everything is stored in YOUR browser on THIS
computer. Nothing is uploaded anywhere.


PREFER THE DESKTOP APP
----------------------
This is the web version of Life. The desktop app (Life-<version>-windows-portable.exe
on Windows, Life-<version>-linux-x86_64.AppImage on Linux) needs no Python, saves
your data to a file with automatic daily backups, sits in the tray and shows
system notifications. Backups move freely between the two.


START LIFE (web version)
------------------------
  Windows : double-click  start.bat
  macOS   : double-click  start.command   (first time: right-click > Open)
  Linux   : run           ./start.sh      (or double-click it)

Your browser opens at http://localhost:4173. Leave the little window open while
you use Life; close it (or press Ctrl+C) to stop. Requires Python 3.

No Python? The "app" folder is a normal static website. Serve it with anything
(for example `npx serve app -l 4173`) or upload it to any web host.

TIP: In Chrome or Edge, use the install icon in the address bar to add Life as
an app with its own window. It then works offline.


YOUR DATA
---------
* Data lives in the browser, tied to the address you use (http://localhost:4173).
  Always open Life from that same address, in the same browser, or it will look
  empty. (Your data is not lost - just open the original address again.)
* Clearing browser data / site data erases it. Back up regularly:
  Settings -> Your data -> Export backup.  Restore with Import backup.
* To move to another computer: export a backup, start Life there, import it
  (choose Replace to move, or Merge to combine two devices).
* To update Life: unzip a newer version and start it - your data stays, because
  it's stored in the browser, not in this folder.


TIPS
----
* Press Ctrl/Cmd + K anywhere to search or jump to a page.
* Settings lets you hide modules, rearrange the Today page, pick a paper
  colour, theme and accent, and set currency and units.
* "Load sample data" in Settings fills Life with an example so you can explore.


CONTENTS
--------
  app/            the built website
  serve.py        the small local server
  start.*         launchers
