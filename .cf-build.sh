#!/usr/bin/env bash
set -euo pipefail

npm ci --prefix frontend
npm run build --prefix frontend
python scripts/embed_dataset.py

# Remove legacy requirements file before Pywrangler deployment.
rm -f requirements.txt
