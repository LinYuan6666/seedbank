@echo off
setlocal
cd /d "%~dp0"
if not defined SEEDBANK_PORT set SEEDBANK_PORT=4173
if not exist node_modules\markdown-it\dist\markdown-it.min.js (
  echo Missing dependencies. Run npm ci --ignore-scripts in this folder.
  pause
  exit /b 1
)
node workbench/server.mjs --open
if errorlevel 1 pause
