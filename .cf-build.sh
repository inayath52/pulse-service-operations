#!/bin/bash
set -e

if command -v python >/dev/null 2>&1; then
    PYTHON=python
elif command -v python3 >/dev/null 2>&1; then
    PYTHON=python3
else
    echo "Python is required to build the dataset" >&2
    exit 1
fi

"$PYTHON" scripts/embed_dataset.py