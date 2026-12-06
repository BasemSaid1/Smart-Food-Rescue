import type { ApiResponse } from "../types";

const BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  "http://localhost:3650/api/v1";

export const API_ORIGIN = BASE.replace(/\/api\/v1\/?$/, "");

export const assetUrl = (path: string): string => {
  if (path.startsWith("http")) return path;
  return `${API_ORIGIN}/${path.replace(/^\//, "")}`;
};

const TOKEN_KEY = "sfr_token";

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);

export const setToken = (token: string | null): void => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
}

export const api = async <T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> => {
  const token = getToken();

  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    ...(options.form ? { body: options.form } : {}),
  });

  const payload = (await response.json().catch(() => ({}))) as
    | ApiResponse<T>
    | { message?: string };

  if (!response.ok) {
    throw new Error(
      (payload as { message?: string }).message ?? "Request failed",
    );
  }

  return payload as ApiResponse<T>;
};

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong";
