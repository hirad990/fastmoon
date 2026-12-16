import { ExecutionMethod } from "appwrite";
import { account, functions, APPWRITE_FUNCTION_ID } from "@/lib/appwrite";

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
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const functionPath = `/v1${cleanPath}`;
  const method = (options.method || "GET").toUpperCase() as ExecutionMethod;
  const body = typeof options.body === "string"
    ? options.body
    : options.body == null
      ? ""
      : JSON.stringify(options.body);
  const headers: Record<string, string> = {};
  new Headers(options.headers).forEach((value, key) => { headers[key] = value; });

  if (token) {
    try {
      const sessionJwt = await account.createJWT();
      headers["x-fastmoon-jwt"] = sessionJwt.jwt;
    } catch {
      clearToken();
      throw new ApiError("نشست ورود منقضی شده است؛ دوباره وارد شو.", 401);
    }
  }

  let execution;
  try {
    execution = await functions.createExecution({
      functionId: APPWRITE_FUNCTION_ID,
      async: false,
      body,
      xpath: functionPath,
      method,
      headers,
    });
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "ارتباط با Appwrite برقرار نشد.";
    throw new ApiError(message);
  }

  const status = execution.responseStatusCode || 200;
  let payload: { data?: T; error?: { message?: string } | string } | null = null;
  try {
    payload = JSON.parse(execution.responseBody || "null");
  } catch {
    throw new ApiError("پاسخ سرور قابل‌خواندن نیست.", status);
  }

  if (status < 200 || status >= 300) {
    if (status === 401 && token) clearToken();
    const message = typeof payload?.error === "string"
      ? payload.error
      : payload?.error?.message || `درخواست ناموفق بود (${status})`;
    throw new ApiError(message, status);
  }

  return (payload?.data ?? payload) as T;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("fastmoon_appwrite_session");
}

export function saveToken(_token = "appwrite-session"): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("fastmoon_appwrite_session", "appwrite-session");
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("fastmoon_appwrite_session");
}
