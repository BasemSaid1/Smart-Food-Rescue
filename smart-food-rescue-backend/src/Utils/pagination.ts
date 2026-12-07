export const MAX_LIMIT = 100;
export const DEFAULT_LIMIT = 20;

// قراءة page/limit بأمان: أرقام صحيحة، صفحة من 1، وحد أقصى للصفحة
export const parsePagination = (
  query: Record<string, string | undefined>,
  defaultLimit: number = DEFAULT_LIMIT,
): { page: number; limit: number; skip: number } => {
  const rawPage = Math.trunc(Number(query.page));
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawLimit = Math.trunc(Number(query.limit));
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, MAX_LIMIT)
      : defaultLimit;

  return { page, limit, skip: (page - 1) * limit };
};
