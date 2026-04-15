@echo off
setlocal

echo Starting Spring Boot (backend)...

cd /d backend-spring\weather-alert
start cmd /k "set SPRING_PROFILES_ACTIVE=local && mvnw spring-boot:run"

echo Starting Vite (frontend)...

cd /d ..\..\frontend\vite-project
start cmd /k "npm run dev -- --host"

REM Wait a few seconds before opening browser
timeout /t 3 >nul

start http://localhost:5173/

echo Done.
endlocal