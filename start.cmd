@echo off
echo Starting LoopRainOS...
echo.

REM Start frontend dev server
echo Starting frontend dev server...
set NODE_OPTIONS=--openssl-legacy-provider
npm run serve

echo.
echo LoopRainOS started successfully!
