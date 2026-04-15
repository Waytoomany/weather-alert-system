#!/usr/bin/env bash
set -euo pipefail

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Project root is two levels up from scripts/mac/
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

VITE_DIR="$PROJECT_ROOT/frontend/vite-project"
MOBILE_DIR="$PROJECT_ROOT/mobile/coldchains-mobile"
VITE_URL="http://localhost:5173/"

echo "🚀 Starting Cold Chains frontend + mobile..."
echo "Backend is expected to already be running online."

# Open Vite in a new Terminal tab
osascript <<EOF
tell application "Terminal"
    do script "cd '$VITE_DIR' && npm install && npm run dev -- --host"
    activate
end tell
EOF

# Open Expo in a new Terminal tab
osascript <<EOF
tell application "Terminal"
    do script "cd '$MOBILE_DIR' && npm install && npx expo start --lan --clear"
    activate
end tell
EOF

# Wait until Vite responds before opening browser
for i in {1..45}; do
  if curl -s "$VITE_URL" >/dev/null 2>&1; then
    open "$VITE_URL"
    echo "✅ Opened $VITE_URL"
    echo "✅ Frontend and mobile are starting..."
    exit 0
  fi
  sleep 1
done

echo "⚠️ Vite did not respond in time, opening browser anyway..."
open "$VITE_URL"
echo "✅ Frontend and mobile are starting..."