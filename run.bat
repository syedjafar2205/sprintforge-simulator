@echo off
cd /d "%~dp0"
echo Starting SprintForge with latest updates...
if not exist node_modules (
  call npm install
)
if exist .next (
  rmdir /s /q .next
)
start "" http://localhost:3000
call npm run dev
