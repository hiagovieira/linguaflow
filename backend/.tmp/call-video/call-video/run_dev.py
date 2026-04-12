import os
import subprocess
import sys
from pathlib import Path

CALL_VIDEO_DIR = Path(__file__).resolve().parent


def main() -> int:
    env = os.environ.copy()
    env.setdefault("BACKEND_BASE_URL", "https://lingua.englishmasters.net:8000")
    env.setdefault("BACKEND_VERIFY_SSL", "false")

    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", "8010", "--reload"],
        cwd=CALL_VIDEO_DIR,
        env=env,
    )

    try:
        return process.wait()
    finally:
        if process.poll() is None:
            process.terminate()


if __name__ == "__main__":
    raise SystemExit(main())
