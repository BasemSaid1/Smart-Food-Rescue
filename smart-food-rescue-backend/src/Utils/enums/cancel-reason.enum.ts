// أكواد ثابتة لأسباب إلغاء الطلبات والتبرعات.
// سبب الإلغاء نفسه نص حر من المستخدم، والكود ده بيتبعت للفرونت
// عشان يترجمه بدل ما يعرض نص إنجليزي/عربي حر.
export enum CancelReasonCodeEnum {
  DonorCouldNotKeep = "DONOR_COULD_NOT_KEEP",
  FoodNoLongerSafe = "FOOD_NO_LONGER_SAFE",
  PickupTimeMismatch = "PICKUP_TIME_MISMATCH",
  CharityCouldNotCollect = "CHARITY_COULD_NOT_COLLECT",
  NoLongerNeeded = "NO_LONGER_NEEDED",
  DuplicateRequest = "DUPLICATE_REQUEST",
  CharitySelected = "CHARITY_SELECTED",
  Other = "OTHER",
}
