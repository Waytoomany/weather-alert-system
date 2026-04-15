#!/usr/bin/env bash
set -euo pipefail

echo "Killing dev processes for ColdChains..."

# Common ports
PORTS=(8080 5173 8081 8082 19000 19001 19002)

for p in "${PORTS[@]}"; do
  PIDS=$(lsof -t -i :"$p" 2>/dev/null || true)
  if [[ -n "${PIDS}" ]]; then
    echo " - Killing port $p (pid(s): $PIDS)"
    kill -9 $PIDS || true
  fi
done

# Extra: catch Metro/Expo/Vite/Java if they aren't on the ports list for some reason
echo "Killing common processes (best-effort)..."
pkill -f "spring-boot:run" 2>/dev/null || true
pkill -f "org.springframework.boot" 2>/dev/null || true
pkill -f "expo start" 2>/dev/null || true
pkill -f "metro" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true

echo "Done."