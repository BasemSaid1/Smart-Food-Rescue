import type { ApiResponse } from "../types";
import { getLang } from "./i18n";

// الفرونت بيكلم نفس الأصل (vite proxy) عشان الكوكيز تشتغل SameSite=Lax.
// لو VITE_API_URL متسابة على localhost المطلق القديم، بنستخدم المسار النسبي برضه
const RAW = import.meta.env.VITE_API_URL as string | undefined;

const isLocalAbsolute = (value: string): boolean =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api\/v1\/?$/.test(value);

const BASE = !RAW || isLocalAbsolute(RAW) ? "/api/v1" : RAW;

// المسار الأساسي للـ API، مستخدم كمان في بث الإشعارات (SSE)
export const API_BASE = BASE;

export const API_ORIGIN = BASE.startsWith("http")
  ? BASE.replace(/\/api\/v1\/?$/, "")
  : "";

export const assetUrl = (path: string): string => {
  if (path.startsWith("http")) return path;
  return `${API_ORIGIN}/${path.replace(/^\//, "")}`;
};

const CSRF_COOKIE = "sfr_csrf";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SESSION_PATHS = [
  "/auth/login",
  "/auth/signup",
  "/auth/refresh-token",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/logout",
];

export const SESSION_EXPIRED_EVENT = "sfr:session-expired";

const readCookie = (name: string): string | null => {
  const part = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
};

// تجديد واحد بس في نفس اللحظة، وكل الطلبات اللي جاية تستنى نفس النتيجة
let refreshInFlight: Promise<boolean> | null = null;

const refreshSession = async (): Promise<boolean> => {
  if (!refreshInFlight) {
    // الباك إند بيفحص CSRF على refresh-token كمان لأنه بيستخدم كوكي الجلسة
    const csrf = readCookie(CSRF_COOKIE);

    refreshInFlight = fetch(`${BASE}/auth/refresh-token`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(csrf ? { "x-csrf-token": csrf } : {}),
      },
      body: "{}",
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
};

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
}

const request = async <T>(
  path: string,
  options: RequestOptions = {},
  retry = true,
): Promise<ApiResponse<T>> => {
  const method = options.method ?? "GET";
  // لغة الواجهة الحالية: الباك إند بيرجع رسائله بالعربي أو الإنجليزي حسبها
  const headers: Record<string, string> = {
    "Accept-Language": getLang(),
  };

  if (options.body) headers["Content-Type"] = "application/json";

  if (UNSAFE_METHODS.has(method)) {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers["x-csrf-token"] = csrf;
  }

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: "include",
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    ...(options.form ? { body: options.form } : {}),
  });

  const payload = (await response.json().catch(() => ({}))) as
    | ApiResponse<T>
    | { message?: string };

  // التوكن خلص؟ بنجدد مرة واحدة ونعيد الطلب
  if (response.status === 401 && retry && !SESSION_PATHS.includes(path)) {
    const refreshed = await refreshSession();

    if (refreshed) return request<T>(path, options, false);

    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new Error("Your session expired, please sign in again");
  }

  if (!response.ok) {
    throw new Error(
      (payload as { message?: string }).message ?? "Request failed",
    );
  }

  return payload as ApiResponse<T>;
};

export const api = request;

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong";
