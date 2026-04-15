@echo off
echo Killing dev processes for ColdChains...

set PORTS=8080 5173 8081 8082 19000 19001 19002

for %%p in (%PORTS%) do (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%%p') do (
        echo - Killing port %%p (PID %%a)
        taskkill /PID %%a /F >nul 2>&1
    )
)

echo Killing common processes...

taskkill /F /IM java.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM expo.exe >nul 2>&1

echo Done.
pause