import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Donation, Point } from "../types";
import { useT } from "../lib/i18n";
import { timeLeft } from "../lib/format";

const donationIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#16a34a;border:3px solid white;box-shadow:0 0 0 1px #16a34a"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const selfIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid white;box-shadow:0 0 0 1px #2563eb"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export const DonationsMap = ({
  donations,
  onSelect,
  center,
  self,
}: {
  donations: Donation[];
  onSelect?: (donation: Donation) => void;
  center?: Point;
  self?: { lat: number; lng: number; label?: string };
}) => {
  const t = useT();
  const first = donations[0];

  const mapCenter: [number, number] = center
    ? [center.lat, center.lng]
    : [first?.location.lat ?? 30.0444, first?.location.lng ?? 31.2357];

  return (
    <div className="h-72 overflow-hidden rounded-lg border border-slate-200 sm:h-80">
      <MapContainer center={mapCenter} zoom={11} scrollWheelZoom>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {self ? (
          <Marker position={[self.lat, self.lng]} icon={selfIcon}>
            <Popup>{self.label ?? t("Your location")}</Popup>
          </Marker>
        ) : null}

        {donations.map((donation) => (
          <Marker
            key={donation._id}
            position={[donation.location.lat, donation.location.lng]}
            icon={donationIcon}
            eventHandlers={{
              click: () => onSelect?.(donation),
            }}
          >
            <Popup>
              <strong>{donation.title}</strong>
              <br />
              {donation.quantityKg} kg - {timeLeft(donation.expiresAt)}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
