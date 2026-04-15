@echo off
echo Checking system requirements...

node -v >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
  echo Node.js is not installed. Install from https://nodejs.org/
  pause
  exit /b
)

java -version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
  echo Java is not installed. Install JDK 17+
  pause
  exit /b
)

echo.
echo Setting up ColdChains project...

REM Frontend
echo Installing frontend...
cd frontend\vite-project
npm install

echo Installing frontend libraries...
npm install leaflet react-leaflet jspdf jspdf-autotable

REM Mobile
echo.
echo Installing mobile...
cd ..\..\mobile\coldchains-mobile
npm install

echo.
echo Setup complete!
pause