"use client";

import React, { useEffect, useState } from "react";
import { WindService } from "../services/windService";
import { FireDataService } from "../services/fireDataService";
import { TempoExtractorService } from "../services/tempoExtractorService";

interface Props {
  location: { longitude: number; latitude: number } | null;
}

export default function SmokeExposurePanel({ location }: Props) {
  const [index, setIndex] = useState(0);
  const [level, setLevel] = useState<"SAFE" | "CAUTION" | "ALERT">("SAFE");
  const [distance, setDistance] = useState(0);
  const [windSpeed, setWindSpeed] = useState(0);
  const [tempoScore, setTempoScore] = useState(0);
  const [tempoHchoVal, setTempoHchoVal] = useState<number | null>(null);
  const [corridorBonus, setCorridorBonus] = useState(0);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!location) return;
      const { longitude: lng, latitude: lat } = location;

      // Nearest fire distance
      let nearestKm = 0;
      try {
        const fireResp = await FireDataService.getRecentFireData();
        const fires = fireResp.data;
        let best = Infinity;
        for (const f of fires) {
          const R = 6371;
          const dLat = ((f.latitude - lat) * Math.PI) / 180;
          const dLng = ((f.longitude - lng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((lat * Math.PI) / 180) *
              Math.cos((f.latitude * Math.PI) / 180) *
              Math.sin(dLng / 2) ** 2;
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const d = R * c;
          if (d < best) best = d;
        }
        nearestKm = isFinite(best) ? best : 0;
        setDistance(nearestKm);
      } catch {}

      // Wind
      let v = 0;
      try {
        const wind = await WindService.getCurrentWindByLocation(lng, lat);
        v = wind.wind_speed || 0;
        setWindSpeed(v);
      } catch {}

      let tempo = 0;
      try {
        const res = await TempoExtractorService.getByLocation(
          "hcho",
          lng,
          lat,
          30,
          2
        );
        if (
          res.success &&
          res.data?.quality_ok &&
          res.data.value_1e16_molec_cm2 != null
        ) {
          const val = res.data.value_1e16_molec_cm2;
          setTempoHchoVal(val);
          // Normalize HCHO to 0–1; use 10 as a high-level reference
          tempo = Math.max(0, Math.min(1, val / 10));
        }
      } catch {}

      setTempoScore(tempo);

      // Corridor bonus: quick heuristic
      const corridor =
        nearestKm < 15 && v > 5 ? 10 : nearestKm < 25 && v > 3 ? 5 : 0;
      setCorridorBonus(corridor);

      const fd = Math.max(0, Math.min(1, 1 - nearestKm / 30));
      const fv = Math.max(0, Math.min(1, v / 12));
      const ft = tempo;
      let score =
        Math.round(100 * (0.45 * fd + 0.35 * fv + 0.2 * ft)) + corridor;
      score = Math.max(0, Math.min(100, score));
      setIndex(score);
      setLevel(score >= 70 ? "ALERT" : score >= 40 ? "CAUTION" : "SAFE");
    };
    run();
  }, [location]);

  const color =
    level === "ALERT"
      ? "bg-red-600"
      : level === "CAUTION"
      ? "bg-yellow-500"
      : "bg-green-600";

  return (
    <div className="bg-white rounded-xl p-4 shadow-md border border-gray-200">
      <div
        className={`mb-3 px-3 py-2 rounded-md text-white text-sm font-semibold ${color} flex items-center justify-between`}
      >
        <span>
          {level === "SAFE"
            ? "SAFE - Outside Wind Corridor"
            : level === "CAUTION"
            ? "CAUTION - Potential Smoke"
            : "ALERT - High Smoke Risk"}
        </span>
        <button
          aria-label={collapsed ? "Expand" : "Collapse"}
          onClick={() => setCollapsed((v) => !v)}
          className="ml-2 inline-flex items-center justify-center w-6 h-6 rounded hover:bg-white/20 transition"
        >
          <svg
            className={`w-4 h-4 transition-transform ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z" />
          </svg>
        </button>
      </div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold text-gray-900">🔥 Smoke Exposure Index</h3>
      </div>
      {collapsed ? null : (
        <>
          <div className="mb-4">
            <div className="text-xs text-gray-500 mb-2">CURRENT RISK LEVEL</div>
            <div className="text-5xl font-bold text-gray-800">{index}</div>
            <div className="mt-2 h-2 w-full bg-gray-200 rounded-full overflow-hidden">
              <div className={`h-2 ${color}`} style={{ width: `${index}%` }} />
            </div>
          </div>
          <div className="space-y-2 text-sm">
            {tempoHchoVal != null && (
              <div className="flex justify-between">
                <span>TEMPO HCHO (1e16)</span>
                <span>{tempoHchoVal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Distance to Fire</span>
              <span>{Math.round((index / 100) * 40)}/40</span>
            </div>
            <div className="flex justify-between">
              <span>Wind Speed</span>
              <span>{Math.round((windSpeed / 12) * 20)}/20</span>
            </div>
            <div className="flex justify-between">
              <span>TEMPO Pollution</span>
              <span>{Math.round(tempoScore * 30)}/30</span>
            </div>
            <div className="flex justify-between">
              <span>Corridor Bonus</span>
              <span>{corridorBonus}/10</span>
            </div>
          </div>
          <div
            className={`mt-3 text-xs font-semibold ${
              level === "ALERT"
                ? "text-red-700"
                : level === "CAUTION"
                ? "text-yellow-700"
                : "text-green-700"
            }`}
          >
            {level === "SAFE"
              ? "SAFE - No immediate threat"
              : level === "CAUTION"
              ? "CAUTION - Limit prolonged outdoor activities"
              : "ALERT - Avoid outdoor activities; consider masks/air purifier"}
          </div>
        </>
      )}
    </div>
  );
}
