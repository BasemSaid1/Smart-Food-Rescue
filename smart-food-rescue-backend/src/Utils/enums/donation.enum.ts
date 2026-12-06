export enum DonationStatusEnum {
  Available = "Available",
  Reserved = "Reserved",
  Completed = "Completed",
  Expired = "Expired",
  Cancelled = "Cancelled",
}

export enum RequestStatusEnum {
  Pending = "Pending",
  Accepted = "Accepted",
  Rejected = "Rejected",
  PickedUp = "PickedUp",
  Delivered = "Delivered",
  Cancelled = "Cancelled",
}

export enum FoodCategoryEnum {
  Cooked = "Cooked",
  Bakery = "Bakery",
  Produce = "Produce",
  Dairy = "Dairy",
  Canned = "Canned",
  Other = "Other",
}

// طريقة تخزين الطعام من لحظة التحضير لحد الاستلام
export enum StorageTypeEnum {
  Ambient = "Ambient",
  Chilled = "Chilled",
  Frozen = "Frozen",
}

// مصدر التصنيف: المتبرع اختاره بنفسه أو الذكاء الاصطناعي اقترحه واتأكد منه
export enum CategorySourceEnum {
  Donor = "Donor",
  Gemini = "Gemini",
}
