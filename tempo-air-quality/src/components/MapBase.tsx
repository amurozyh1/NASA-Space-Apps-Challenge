"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import AirQualityClusterLayer from "./AirQualityClusterLayer";
import FireDataLayer from "./FireDataLayer";
import MapControls from "./MapControls";
import FireImpactBanner from "./FireImpactBanner";
// Removed WSTIHeatmapLayer
import { ProcessedStation } from "../services/airQualityService";
import { FireDataRecord } from "../services/fireDataService";
import { PrecipitationService } from "../services/precipitationService";
import { TemperatureService } from "../services/temperatureService";
import { HumidityService } from "../services/humidityService";
import { FireRiskService } from "../services/fireRiskService";

interface MapBaseProps {
  onMapReady: (map: maplibregl.Map) => void;
  onLocationSelect?: (location: {
    longitude: number;
    latitude: number;
    name?: string;
  }) => void;
}

export default function MapBase({
  onMapReady,
  onLocationSelect,
}: MapBaseProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [showFireData, setShowFireData] = useState(true);
  const [showAirQuality, setShowAirQuality] = useState(true);
  const [showPrecipitation, setShowPrecipitation] = useState(true);
  const [showTemperature, setShowTemperature] = useState(true);
  const [showHumidity, setShowHumidity] = useState(true);
  const [showFireRisk, setShowFireRisk] = useState(true);

  // Fire impact lightweight state
  const [fireBannerVisible, setFireBannerVisible] = useState(false);
  const [fireBannerLevel, setFireBannerLevel] = useState<
    "Low" | "Moderate" | "High"
  >("Low");
  const [fireBannerMsg, setFireBannerMsg] = useState("");

  // Keep refs with latest toggle states for event handlers attached once
  const showPrecipitationRef = useRef(showPrecipitation);
  const showTemperatureRef = useRef(showTemperature);
  const showHumidityRef = useRef(showHumidity);
  const showFireRiskRef = useRef(showFireRisk);

  useEffect(() => {
    showPrecipitationRef.current = showPrecipitation;
    showTemperatureRef.current = showTemperature;
    showHumidityRef.current = showHumidity;
    showFireRiskRef.current = showFireRisk;
  }, [showPrecipitation, showTemperature, showHumidity, showFireRisk]);

  useEffect(() => {
    if (!mapContainer.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`,
      center: [-98, 39],
      zoom: 3.5,
    });

    mapRef.current = map;

    // Update cursor style based on precipitation layer state
    const mapCanvas = map.getCanvas();
    if (showPrecipitation) {
      mapCanvas.style.cursor = "crosshair";
    } else {
      mapCanvas.style.cursor = "";
    }

    map.on("load", () => {
      setMapInstance(map);
      onMapReady(map);

      // Add click event for weather data
      map.on("click", async (e) => {
        // Only handle clicks if at least one weather layer is enabled (use refs for latest state)
        if (
          !showPrecipitationRef.current &&
          !showTemperatureRef.current &&
          !showHumidityRef.current &&
          !showFireRiskRef.current
        )
          return;

        const { lng, lat } = e.lngLat;

        // Remove existing popup if any
        if (popupRef.current) {
          popupRef.current.remove();
        }

        // Create loading popup
        const loadingPopup = new maplibregl.Popup({
          closeOnClick: false,
          className: "weather-popup",
          maxWidth: "none",
        })
          .setLngLat([lng, lat])
          .setHTML(
            '<div class="p-4 w-[250px] text-sm">Loading weather data...</div>'
          )
          .addTo(map);

        // Store popup reference
        popupRef.current = loadingPopup;

        // Clear popup reference when popup is closed
        loadingPopup.on("close", () => {
          popupRef.current = null;
        });

        try {
          // Build popup content
          let popupContent = `
            <div class="p-4 min-w-[150px]">
              <p class="text-sm mb-2"><strong>Longitude:</strong> ${lng.toFixed(
                4
              )}, <strong>Latitude:</strong> ${lat.toFixed(4)}</p>
          `;

          // Lightweight fire impact (client-only, no backend change):
          // fetch recent fires and compute nearest distance; raise banner if close
          try {
            const fireResp = await (
              await fetch(
                `${
                  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
                }/api/v1/fire-data/recent`,
                { cache: "no-cache" }
              )
            ).json();
            const fires: { latitude: number; longitude: number }[] =
              fireResp?.data || [];
            let nearestKm = Infinity;
            for (const f of fires) {
              const R = 6371; // km
              const dLat = ((f.latitude - lat) * Math.PI) / 180;
              const dLng = ((f.longitude - lng) * Math.PI) / 180;
              const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos((lat * Math.PI) / 180) *
                  Math.cos((f.latitude * Math.PI) / 180) *
                  Math.sin(dLng / 2) ** 2;
              const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
              const d = R * c;
              if (d < nearestKm) nearestKm = d;
            }
            if (isFinite(nearestKm)) {
              let level: "Low" | "Moderate" | "High" = "Low";
              if (nearestKm < 10) level = "High";
              else if (nearestKm < 20) level = "Moderate";
              setFireBannerLevel(level);
              setFireBannerMsg(`Nearest fire: ${nearestKm.toFixed(1)} km`);
              setFireBannerVisible(level !== "Low");
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Fire Impact (proximity)</p>
                  <p class="text-sm">Nearest Fire: ${nearestKm.toFixed(
                    1
                  )} km</p>
                  <p class="text-xs text-gray-600">Level: ${level}</p>
                </div>
              `;
            }
          } catch {}

          // Fetch precipitation data if enabled
          if (showPrecipitationRef.current) {
            try {
              const precipData =
                await PrecipitationService.getCurrentPrecipitationByLocation(
                  lng,
                  lat
                );
              popupContent += `
                <div class="mb-2 p-2 bg-cyan-50 rounded">
                  <p class="text-sm font-semibold text-cyan-800">Precipitation (1 Days)</p>
                  <p class="text-sm">${PrecipitationService.formatPrecipitation(
                    precipData.total_precipitation_mm
                  )}</p>
                </div>
              `;
            } catch (error) {
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Precipitation</p>
                  <p class="text-sm text-red-600">Failed to load data</p>
                </div>
              `;
            }
          }

          // Fetch temperature data if enabled
          if (showTemperatureRef.current) {
            try {
              const tempData =
                await TemperatureService.getCurrentTemperatureByLocation(
                  lng,
                  lat
                );
              popupContent += `
                <div class="mb-2 p-2 bg-orange-50 rounded">
                  <p class="text-sm font-semibold text-orange-800">Temperature</p>
                  <p class="text-sm">${TemperatureService.formatTemperature(
                    tempData.temperature
                  )}</p>
                </div>
              `;
            } catch (error) {
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Temperature</p>
                  <p class="text-sm text-red-600">Failed to load data</p>
                </div>
              `;
            }
          }

          // Fetch humidity data if enabled
          if (showHumidityRef.current) {
            try {
              const humidityData =
                await HumidityService.getCurrentHumidityByLocation(lng, lat);
              popupContent += `
                <div class="mb-2 p-2 bg-blue-50 rounded">
                  <p class="text-sm font-semibold text-blue-800">Humidity</p>
                  <p class="text-sm">${HumidityService.formatHumidity(
                    humidityData.relative_humidity
                  )}</p>
                  <p class="text-xs text-gray-600">Dew Point: ${HumidityService.formatDewPoint(
                    humidityData.dew_point_celsius
                  )}</p>
                </div>
              `;
            } catch (error) {
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Humidity</p>
                  <p class="text-sm text-red-600">Failed to load data</p>
                </div>
              `;
            }
          }

          // Fetch fire risk data if enabled
          if (showFireRiskRef.current) {
            try {
              const fireRiskData = await FireRiskService.getFireRiskByLocation(
                lng,
                lat
              );
              const riskLevel = FireRiskService.getFireRiskLevel(
                fireRiskData.wildfire_risk_index
              );
              const riskColor = FireRiskService.getFireRiskColor(
                fireRiskData.wildfire_risk_index
              );
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Fire Risk</p>
                  <p class="text-sm">Index: ${FireRiskService.formatFireRiskIndex(
                    fireRiskData.wildfire_risk_index
                  )}</p>
                  <p class="text-xs text-gray-600">Level: ${riskLevel}</p>
                </div>
              `;
            } catch (error) {
              popupContent += `
                <div class="mb-2 p-2 bg-red-50 rounded">
                  <p class="text-sm font-semibold text-red-800">Fire Risk</p>
                  <p class="text-sm text-red-600">Failed to load data</p>
                </div>
              `;
            }
          }

          popupContent += "</div>";
          loadingPopup.setHTML(popupContent);
        } catch (error) {
          console.error("Failed to fetch weather data:", error);
          loadingPopup.setHTML(`
            <div class="p-4 min-w-[200px]">
              <p class="text-sm mb-1"><strong>Longitude:</strong> ${lng.toFixed(
                4
              )}</p>
              <p class="text-sm mb-1"><strong>Latitude:</strong> ${lat.toFixed(
                4
              )}</p>
              <p class="text-sm text-red-600">Failed to load weather data</p>
            </div>
          `);
        }

        // Notify parent component about location selection
        if (onLocationSelect) {
          onLocationSelect({
            longitude: lng,
            latitude: lat,
          });
        }
      });
    });

    return () => map.remove();
  }, [onMapReady]);

  // Update cursor style when weather layers change
  useEffect(() => {
    if (mapRef.current) {
      const mapCanvas = mapRef.current.getCanvas();
      if (
        showPrecipitation ||
        showTemperature ||
        showHumidity ||
        showFireRisk
      ) {
        mapCanvas.style.cursor = "crosshair";
      } else {
        mapCanvas.style.cursor = "";
      }
    }
  }, [showPrecipitation, showTemperature, showHumidity, showFireRisk]);

  const handleStationClick = (station: ProcessedStation) => {
    if (!mapRef.current) return;

    // Fly to station location
    mapRef.current.flyTo({
      center: [station.coordinates[0], station.coordinates[1]], // [lng, lat]
      zoom: 12,
      duration: 1500,
    });
  };

  const handleFireClick = (fire: FireDataRecord) => {
    if (!mapRef.current) return;

    // Fly to fire location
    mapRef.current.flyTo({
      center: [fire.longitude, fire.latitude], // [lng, lat]
      zoom: 12,
      duration: 1500,
    });
  };

  const handleLocateMe = () => {
    if (!mapRef.current) return;

    // Request user location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;

          // Notify parent component
          if (onLocationSelect) {
            onLocationSelect({
              longitude,
              latitude,
              name: "Your Location",
            });
          }

          // Fly to user location
          mapRef.current!.flyTo({
            center: [longitude, latitude],
            zoom: 12,
            duration: 2000,
          });

          // Add user location marker
          const userMarker = new maplibregl.Marker({
            color: "#3B82F6",
            scale: 1.2,
          })
            .setLngLat([longitude, latitude])
            .addTo(mapRef.current!);

          // Create popup
          const popup = new maplibregl.Popup({ offset: 12 }).setHTML(`
              <div class="p-2">
                <h3 class="font-semibold text-blue-600 flex items-center">
                  <img src="/maps.png" alt="Location" class="w-4 h-4 mr-1 object-contain" />
                  Your Location
                </h3>
                <p class="text-sm text-gray-600">Latitude: ${latitude.toFixed(
                  4
                )}</p>
                <p class="text-sm text-gray-600">Longitude: ${longitude.toFixed(
                  4
                )}</p>
              </div>
            `);

          userMarker.setPopup(popup);

          // Remove marker after 10 seconds
          setTimeout(() => {
            userMarker.remove();
          }, 10000);
        },
        (error) => {
          console.error("Location failed:", error);
          alert(
            "Failed to get your location. Please check your browser permissions."
          );
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        }
      );
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  return (
    <div className="relative w-full h-full">
      <FireImpactBanner
        visible={fireBannerVisible}
        level={fireBannerLevel}
        message={fireBannerMsg}
        onClose={() => setFireBannerVisible(false)}
      />
      <div ref={mapContainer} className="w-full h-full" />

      {/* Air Quality Cluster Layer */}
      {mapInstance && (
        <AirQualityClusterLayer
          map={mapInstance}
          onStationClick={handleStationClick}
          visible={showAirQuality}
        />
      )}

      {/* Fire Data Layer */}
      {mapInstance && (
        <FireDataLayer
          map={mapInstance}
          onFireClick={handleFireClick}
          visible={showFireData}
        />
      )}

      {/* Map Controls */}
      <MapControls
        showFireData={showFireData}
        showAirQuality={showAirQuality}
        showPrecipitation={showPrecipitation}
        showTemperature={showTemperature}
        showHumidity={showHumidity}
        showFireRisk={showFireRisk}
        onToggleFireData={setShowFireData}
        onToggleAirQuality={setShowAirQuality}
        onTogglePrecipitation={setShowPrecipitation}
        onToggleTemperature={setShowTemperature}
        onToggleHumidity={setShowHumidity}
        onToggleFireRisk={setShowFireRisk}
      />

      {/* Location button on map - top-right above MapControls, not overlapping */}
      <div className="absolute top-4 right-4 z-30">
        <button
          onClick={handleLocateMe}
          className="bg-white/95 backdrop-blur text-gray-800 px-4 py-3 rounded-xl shadow-xl border border-gray-200 transition-all duration-200 hover:shadow-2xl hover:bg-white focus:ring-2 focus:ring-blue-400 flex items-center gap-2"
          title="Locate my position"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-sm font-semibold">Locate</span>
        </button>
      </div>
    </div>
  );
}
