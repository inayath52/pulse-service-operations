#!/usr/bin/env bash
set -euo pipefail

npm ci --prefix frontend
npm run build --prefix frontend
python scripts/embed_dataset.py

# Remove legacy requirements file before Pywrangler deployment.
<<<<<<< HEAD
rm -f requirements.txt
=======
rm -f requirements.txt
>>>>>>> c7fe0b2 (fixed python worker depandency configuration)
