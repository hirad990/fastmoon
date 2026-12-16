const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://fastmoon-api-89hx.onrender.com/v1").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  if (!API_BASE) {
    throw new ApiError("آدرس API تنظیم نشده است. متغیر NEXT_PUBLIC_API_BASE_URL را در تنظیمات Build قرار بده.");
  }

  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers, cache: "no-store" });
  } catch {
    throw new ApiError("ارتباط با سرور برقرار نشد. آدرس API و تنظیمات CORS را بررسی کن.");
  }

  const payload = await response.json().catch(() => null) as {
    data?: T;
    error?: { message?: string } | string;
  } | null;

  if (!response.ok) {
    const message = typeof payload?.error === "string"
      ? payload.error
      : payload?.error?.message || `درخواست ناموفق بود (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return (payload?.data ?? payload) as T;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("fastmoon_token");
}

export function saveToken(token: string): void {
  window.localStorage.setItem("fastmoon_token", token);
}

export function clearToken(): void {
  window.localStorage.removeItem("fastmoon_token");
}
