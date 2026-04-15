#!/usr/bin/env bash
set -euo pipefail

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Project root is two levels up from scripts/mac/
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

VITE_URL="http://localhost:5173/"

# Start backend in new Terminal tab
osascript -e "tell application \"Terminal\" to do script \"cd '$PROJECT_ROOT/backend-spring/weather-alert' && SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run\""

# Start frontend (Vite) in new Terminal tab
osascript -e "tell application \"Terminal\" to do script \"cd '$PROJECT_ROOT/frontend/vite-project' && npm install && npm run dev -- --host\""

# Start mobile (Expo) in new Terminal tab
osascript -e "tell application \"Terminal\" to do script \"cd '$PROJECT_ROOT/mobile/coldchains-mobile' && npm install && npx expo start --lan --clear\""

# Wait until Vite is actually responding before opening the browser
for i in {1..30}; do
  if curl -s "$VITE_URL" >/dev/null 2>&1; then
    open "$VITE_URL"
    echo "Opened $VITE_URL"
    echo "All services starting..."
    exit 0
  fi
  sleep 1
done

# Fallback: open anyway if Vite took too long
echo "Vite did not respond in time, opening browser anyway..."
open "$VITE_URL"
echo "All services starting..."