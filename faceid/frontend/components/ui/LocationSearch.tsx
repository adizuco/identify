import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MapPin, Search, Loader2 } from 'lucide-react';

interface LocationSearchProps {
  value: string;
  onChange: (coords: string, name: string) => void;
  placeholder?: string;
}

interface Prediction {
  place_id: string;
  description: string;
}

let googleScriptLoaded = false;
let googleScriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (googleScriptLoaded) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
    if (!key) { reject('No Google Maps key'); return; }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
    script.async = true;
    script.onload = () => { googleScriptLoaded = true; resolve(); };
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return googleScriptPromise;
}

export function LocationSearch({ value, onChange, placeholder = "Manzilni kiriting..." }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [ready, setReady] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const autocompleteRef = useRef<any>(null);
  const geocoderRef = useRef<any>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadGoogleScript().then(() => {
      autocompleteRef.current = new (window as any).google.maps.places.AutocompleteService();
      geocoderRef.current = new (window as any).google.maps.Geocoder();
      setReady(true);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchPlaces = useCallback((input: string) => {
    if (!ready || !autocompleteRef.current || input.length < 2) {
      setPredictions([]);
      return;
    }
    setLoading(true);
    autocompleteRef.current.getPlacePredictions(
      { input, componentRestrictions: { country: 'uz' } },
      (results: any[] | null, status: string) => {
        setLoading(false);
        if (status === 'OK' && results) {
          setPredictions(results.map((r: any) => ({ place_id: r.place_id, description: r.description })));
          setShowDropdown(true);
        } else {
          setPredictions([]);
        }
      }
    );
  }, [ready]);

  const handleInput = (text: string) => {
    setQuery(text);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => searchPlaces(text), 300);
  };

  const selectPlace = (prediction: Prediction) => {
    if (!geocoderRef.current) return;
    setLoading(true);
    geocoderRef.current.geocode({ placeId: prediction.place_id }, (results: any[], status: string) => {
      setLoading(false);
      if (status === 'OK' && results[0]) {
        const loc = results[0].geometry.location;
        const coords = `${loc.lat().toFixed(6)}, ${loc.lng().toFixed(6)}`;
        onChange(coords, prediction.description);
        setQuery(prediction.description);
        setShowDropdown(false);
      }
    });
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={e => handleInput(e.target.value)}
          onFocus={() => predictions.length > 0 && setShowDropdown(true)}
          placeholder={placeholder}
          className="flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-9 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white"
        />
        {loading && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 text-slate-400 animate-spin" />}
      </div>

      {showDropdown && predictions.length > 0 && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl max-h-60 overflow-y-auto">
          {predictions.map((p) => (
            <button
              key={p.place_id}
              type="button"
              onClick={() => selectPlace(p)}
              className="w-full text-left px-3 py-2.5 text-sm hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors flex items-start gap-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
            >
              <MapPin className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
              <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{p.description}</span>
            </button>
          ))}
        </div>
      )}

      {value && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          {value}
        </p>
      )}
    </div>
  );
}
