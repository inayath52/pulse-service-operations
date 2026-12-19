#!/bin/bash
set -e

echo "Starting Cloudflare build"

python scripts/embed_dataset.py

echo "Dataset generation completed"

echo "Build script completed successfully"