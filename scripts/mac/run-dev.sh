#!/bin/bash

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Project root is two levels up from scripts/mac/
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "Starting Spring Boot (backend)..."

cd "$PROJECT_ROOT/backend-spring/weather-alert"
./mvnw spring-boot:run -Dspring-boot.run.profiles=local &

echo "Starting Vite (frontend)..."

cd "$PROJECT_ROOT/frontend/vite-project"
npm run dev -- --host &

sleep 3

open http://localhost:5173/

echo "Done."