
"""
get_latest_hcho.py

Fetch latest TEMPO HCHO L3 NRT granules from NASA ASDC (last few hours) and
produce a downsampled JSON for frontend consumption. Prefers reading
product/vertical_column from original TEMPO files and writes a stable
output to pipeline/data/json/merged_latest.json (values in 1e16 molec/cm^2).
Requires EARTHDATA_BEARER_TOKEN to access CMR download links.
"""

import os
import json
import requests
import xarray as xr
from datetime import datetime, timedelta
from loguru import logger
from pathlib import Path
import numpy as np
import h5py

# ----------------------------- Basic configuration -----------------------------
CMR_SEARCH_URL = "https://cmr.earthdata.nasa.gov/search/granules.json"
COLLECTION_ID = "C3685668680-LARC_CLOUD"  # TEMPO_HCHO_L3_NRT_V02
DATA_DIR = Path(__file__).resolve().parent / "data"
JSON_DIR = DATA_DIR / "json"

DATA_DIR.mkdir(exist_ok=True)
JSON_DIR.mkdir(exist_ok=True)

# ----------------------------- Fetch recent granules (last 6 hours) -----------------------------
def get_recent_granules(hours_back=6, limit=3):
    end_time = datetime.utcnow()
    start_time = end_time - timedelta(hours=hours_back)
    params = {
        "collection_concept_id": COLLECTION_ID,
        "sort_key": "-start_date",
        "page_size": limit,
        "temporal": f"{start_time.isoformat()}Z,{end_time.isoformat()}Z",
    }
    headers = {
        "Authorization": f"Bearer {os.getenv('EARTHDATA_BEARER_TOKEN')}",
        "User-Agent": "tempo-hcho-downloader/1.2",
    }

    resp = requests.get(CMR_SEARCH_URL, headers=headers, params=params, timeout=30)
    resp.raise_for_status()
    data = resp.json()
    entries = data.get("feed", {}).get("entry", [])
    if not entries:
        raise RuntimeError("No HCHO granule found in the recent time window")

    granules = []
    for e in entries:
        for link in e.get("links", []):
            if (
                link.get("rel") == "http://esipfed.org/ns/fedsearch/1.1/data#"
                and link.get("href", "").endswith(".nc")
            ):
                granules.append((link["href"], e["title"]))
    return granules

# ----------------------------- Download file -----------------------------
def download_file(url, out_path):
    headers = {"Authorization": f"Bearer {os.getenv('EARTHDATA_BEARER_TOKEN')}"}
    logger.info(f"Downloading {url}")
    with requests.get(url, headers=headers, stream=True, timeout=600) as r:
        r.raise_for_status()
        total = int(r.headers.get("content-length", 0))
        downloaded = 0
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)
                    downloaded += len(chunk)
                    # suppress per-chunk progress logging to avoid log flooding
    logger.success(f"Downloaded: {out_path}")
    return out_path

# ----------------------------- Merge multiple files -----------------------------
def merge_hcho_files(nc_files, output_path):
    ds = None
    for file in nc_files:
        logger.info(f"Reading: {file.name}")
        new_ds = xr.open_dataset(file)
        if ds is None:
            ds = new_ds
        else:
            # Non-NaN values from the newer file override existing ones
            for var in new_ds.data_vars:
                if var in ds:
                    ds[var] = xr.where(~np.isnan(new_ds[var]), new_ds[var], ds[var])
    ds.to_netcdf(output_path)
    logger.success(f"✅ Merged: {output_path}")
    return output_path

# ----------------------------- Convert to JSON -----------------------------
def convert_to_json(nc_path: Path, output_dir: Path):
    # Prefer product/vertical_column; fallback to xarray path if absent
    # Write only a stable filename for backend consumption

    sample_points = []
    lat = None
    lon = None
    variable_name = None

    try:
        with h5py.File(str(nc_path), 'r') as f:
            if 'product' in f and 'vertical_column' in f['product']:
                vc = f['product']['vertical_column'][0, :, :]
                lat = f['latitude'][:]
                lon = f['longitude'][:]
                # Optionally filter by quality flag
                qf = None
                if 'main_data_quality_flag' in f['product']:
                    qf = f['product']['main_data_quality_flag'][0, :, :]
                # Mask known fill values
                vc = np.where(np.isfinite(vc), vc, np.nan)
                for fv in (-1e30, -1e20, -9999):
                    vc = np.where(np.isclose(vc, fv), np.nan, vc)
                if qf is not None:
                    vc = np.where((qf == 0), vc, np.nan)
                # Convert to 1e16 units for frontend display
                data = vc / 1e16
                variable_name = 'vertical_column'
            else:
                raise RuntimeError('vertical_column not found')
    except Exception:
        # Fallback to xarray (may pick non-HCHO variable if vertical_column absent)
        ds = xr.open_dataset(nc_path)
        candidates = [v for v in ds.data_vars if "hcho" in v.lower() or "column" in v.lower()]
        if not candidates:
            candidates = list(ds.data_vars.keys())
        variable_name = candidates[0] if candidates else 'unknown'
        data = ds[variable_name].values
        lat = ds["latitude"].values
        lon = ds["longitude"].values
        if data.ndim > 2:
            data = np.squeeze(data)

    # Downsample to control JSON size
    step = max(1, int((len(lat) or 1) // 300))
    for i in range(0, len(lat), step):
        for j in range(0, len(lon), step):
            if i < (data.shape[0]) and j < (data.shape[1]) and not np.isnan(data[i, j]):
                sample_points.append({
                    "lat": float(lat[i]),
                    "lon": float(lon[j]),
                    "value": float(data[i, j])
                })

    json_data = {
        "file": nc_path.name,
        "created_at": datetime.utcnow().isoformat(),
        "variable": variable_name or 'vertical_column',
        "dimensions": {"latitude": int(len(lat)), "longitude": int(len(lon))},
        "sample_data": sample_points,
    }

    # Write to stable filename for backend
    stable_file = output_dir / "merged_latest.json"
    with open(stable_file, "w") as f:
        json.dump(json_data, f, indent=2)
    logger.success(f"✅ Updated {stable_file}")
    return stable_file

# ----------------------------- Main -----------------------------
def main():
    token = os.getenv("EARTHDATA_BEARER_TOKEN")
    if not token:
        logger.error("EARTHDATA_BEARER_TOKEN not set; please export it first")
        return

    logger.info("🚀 Start fetching latest granules ...")
    granules = get_recent_granules(hours_back=6, limit=3)
    downloaded_files = []

    for url, title in granules:
        out_path = DATA_DIR / title
        if out_path.exists():
            logger.info(f"Skip existing file: {out_path.name}")
        else:
            logger.info(f"Download new file: {title}")
            download_file(url, out_path)
        downloaded_files.append(out_path)

    # Generate JSON from latest file (prefer product/vertical_column in 1e16 units)
    # Extend to merging overlays if needed
    if downloaded_files:
        latest = downloaded_files[0]
        convert_to_json(latest, JSON_DIR)
    else:
        logger.error("No downloaded files available, cannot generate JSON")
    logger.success("🎉 Done: generated latest JSON")

if __name__ == "__main__":
    main()
