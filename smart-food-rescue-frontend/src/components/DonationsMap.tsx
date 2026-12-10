import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Donation, Point } from "../types";
import { useT } from "../lib/i18n";
import { timeLeft } from "../lib/format";

const donationIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#0F7355;border:3px solid white;box-shadow:0 0 0 1px #0F7355"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const selfIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#8C939B;border:3px solid white;box-shadow:0 0 0 1px #8C939B"></div>',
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
    <div className="h-[calc(100dvh-13rem)] min-h-[340px] overflow-hidden rounded-lg border border-ink-200 lg:h-[58vh]">
      <MapContainer
        center={mapCenter}
        zoom={11}
        scrollWheelZoom
        style={{ height: "100%", minHeight: 288, width: "100%" }}
      >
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
              {donation.quantityKg} {t("kg")} · {timeLeft(donation.expiresAt)}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
