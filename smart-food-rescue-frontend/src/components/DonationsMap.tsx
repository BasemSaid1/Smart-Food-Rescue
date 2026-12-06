import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Donation } from "../types";
import { timeLeft } from "../lib/format";

const icon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#16a34a;border:3px solid white;box-shadow:0 0 0 1px #16a34a"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export const DonationsMap = ({
  donations,
  onSelect,
}: {
  donations: Donation[];
  onSelect?: (donation: Donation) => void;
}) => {
  const first = donations[0];

  return (
    <div className="h-80 overflow-hidden rounded-lg border border-slate-200">
      <MapContainer
        center={[first?.location.lat ?? 30.0444, first?.location.lng ?? 31.2357]}
        zoom={11}
        scrollWheelZoom
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {donations.map((donation) => (
          <Marker
            key={donation._id}
            position={[donation.location.lat, donation.location.lng]}
            icon={icon}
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
