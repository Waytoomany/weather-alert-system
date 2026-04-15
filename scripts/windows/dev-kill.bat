@echo off
echo Killing dev processes for ColdChains...

REM Common ports used by your stack
set PORTS=8080 5173 8081 8082 19000 19001 19002

for %%p in (%PORTS%) do (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr :%%p ^| findstr LISTENING') do (
        echo  - Killing port %%p (PID: %%a)
        taskkill /PID %%a /F >nul 2>&1
    )
)

echo Killing common processes (best-effort)...

taskkill /F /IM java.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1

REM Extra cleanup by window title / command (best effort)
for /f "tokens=2" %%a in ('tasklist ^| findstr /i "spring"') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=2" %%a in ('tasklist ^| findstr /i "vite"') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=2" %%a in ('tasklist ^| findstr /i "expo"') do taskkill /PID %%a /F >nul 2>&1

echo Done.
pause