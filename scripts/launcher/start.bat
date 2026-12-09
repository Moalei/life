@echo off
rem Start Life on Windows. Needs Python 3 (https://www.python.org/downloads/).
cd /d "%~dp0"
where py >nul 2>nul && (py -3 serve.py & goto :end)
where python >nul 2>nul && (python serve.py & goto :end)
echo Life needs Python 3 to run its local server, and it was not found.
echo Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH"),
echo or serve the "app" folder with any static web server.
:end
pause
