"use client";

import React, { useEffect, useRef } from "react";
import { useApp } from "./AppProvider";

export interface MapMarkerItem {
  id: number | string;
  title: string;
  subtitle?: string;
  category?: string;
  lat: number;
  lon: number;
}

export function InteractiveMap({
  centerLat = 23.2599,
  centerLon = 77.4126,
  zoom = 12,
  markers = [],
  onMapClick,
  polygonCoords,
  overlayTileUrl,
  heightClass = "h-80",
}: {
  centerLat?: number;
  centerLon?: number;
  zoom?: number;
  markers?: MapMarkerItem[];
  onMapClick?: (lat: number, lon: number) => void;
  polygonCoords?: Array<[number, number]>;
  overlayTileUrl?: string;
  heightClass?: string;
}) {
  const { lowBandwidth } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    if (lowBandwidth || !containerRef.current) return;
    let active = true;

    (async () => {
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
      }

      const map = L.map(containerRef.current).setView([centerLat, centerLon], zoom);
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      if (overlayTileUrl) {
        L.tileLayer(overlayTileUrl, {
          attribution: "Microsoft Planetary Computer STAC NDVI",
          opacity: 0.7,
          maxZoom: 18,
        }).addTo(map);
      }

      markers.forEach((m) => {
        if (!Number.isFinite(m.lat) || !Number.isFinite(m.lon)) return;
        const circle = L.circleMarker([m.lat, m.lon], {
          radius: 8,
          fillColor: "#166534",
          color: "#ffffff",
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9,
        }).addTo(map);
        circle.bindPopup(`<strong>${m.title}</strong><br/><small>${m.subtitle || m.category || ""}</small>`);
      });

      if (polygonCoords && polygonCoords.length >= 3) {
        L.polygon(polygonCoords, {
          color: "#15803d",
          fillColor: "#22c55e",
          fillOpacity: 0.25,
        }).addTo(map);
      }

      if (onMapClick) {
        map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
          onMapClick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
        });
      }
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  }, [centerLat, centerLon, zoom, markers, polygonCoords, overlayTileUrl, lowBandwidth, onMapClick]);

  if (lowBandwidth) {
    return (
      <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-xs">
        <strong>कम डेटा मोड सक्रिय है:</strong> मानचित्र टाइल्स बंद हैं। निर्देशांक: {centerLat.toFixed(4)}, {centerLon.toFixed(4)} ({markers.length} स्थान सूचीबद्ध)।
      </div>
    );
  }

  return <div ref={containerRef} className={`w-full ${heightClass} rounded-xl border border-[var(--border)] z-10`} />;
}
