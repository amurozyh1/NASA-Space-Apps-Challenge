"""
TEMPO Data Extractor API Endpoints
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import os
import glob
import json
import math
from pathlib import Path

router = APIRouter()

@router.get("/by-location")
def get_tempo_data_by_location(
    product: str = Query(..., description="Product type: hcho"),
    longitude: float = Query(..., description="Longitude coordinate"),
    latitude: float = Query(..., description="Latitude coordinate"),
    radius_km: float = Query(10.0, description="Search radius in kilometers"),
    max_files: int = Query(3, description="Unused (JSON mode)"),
    nearest_valid: bool = Query(True, description="If true, return nearest point even if outside radius")
):
    """
    返回指定坐标附近的 HCHO 数值（直接读取 pipeline 生成的 JSON, 不走 L3 回退）。
    
    - 仅支持 product == 'hcho'
    - 数据来源: pipeline/data/json/merged_latest.json 的 sample_data 列表
    - 返回结构与前端既有格式兼容
    """
    try:
        if product != 'hcho':
            raise HTTPException(status_code=400, detail="Only 'hcho' is supported in JSON mode")

        # 解析 JSON 文件路径（从 backend-fastapi 目录向上到仓库根，再到 pipeline/data/json）
        backend_root = Path(__file__).resolve().parents[4]  # .../backend-fastapi
        repo_root = backend_root.parent
        json_path = repo_root / "pipeline" / "data" / "json" / "merged_latest.json"

        if not json_path.exists():
            raise HTTPException(status_code=404, detail=f"JSON not found: {json_path}")

        with open(json_path, 'r') as f:
            payload = json.load(f)

        samples = payload.get('sample_data') or []
        if not samples:
            raise HTTPException(status_code=404, detail="No sample_data in merged_latest.json")

        # 计算最近样本点
        def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
            R = 6371.0
            dlat = math.radians(lat2 - lat1)
            dlon = math.radians(lon2 - lon1)
            a = (
                math.sin(dlat / 2) ** 2
                + math.cos(math.radians(lat1))
                * math.cos(math.radians(lat2))
                * math.sin(dlon / 2) ** 2
            )
            c = 2 * math.asin(min(1, math.sqrt(a)))
            return R * c

        best = None  # (dist_km, sample)
        within_any = False
        for s in samples:
            lat_s = float(s.get('lat'))
            lon_s = float(s.get('lon'))
            val = s.get('value')
            if val is None:
                continue
            d = haversine_km(latitude, longitude, lat_s, lon_s)
            if d <= radius_km:
                within_any = True
            if best is None or d < best[0]:
                best = (d, s)

        if best is None:
            raise HTTPException(status_code=404, detail="No valid sample points in JSON")

        dist_km, s = best
        if not nearest_valid and dist_km > radius_km:
            raise HTTPException(status_code=404, detail="No sample within radius_km")

        raw_val = float(s['value'])
        # JSON 中的 value 已为 1e16 molecules/cm^2 量级，直接返回给前端
        value_1e16 = raw_val

        data = {
            'vertical_column': raw_val,
            'uncertainty': None,
            'quality_flag': None,
            'value_1e16_molec_cm2': value_1e16,
            'file_path': os.path.basename(str(json_path)),
            'grid_lat': float(s['lat']),
            'grid_lon': float(s['lon']),
            'target_lat': float(latitude),
            'target_lon': float(longitude),
            'distance_km': float(dist_km),
            'within_radius': bool(dist_km <= radius_km),
            'quality_ok': True  # JSON 无质量标志，默认可用
        }

        return {
            'success': True,
            'message': f"JSON sample from {data['file_path']}",
            'data': data,
            'files_checked': 1,
            'file_used': data['file_path']
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get TEMPO data from JSON: {str(e)}"
        )


# Removed: refresh_hcho (not used in JSON mode)

# Removed: heatmap (not used in JSON mode)

# Removed: files (not used in JSON mode)
