#!/usr/bin/env bash
set -euo pipefail
npm ci --prefix frontend
npm run build --prefix frontend
python scripts/embed_dataset.py
