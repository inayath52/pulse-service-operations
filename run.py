"""One-command local setup and launch (Python 3.10+ / Node.js 20+)."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parent


def run(command, cwd=ROOT):
    print(">", " ".join(str(part) for part in command), flush=True)
    subprocess.run(command, cwd=cwd, check=True)


def main():
    if sys.version_info < (3, 10):
        raise SystemExit("Python 3.10 or newer is required.")
    npm = shutil.which("npm")
    if not npm:
        raise SystemExit("Install Node.js 20+ (including npm), or use Docker Compose.")
    env_dir = ROOT / ".venv"
    if not env_dir.exists():
        venv.EnvBuilder(with_pip=True).create(env_dir)
    python = env_dir / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    run([str(python), "-m", "pip", "install", "-r", "requirements.txt"])
    run([npm, "ci", "--no-audit", "--no-fund"], ROOT / "frontend")
    run([npm, "run", "build"], ROOT / "frontend")
    print("\nOpen http://localhost:8000 (Ctrl+C to stop).\n", flush=True)
    run([str(python), "-m", "uvicorn", "backend.local:app", "--host", "127.0.0.1", "--port", "8000"])


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
