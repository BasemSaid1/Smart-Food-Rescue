export const formatDate = (value?: string): string => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatDateTime = (value?: string): string => {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const timeLeft = (value?: string): string => {
  if (!value) return "-";
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return "expired";

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
};

// "6 km away" أو "600 m away"، وnull لو المسافة مش معروفة
export const distanceLabel = (km?: number | null): string | null => {
  if (typeof km !== "number" || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.max(50, Math.round(km * 1000))} m away`;
  return `${km.toFixed(1)} km away`;
};

export const personName = (person?: {
  firstName?: string;
  lastName?: string;
  organizationName?: string;
}): string => {
  if (!person) return "Unknown";
  return (
    person.organizationName ??
    `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim()
  );
};
