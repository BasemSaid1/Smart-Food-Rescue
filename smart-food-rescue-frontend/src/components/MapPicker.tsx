import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useI18n } from "../lib/i18n";

const pin = L.divIcon({
  className: "",
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#0F7355;border:3px solid white;box-shadow:0 0 0 1px #0F7355"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const ClickHandler = ({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) => {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
};

const Recenter = ({ lat, lng }: { lat: number; lng: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
};

interface SearchResult {
  display_name: string;
  lat: string;
  lon: string;
}

const FALLBACK = { lat: 30.0444, lng: 31.2357 };

export const MapPicker = ({
  lat,
  lng,
  onChange,
  hint,
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number, label?: string) => void;
  hint?: string;
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");

  const safeLat = Number.isFinite(lat) ? lat : FALLBACK.lat;
  const safeLng = Number.isFinite(lng) ? lng : FALLBACK.lng;

  const center = useMemo<[number, number]>(
    () => [safeLat, safeLng],
    [safeLat, safeLng],
  );

  const search = async () => {
    if (query.trim().length < 3) return;
    setSearching(true);
    setNote("");
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=en&q=${encodeURIComponent(
          query,
        )}`,
      );
      const data = (await response.json()) as SearchResult[];
      setResults(data);
      if (data.length === 0) setNote(t("No place matched that search."));
    } catch {
      setResults([]);
      setNote(t("Search is not available right now, pick the spot on the map."));
    } finally {
      setSearching(false);
    }
  };

  // بنجيب اسم المكان من الإحداثيات عشان خانة العنوان تتملى لوحدها
  const reverse = async (nextLat: number, nextLng: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=en&lat=${nextLat}&lon=${nextLng}`,
      );
      const data = (await response.json()) as { display_name?: string };
      if (data.display_name) onChange(nextLat, nextLng, data.display_name);
    } catch {
      // الاسم اختياري: الإحداثيات اتحفظت بالفعل
    }
  };

  const pick = (nextLat: number, nextLng: number, label?: string) => {
    const roundedLat = Number(nextLat.toFixed(6));
    const roundedLng = Number(nextLng.toFixed(6));

    onChange(roundedLat, roundedLng, label);

    if (!label) void reverse(roundedLat, roundedLng);
  };

  const useMyLocation = () => {
    setNote("");

    if (!navigator.geolocation) {
      setNote(t("This browser cannot read your location, pick the spot instead."));
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        pick(position.coords.latitude, position.coords.longitude);
      },
      () => {
        setLocating(false);
        setNote(
          t(
            "Could not read your location. Allow location access or pick the spot on the map.",
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className="input"
          placeholder={t("Search a place (e.g. Nasr City, Cairo)")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void search();
            }
          }}
        />
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost flex-1 sm:flex-none"
            onClick={() => void search()}
            disabled={searching}
          >
            {searching ? t("Searching...") : t("Search")}
          </button>
          <button
            type="button"
            className="btn-ghost flex-1 sm:flex-none"
            onClick={useMyLocation}
            disabled={locating}
          >
            {locating ? t("Locating...") : t("Use my location")}
          </button>
        </div>
      </div>

      {results.length > 0 ? (
        <ul className="max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white text-sm">
          {results.map((result) => (
            <li key={`${result.lat}-${result.lon}`}>
              <button
                type="button"
                className="w-full px-3 py-2 text-start hover:bg-slate-50"
                onClick={() => {
                  pick(Number(result.lat), Number(result.lon), result.display_name);
                  setResults([]);
                  setQuery(result.display_name);
                }}
              >
                {result.display_name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="h-56 overflow-hidden rounded-lg border border-slate-200 sm:h-64">
        <MapContainer
          center={center}
          zoom={12}
          scrollWheelZoom
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker
            position={[safeLat, safeLng]}
            icon={pin}
            draggable
            eventHandlers={{
              dragend(event) {
                const marker = event.target as L.Marker;
                const point = marker.getLatLng();
                pick(point.lat, point.lng);
              },
            }}
          />
          <ClickHandler onPick={(nextLat, nextLng) => pick(nextLat, nextLng)} />
          <Recenter lat={safeLat} lng={safeLng} />
        </MapContainer>
      </div>

      <p className="text-xs text-slate-500">
        {hint ??
          t(
            "Tap the map or drag the pin to the exact spot. The pin is what gets saved.",
          )}
      </p>

      <p className="text-xs text-slate-400">
        Lat {safeLat.toFixed(5)}, Lng {safeLng.toFixed(5)}
      </p>

      {note ? <p className="text-xs text-warn-700">{note}</p> : null}
    </div>
  );
};
