const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type TempoProduct = "hcho" | "no2" | "aerosol";

export interface TempoFileInfo {
  filename: string;
  file_path: string;
  size_mb: number;
  modified_time: string;
  age_hours: number;
}

export interface TempoByLocationPayload {
  success: boolean;
  message: string;
  data: {
    vertical_column: number | null;
    uncertainty?: number | null;
    quality_flag?: number | null;
    value_1e16_molec_cm2?: number | null;
    solar_zenith?: number | null;
    viewing_zenith?: number | null;
    surface_pressure?: number | null;
    terrain_height?: number | null;
    time?: number | null;
    file_path: string;
    grid_lat: number;
    grid_lon: number;
    target_lat: number;
    target_lon: number;
    quality_ok: boolean;
  } | null;
  files_checked?: number;
  file_used?: string;
}

export interface TempoHeatmapResponse {
  success: boolean;
  product: string;
  file_used: string;
  sample_step: number;
  data_points: number;
  heatmap_data: Array<{
    latitude: number;
    longitude: number;
    value: number;
    quality: number;
  }>;
}

export class TempoExtractorService {
  static async getFiles(
    product: TempoProduct,
    maxFiles = 3
  ): Promise<TempoFileInfo[]> {
    const params = new URLSearchParams({
      product,
      max_files: String(maxFiles),
    });
    const res = await fetch(
      `${API_BASE_URL}/api/v1/tempo-extractor/files?${params.toString()}`,
      { cache: "no-cache" }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || "Failed to get TEMPO files");
    return (data?.files || []) as TempoFileInfo[];
  }

  static async getByLocation(
    product: TempoProduct,
    longitude: number,
    latitude: number,
    radiusKm = 10,
    maxFiles = 3,
    nearestValid = true
  ): Promise<TempoByLocationPayload> {
    const params = new URLSearchParams({
      product,
      longitude: String(longitude),
      latitude: String(latitude),
      radius_km: String(radiusKm),
      max_files: String(maxFiles),
      nearest_valid: String(nearestValid),
    });
    const res = await fetch(
      `${API_BASE_URL}/api/v1/tempo-extractor/by-location?${params.toString()}`,
      { cache: "no-cache" }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || "Failed to get TEMPO data");
    return data as TempoByLocationPayload;
  }

  static async getHeatmap(
    product: TempoProduct,
    sampleStep = 150
  ): Promise<TempoHeatmapResponse> {
    const params = new URLSearchParams({
      product,
      sample_step: String(sampleStep),
    });
    const res = await fetch(
      `${API_BASE_URL}/api/v1/tempo-extractor/heatmap?${params.toString()}`,
      { cache: "no-cache" }
    );
    const data = await res.json();
    if (!res.ok)
      throw new Error(data?.detail || "Failed to get TEMPO heatmap data");
    return data as TempoHeatmapResponse;
  }
}
