@echo off
title REach MEter Backend
color 0a

echo [SYSTEM] INITIALIZING NODE.JS ENVIRONMENT...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    color 0c
    echo.
    echo [CRITICAL ERROR] NODE.JS NOT DETECTED!
    echo.
    echo To run the REach MEter backend, you must install Node.js.
    echo 1. Go to https://nodejs.org/
    echo 2. Download and install the LTS version.
    echo 3. Restart this terminal/script.
    echo.
    pause
    exit /b
)

echo [SYSTEM] NODE.JS DETECTED. CHECKING DEPENDENCIES...
if not exist node_modules (
    echo [SYSTEM] INSTALLING PACKAGES (express, axios, cheerio)...
    call npm install
)

echo.
echo [SYSTEM] STARTING SERVER ON PORT 8001...
echo [INFO] API Endpoint: http://localhost:8001/analyze
echo.
node server.js
pause
