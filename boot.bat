@echo off
title O.D.I.N. Master Boot Sequence

echo [SYSTEM] Waking up O.D.I.N. Backend Core...
cd backend
start /min cmd /c "node server.js"

echo [SYSTEM] Initializing React HUD...
cd ../hud
start /min cmd /c "npm run dev"

echo [SYSTEM] Spawning Desktop Companion...
cd ../backend
:: Using pythonw instead of python hides the terminal window completely
start pythonw pet.py

echo [SYSTEM] Boot complete. All systems nominal.
timeout /t 3 >nul