import { distanceInKm } from "../geo/distance";

export interface IRankedItem {
  id: string;
  name: string;
  distanceKm: number;
  score: number;
  reason: string;
}

interface IPoint {
  lat: number;
  lng: number;
}

const round = (value: number): number => Math.round(value);

// ترتيب الجمعيات لتبرع معين: المسافة + السعة + قرب انتهاء الصلاحية
export const rankCharities = ({
  donation,
  charities,
}: {
  donation: { location: IPoint; quantityKg: number; expiresAt: Date };
  charities: Array<{
    _id: { toString(): string };
    organizationName?: string;
    firstName: string;
    lastName: string;
    location?: IPoint;
    capacityKg?: number;
  }>;
}): IRankedItem[] => {
  const hoursLeft =
    (new Date(donation.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60);

  const urgency = hoursLeft <= 6 ? 20 : hoursLeft <= 24 ? 12 : 4;

  const ranked = charities
    .filter((charity) => charity.location?.lat && charity.location?.lng)
    .map((charity) => {
      const distanceKm = distanceInKm({
        from: donation.location,
        to: charity.location as IPoint,
      });

      const distanceScore = Math.max(0, 60 - distanceKm * 4);
      const capacityScore =
        (charity.capacityKg ?? 0) >= donation.quantityKg ? 20 : 5;

      const score = Math.min(
        100,
        round(distanceScore + capacityScore + urgency),
      );

      const name =
        charity.organizationName ??
        `${charity.firstName} ${charity.lastName}`.trim();

      const reason =
        `${distanceKm} km away` +
        (capacityScore === 20
          ? ", capacity covers the donation"
          : ", capacity may be tight") +
        (urgency === 20 ? ", expires within 6 hours" : "");

      return {
        id: charity._id.toString(),
        name,
        distanceKm,
        score,
        reason,
      };
    })
    .sort((a, b) => b.score - a.score);

  return ranked;
};

// ترتيب التبرعات المتاحة لجمعية معينة
export const rankDonations = ({
  charity,
  donations,
}: {
  charity: { location?: IPoint; capacityKg?: number };
  donations: Array<{
    _id: { toString(): string };
    title: string;
    quantityKg: number;
    location: IPoint;
    expiresAt: Date;
  }>;
}): IRankedItem[] => {
  if (!charity.location) return [];

  return donations
    .map((donation) => {
      const distanceKm = distanceInKm({
        from: charity.location as IPoint,
        to: donation.location,
      });

      const hoursLeft =
        (new Date(donation.expiresAt).getTime() - Date.now()) /
        (1000 * 60 * 60);

      const distanceScore = Math.max(0, 60 - distanceKm * 4);
      const urgencyScore =
        hoursLeft <= 6 ? 25 : hoursLeft <= 24 ? 15 : hoursLeft <= 72 ? 8 : 2;
      const capacityScore =
        (charity.capacityKg ?? 0) >= donation.quantityKg ? 15 : 4;

      const score = Math.min(
        100,
        round(distanceScore + urgencyScore + capacityScore),
      );

      const reason =
        `${distanceKm} km away, ` +
        (hoursLeft <= 6
          ? "expires within 6 hours"
          : `${Math.max(1, round(hoursLeft))} hours left`) +
        (capacityScore === 15 ? ", fits your capacity" : ", check your capacity");

      return {
        id: donation._id.toString(),
        name: donation.title,
        distanceKm,
        score,
        reason,
      };
    })
    .sort((a, b) => b.score - a.score);
};
