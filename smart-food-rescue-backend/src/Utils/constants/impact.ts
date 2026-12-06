// تقدير تعليمي: كل 1 كجم طعام = 2.5 وجبة.
// الرقم ده مش مرجع علمي معتمد، مستخدم بس لحساب أثر المشروع في الشاشات.
export const MEALS_PER_KG = 2.5;

export const toMeals = (kg: number): number => Math.round(kg * MEALS_PER_KG);
