"use client";

import React from "react";

interface FireImpactBannerProps {
  visible: boolean;
  level: "Low" | "Moderate" | "High";
  message: string;
  onClose?: () => void;
}

export default function FireImpactBanner({
  visible,
  level,
  message,
  onClose,
}: FireImpactBannerProps) {
  if (!visible) return null;

  const bg =
    level === "High"
      ? "bg-red-600"
      : level === "Moderate"
      ? "bg-yellow-500"
      : "bg-gray-600";
  const ring =
    level === "High"
      ? "ring-red-300"
      : level === "Moderate"
      ? "ring-yellow-300"
      : "ring-gray-300";

  return (
    <div
      className={`absolute top-0 left-0 right-0 z-30 flex justify-center px-4 pt-2 pointer-events-none`}
    >
      <div
        className={`pointer-events-auto ${bg} text-white shadow-lg ring-1 ${ring} ring-opacity-50 rounded-md px-4 py-2 flex items-center gap-3 max-w-3xl w-full`}
        role="status"
        aria-live="polite"
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/20">
          🔥
        </span>
        <div className="text-sm font-medium truncate">
          {level === "High"
            ? "Fire Impact Alert"
            : level === "Moderate"
            ? "Fire Impact Notice"
            : "Fire Update"}
          <span className="mx-2 opacity-70">•</span>
          <span className="opacity-95">{message}</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto text-white/90 hover:text-white focus:outline-none"
            aria-label="Dismiss fire impact banner"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
