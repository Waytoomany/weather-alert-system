@echo off
setlocal

echo Starting ColdChains services...

REM Get project root (where this script is run)
set PROJECT_DIR=%cd%
set VITE_URL=http://localhost:5173/

REM Start backend (Spring Boot)
start cmd /k "cd /d %PROJECT_DIR%\backend-spring\weather-alert && set SPRING_PROFILES_ACTIVE=local && mvnw spring-boot:run"

REM Start frontend (Vite)
start cmd /k "cd /d %PROJECT_DIR%\frontend\vite-project && npm install && npm run dev -- --host"

REM Start mobile (Expo)
start cmd /k "cd /d %PROJECT_DIR%\mobile\coldchains-mobile && npm install && npx expo start --lan --clear"

REM Wait for Vite to respond (basic loop)
echo Waiting for Vite to start...

set /a count=0

:check_vite
curl -s %VITE_URL% >nul 2>&1
if %errorlevel%==0 (
    echo Opened %VITE_URL%
    start %VITE_URL%
    goto done
)

timeout /t 1 >nul
set /a count+=1

if %count% GEQ 30 (
    echo Vite did not respond in time, opening anyway...
    start %VITE_URL%
    goto done
)

goto check_vite

:done
echo All services starting...
endlocal
pause