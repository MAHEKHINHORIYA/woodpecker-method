#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Ensure Homebrew / nvm Node is on PATH
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js not found. Please install Node.js v20+ or load nvm."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

echo "Starting Woodpecker Method Trainer at http://127.0.0.1:5173 ..."
npm run dev -- --host 127.0.0.1 --open
