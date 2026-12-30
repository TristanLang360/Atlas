import os
from pathlib import Path
ATLAS_ROOT = Path(__file__).resolve().parents[1]
HOME = Path(os.environ.get("ATLAS_MAC_HOME") or Path.home() / "Library" / "Application Support" / "Atlas Mac").expanduser()
if not HOME.is_absolute():
    raise ValueError("Use an absolute ATLAS_MAC_HOME")
HOME = HOME.parent.resolve() / HOME.name
DEMO = HOME / "Example"
