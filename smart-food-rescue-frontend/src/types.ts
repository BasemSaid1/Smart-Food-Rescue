export type Role = "Donor" | "Charity" | "Admin";

export type DonationStatus =
  | "Available"
  | "Reserved"
  | "Completed"
  | "Expired"
  | "Cancelled";

export type RequestStatus =
  | "Pending"
  | "Accepted"
  | "Rejected"
  | "PickedUp"
  | "Delivered"
  | "Cancelled";

export type FoodCategory =
  | "Cooked"
  | "Bakery"
  | "Produce"
  | "Dairy"
  | "Canned"
  | "Other";

export interface Point {
  lat: number;
  lng: number;
}

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  phone?: string;
  address?: string;
  organizationName?: string;
  registrationNumber?: string;
  capacityKg?: number;
  location?: Point;
  blockedAt?: string;
  createdAt: string;
}

export interface Donation {
  _id: string;
  title: string;
  description?: string;
  category: FoodCategory;
  quantityKg: number;
  meals?: number;
  pickupAddress: string;
  location: Point;
  availableFrom: string;
  expiresAt: string;
  images?: string[];
  status: DonationStatus;
  createdBy: User | string;
  acceptedBy?: User | string;
  completedAt?: string;
  createdAt: string;
  distanceKm?: number;
}

export interface TimelineEntry {
  status: RequestStatus;
  at: string;
  by?: string;
  note?: string;
}

export interface FoodRequest {
  _id: string;
  donationId: Donation | string;
  charityId: User | string;
  donorId: User | string;
  status: RequestStatus;
  note?: string;
  rejectionReason?: string;
  timeline: TimelineEntry[];
  createdAt: string;
}

export interface Notification {
  _id: string;
  type: string;
  title: string;
  body: string;
  senderId?: User | string;
  donationId?: string;
  requestId?: string;
  readAt?: string;
  createdAt: string;
}

export interface RankedItem {
  id: string;
  name: string;
  distanceKm: number;
  score: number;
  reason: string;
  donation?: Donation | null;
}

export interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export interface StatsOverview {
  totalDonations: number;
  activeDonations: number;
  completedDonations: number;
  kgRescued: number;
  mealsRescued: number;
  totalDonors: number;
  totalCharities: number;
  totalRequests: number;
  pendingRequests: number;
  deliveredRequests: number;
  matchRate: number;
  avgKgPerDonation: number;
}

export interface MonthlyPoint {
  month: string;
  kg: number;
  meals: number;
  donations: number;
}

export const CATEGORIES: FoodCategory[] = [
  "Cooked",
  "Bakery",
  "Produce",
  "Dairy",
  "Canned",
  "Other",
];
