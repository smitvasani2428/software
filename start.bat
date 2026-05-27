@echo off
echo Starting Backend Server...
start cmd /k "cd backend && node index.js"

echo Starting Desktop Application...
start cmd /k "cd frontend && npm start"

echo Imitation Biz Application started!
echo You can now use the application in your browser.
