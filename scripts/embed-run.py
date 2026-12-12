#!/usr/bin/env python3
"""embed script orchestrator: the orchestrator session calls this for every non-chat step.

  python3 scripts/embed-run.py [--runtime claude|agy|gemini|codex] <step> ...
  steps: explore, research, loop, review, fix, build   (see --help of each)

Each worker runs as its own headless process and gets only the file paths it needs; the
orchestrator reads only the printed status lines and the last 'RESULT' line.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from embed_run.cli import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main())
