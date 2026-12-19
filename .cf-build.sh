#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

echo "Installing frontend dependencies..."
npm --prefix frontend ci --no-audit --no-fund

echo "Building frontend assets for Cloudflare Workers..."
npm --prefix frontend run build

echo "Embedding dataset for the Python Worker..."
python3 scripts/embed_dataset.py

echo "Cloudflare build completed successfully."
