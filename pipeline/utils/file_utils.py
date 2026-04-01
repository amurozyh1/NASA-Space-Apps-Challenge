# -*- coding: utf-8 -*-
"""
File utilities: ensure directories, cleanup old files, simple listing helpers.
"""

import os
import glob
from pathlib import Path
from typing import List
from loguru import logger


def ensure_dirs(*paths: Path) -> None:
    """Create directories if they do not exist."""
    for p in paths:
        p.mkdir(parents=True, exist_ok=True)


def cleanup_old_files(directory: Path, pattern: str, keep: int) -> None:
    """
    Keep only the most recent `keep` files in `directory` matching `pattern`.
    Sort by modification time desc and remove older ones.
    """
    files = sorted(
        (Path(f) for f in glob.glob(str(directory / pattern))),
        key=lambda f: f.stat().st_mtime,
        reverse=True,
    )
    for f in files[keep:]:
        try:
            f.unlink()
            logger.info(f"Removed old file: {f.name}")
        except Exception as e:
            logger.warning(f"Failed to remove {f}: {e}")


def list_nc_files(directory: Path) -> List[Path]:
    """List .nc files under directory."""
    return sorted(Path(directory).glob("*.nc"))
