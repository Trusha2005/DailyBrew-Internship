"""REST API for the Daily Brew project."""

from pathlib import Path
import sys


ROOT_DIR = Path(__file__).resolve().parent.parent
PART_B_DIR = ROOT_DIR / "part-b-brew-buddy"
PART_C_DIR = ROOT_DIR / "part-c-order-tracking"
# The existing scripts import one another as top-level modules.
for directory in (PART_B_DIR, PART_C_DIR):
    if str(directory) not in sys.path:
        sys.path.insert(0, str(directory))
