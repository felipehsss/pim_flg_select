@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
    echo Instale o Node.js 20.9 ou superior e abra o FLG Select novamente.
    pause
    exit /b 1
)
node.exe "%~dp0scripts\windows-launcher.mjs"
if errorlevel 1 (
    pause
    exit /b 1
)
