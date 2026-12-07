const MIN_SECRET_LENGTH = 32;

// سر JWT ضعيف: قصير أو لسه على القيمة الافتراضية من dev.env.example
export const isWeakSecret = (value: string | undefined): boolean =>
  !value ||
  value.length < MIN_SECRET_LENGTH ||
  value.toLowerCase().includes("change_me");

export const minSecretLength = MIN_SECRET_LENGTH;
