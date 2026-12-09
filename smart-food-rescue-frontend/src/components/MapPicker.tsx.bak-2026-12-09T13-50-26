import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const icon = L.divIcon({
  className: "",
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#16a34a;border:3px solid white;box-shadow:0 0 0 1px #16a34a"></div>',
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

export const MapPicker = ({
  lat,
  lng,
  onChange,
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number, label?: string) => void;
}) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const center = useMemo<[number, number]>(() => [lat, lng], [lat, lng]);

  const search = async () => {
    if (query.trim().length < 3) return;
    setSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
          query,
        )}`,
      );
      const data = (await response.json()) as SearchResult[];
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Search a place (e.g. Nasr City, Cairo)"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void search();
            }
          }}
        />
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void search()}
          disabled={searching}
        >
          {searching ? "Searching..." : "Search"}
        </button>
      </div>

      {results.length > 0 ? (
        <ul className="max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white text-sm">
          {results.map((result) => (
            <li key={`${result.lat}-${result.lon}`}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-slate-50"
                onClick={() => {
                  onChange(
                    Number(result.lat),
                    Number(result.lon),
                    result.display_name,
                  );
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

      <div className="h-64 overflow-hidden rounded-lg border border-slate-200">
        <MapContainer center={center} zoom={12} scrollWheelZoom>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[lat, lng]} icon={icon} />
          <ClickHandler onPick={(nextLat, nextLng) => onChange(nextLat, nextLng)} />
          <Recenter lat={lat} lng={lng} />
        </MapContainer>
      </div>

      <p className="text-xs text-slate-500">
        Click on the map to move the pin. Lat {lat.toFixed(5)}, Lng{" "}
        {lng.toFixed(5)}
      </p>
    </div>
  );
};
