# -*- coding: utf-8 -*-
"""
Configuration file for the TEMPO data processing pipeline.
Contains constants used across downloader and processing modules.
"""

from pathlib import Path

# ---------------------------------------------------------------------
# Directory configuration
# ---------------------------------------------------------------------
DATA_DIR = Path("data")         # Directory to store downloaded .nc files
JSON_DIR = Path("json")         # Directory to store converted JSON files

# ---------------------------------------------------------------------
# NASA CMR Collection Information
# ---------------------------------------------------------------------
COLLECTION_IDS = {
    "HCHO_L3": "C3685896708-LARC_CLOUD",  # TEMPO HCHO Level 3
    "NO2_L3": "C3685896708-LARC_CLOUD",   # TEMPO NO2 Level 3
}

PROVIDER = "LARC_CLOUD"  # NASA provider name for TEMPO data

# ---------------------------------------------------------------------
# Search and system parameters
# ---------------------------------------------------------------------
SEARCH_HOURS = 6          # Hours to look back for recent granules
SEARCH_DAYS_BACK = 3      # Days to search if no recent granules found
MAX_RESULTS_PER_PRODUCT = 10
MAX_FILES_TO_KEEP = 10
REQUEST_TIMEOUT = 60      # seconds

# ---------------------------------------------------------------------
# CMR API endpoint
# ---------------------------------------------------------------------
CMR_SEARCH_URL = "https://cmr.earthdata.nasa.gov/search/granules.json"
