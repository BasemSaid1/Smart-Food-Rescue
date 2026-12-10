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

export type StorageType = "Ambient" | "Chilled" | "Frozen";

export type CategorySource = "Donor" | "Gemini";

export type VerificationStatus = "Pending" | "Approved" | "Rejected";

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
  acceptedCategories?: FoodCategory[];
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  verifiedAt?: string;
  location?: Point;
  blockedAt?: string;
  // تاريخ تأكيد الإيميل، فاضي يعني الحساب لسه مش متأكد
  confirmedAt?: string;
  createdAt: string;
}

export interface EligibilityChecks {
  validData: boolean;
  availableNow: boolean;
  notExpired: boolean;
  safeWindow: boolean;
  categoryAccepted: boolean;
}

export interface Eligibility {
  eligible: boolean;
  reasons: string[];
  checks: EligibilityChecks;
  windowHours: number;
  safeHours: number;
}

export interface Donation {
  _id: string;
  title: string;
  description?: string;
  category: FoodCategory;
  categorySource?: CategorySource;
  tags?: string[];
  quantityKg: number;
  meals?: number;
  pickupAddress: string;
  location: Point;
  preparedAt: string;
  storageType: StorageType;
  availableFrom: string;
  expiresAt: string;
  images?: string[];
  status: DonationStatus;
  createdBy: User | string;
  acceptedBy?: User | string;
  completedAt?: string;
  // إلغاء التبرع من المتبرع مع السبب
  cancelledAt?: string;
  cancellationReason?: string;
  createdAt: string;
  distanceKm?: number;
  eligibility?: Eligibility;
}

export interface TimelineEntry {
  status: RequestStatus;
  at: string;
  by?: string;
  note?: string;
}

// خط التتبع اللي الباك إند بيرجعه مع كل طلب
export type TrackingStageKey =
  | "Requested"
  | "Accepted"
  | "PickupScheduled"
  | "PickupConfirmed"
  | "PickedUp"
  | "Delivered"
  | "Cancelled"
  | "Rejected";

export type TrackingNextStepKey =
  | "waitForDonor"
  | "schedulePickup"
  | "confirmPickupTime"
  | "confirmPickup"
  | "deliver"
  | "rate"
  | "done"
  | "cancelled"
  | "rejected";

export interface TrackingStage {
  key: TrackingStageKey;
  at: string | null;
  done: boolean;
}

export interface Tracking {
  stage: TrackingStageKey;
  stages: TrackingStage[];
  nextStep: TrackingNextStepKey;
  scheduledAt: string | null;
  overdue: boolean;
}

export interface RequestPickup {
  scheduledAt: string;
  windowMinutes: number;
  note?: string;
  by?: string;
  at?: string;
  confirmedAt?: string;
  confirmedBy?: string;
}

export interface RequestProof {
  images: string[];
  note?: string;
  by?: string;
  at?: string;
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
  // المسافة بين الجمعية ومكان الاستلام، الباك إند بيحسبها
  distanceKm?: number | null;
  // كود الاستلام 4 أرقام: بيتعمل وقت القبول، المتبرع بيشوفه والجمعية بتكتبه
  pickupCode?: string | null;
  pickupConfirmedAt?: string;
  // موعد الاستلام المتفق عليه وإثبات الاستلام
  pickup?: RequestPickup;
  proofOfDelivery?: RequestProof;
  // إلغاء الطلب: مين لغاه وليه
  cancelledBy?: string;
  cancelledByRole?: Role;
  cancellationReason?: string;
  cancelledAt?: string;
  // التتبع الجاهز للعرض
  tracking?: Tracking;
  // رسايل الشات اللي لسه ماتقريتش على الطلب ده
  unreadMessages?: number;
  rating?: {
    stars: number;
    comment?: string;
    at: string;
    by?: string;
  };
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

export interface ScoreBreakdown {
  distance: number;
  need?: number;
  capacity: number;
  urgency: number;
  category: number;
  reliability?: number;
}

export interface RankedItem {
  id: string;
  name: string;
  distanceKm: number;
  score: number;
  reason: string;
  // أسباب مقروءة، كل عامل في سطر
  reasons?: string[];
  breakdown?: ScoreBreakdown;
  eligibility?: EligibilityChecks;
  donation?: Donation | null;
}

export interface RejectedItem {
  id: string;
  name: string;
  distanceKm: number;
  reasons: string[];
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
  pendingCharities: number;
  // أرقام التوصيل والمطابقة الجديدة
  scheduledPickups?: number;
  overduePickups?: number;
  proofMissing?: number;
  cancelledRequests?: number;
  cancelledDonations?: number;
  needProfiles?: number;
  auditEvents?: number;
  avgRating?: number;
  ratedDeliveries?: number;
}

export interface DeliveryStageRow {
  status: RequestStatus;
  count: number;
}

export type CancelReasonCode =
  | "DONOR_COULD_NOT_KEEP"
  | "FOOD_NO_LONGER_SAFE"
  | "PICKUP_TIME_MISMATCH"
  | "CHARITY_COULD_NOT_COLLECT"
  | "NO_LONGER_NEEDED"
  | "DUPLICATE_REQUEST"
  | "CHARITY_SELECTED"
  | "OTHER";

export interface CancellationReasonRow {
  code: CancelReasonCode;
  count: number;
  // النص الحر اللي المستخدم كتبه (بيفضل موجود للتوافق مع أي واجهة قديمة)
  reason: string;
  // كلام المستخدم زي ما هو، للكود OTHER بس
  sample?: string;
}

export interface CharityNeed {
  _id?: string;
  charityId?: string;
  foodTypes: FoodCategory[];
  targetKgPerWeek: number | null;
  areas: string[];
  dailyCapacityKg: number | null;
  notes?: string;
  isActive: boolean;
}

export interface AuditLogRow {
  _id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId?: { firstName?: string; lastName?: string; organizationName?: string; role?: Role };
  meta?: Record<string, unknown>;
  createdAt: string;
}

export interface MonthlyPoint {
  month: string;
  kg: number;
  meals: number;
  donations: number;
}

export interface ImpactTotals {
  kgRescued: number;
  mealsRescued: number;
  donationsCompleted: number;
  charitiesServed: number;
  charitiesRegistered: number;
  donorsActive: number;
  deliveries: number;
  averageRating: number | null;
  ratingsCount: number;
}

export interface ImpactCategoryRow {
  category: FoodCategory;
  kg: number;
  meals: number;
  donations: number;
}

export interface ImpactCharityRow {
  id: string;
  name: string;
  kg: number;
  deliveries: number;
}

export interface ImpactSummary {
  totals: ImpactTotals;
  monthly: MonthlyPoint[];
  categories: ImpactCategoryRow[];
  topCharities: ImpactCharityRow[];
  generatedAt: string;
}

export const CATEGORIES: FoodCategory[] = [
  "Cooked",
  "Bakery",
  "Produce",
  "Dairy",
  "Canned",
  "Other",
];

export const STORAGE_TYPES: StorageType[] = ["Ambient", "Chilled", "Frozen"];

// نفس التقديرات التعليمية اللي في الباك إند (مش شهادة سلامة)
export const SAFE_WINDOW_HOURS: Record<StorageType, number> = {
  Ambient: 4,
  Chilled: 24,
  Frozen: 72,
};

// رسالة في شات الطلب بين المتبرع والجمعية
export interface ChatMessage {
  _id: string;
  requestId: string;
  senderId: string;
  senderRole: Role;
  body: string;
  createdAt: string;
  readAt?: string | null;
}
