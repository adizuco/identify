"use client";
import React, { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import { LocateFixed, Loader2, MapPin } from "lucide-react";

const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 text-sm animate-pulse">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  ),
});

interface LocationPickerProps {
  /** "lat, lon" string (matches the office modal state) or empty */
  value: string;
  onChange: (coords: string, address: string) => void;
  radius?: number;
  onRadiusChange?: (radius: number) => void;
}

function parseCoords(value: string): { lat: number | null; lon: number | null } {
  if (value && value.includes(",")) {
    const [la, lo] = value.split(",").map((s) => parseFloat(s.trim()));
    if (Number.isFinite(la) && Number.isFinite(lo) && !(la === 0 && lo === 0)) {
      return { lat: la, lon: lo };
    }
  }
  return { lat: null, lon: null };
}

export function LocationPicker({ value, onChange, radius = 200, onRadiusChange }: LocationPickerProps) {
  const { t } = useTranslation();
  const { lat, lon } = useMemo(() => parseCoords(value), [value]);
  const [locating, setLocating] = useState(false);

  const handlePick = useCallback(
    async (la: number, lo: number) => {
      const coords = `${la.toFixed(6)}, ${lo.toFixed(6)}`;
      // Optimistic update first; reverse-geocode is best-effort.
      onChange(coords, "");
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${la}&lon=${lo}&accept-language=uz`
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.display_name) onChange(coords, data.display_name);
        }
      } catch {
        /* keep coords without an address */
      }
    },
    [onChange]
  );

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        handlePick(pos.coords.latitude, pos.coords.longitude);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [handlePick]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" />
          {t("location_picker.hint", { defaultValue: "Tap the map or drag the pin to set the office location" })}
        </p>
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-60"
          disabled={locating}
        >
          {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
          {t("location_picker.use_my_location", { defaultValue: "Use my location" })}
        </button>
      </div>

      <div className="h-56 w-full overflow-hidden rounded-xl ring-1 ring-slate-200 dark:ring-slate-700">
        <LocationPickerMap lat={lat} lon={lon} radius={radius} onPick={handlePick} />
      </div>

      {lat != null && lon != null ? (
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {lat.toFixed(5)}, {lon.toFixed(5)}
        </p>
      ) : (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {t("location_picker.not_set", { defaultValue: "Location not selected yet" })}
        </p>
      )}

      {onRadiusChange && (
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t("location_picker.radius", { defaultValue: "Check-in radius" })}</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{radius} m</span>
          </div>
          <input
            type="range"
            min={50}
            max={1000}
            step={10}
            value={radius}
            onChange={(e) => onRadiusChange(parseInt(e.target.value, 10))}
            className="w-full accent-blue-600"
          />
        </div>
      )}
    </div>
  );
}

export default LocationPicker;
