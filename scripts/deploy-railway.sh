#!/usr/bin/env bash
set -euo pipefail

if ! command -v railway >/dev/null 2>&1; then
  echo "Railway CLI is not installed. Install it with: npm i -g @railway/cli"
  exit 1
fi

npm run build
railway up
railway domain
