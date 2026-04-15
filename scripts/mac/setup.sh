#!/usr/bin/env bash
set -e

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Project root is two levels up from scripts/mac/
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "Checking system requirements..."

# Check Node
if ! command -v node &> /dev/null
then
  echo "❌ Node.js is not installed. Install from https://nodejs.org/"
  exit 1
else
  echo "✅ Node version: $(node -v)"
fi

# Check Java
if ! command -v java &> /dev/null
then
  echo "❌ Java is not installed. Install JDK 17+"
  exit 1
else
  echo "✅ Java version:"
  java -version
fi

echo ""
# Setting up ColdChains project...
echo "Setting up ColdChains project..."

# Frontend
echo "Installing frontend..."
cd "$PROJECT_ROOT/frontend/vite-project"
npm install

echo "Installing frontend libraries..."
npm install leaflet react-leaflet jspdf jspdf-autotable

# Mobile
echo ""
echo "Installing mobile..."
cd "$PROJECT_ROOT/mobile/coldchains-mobile"
npm install

echo ""
echo "✅ Setup complete!"