@echo off
rem Shefa Zol - receipt printer station. Silent printing to the default printer.
set URL=https://yakovdi.github.io/Shefazol/printer.html
set PROFILE=%LOCALAPPDATA%\ShefaPrinter
set B=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%B%" set B=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%B%" set B=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
if not exist "%B%" set B=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe
start "" "%B%" --kiosk-printing --user-data-dir="%PROFILE%" --app=%URL%
