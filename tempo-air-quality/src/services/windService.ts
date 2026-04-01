const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface WindDataResponse {
  latitude: number;
  longitude: number;
  wind_speed: number; // m/s
  wind_direction_deg: number; // 0-360, from where the wind is coming
  metadata: Record<string, unknown>;
}

export class WindService {
  static async getCurrentWindByLocation(
    lon: number,
    lat: number
  ): Promise<WindDataResponse> {
    const params = new URLSearchParams({
      longitude: String(lon),
      latitude: String(lat),
    });
    const res = await fetch(
      `${API_BASE_URL}/api/v1/wind-field/by-location?${params.toString()}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-cache",
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || "Failed to fetch wind data");
    return data as WindDataResponse;
  }
}
