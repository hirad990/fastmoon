import { account, APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_FUNCTION_ID } from "@/lib/appwrite";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type FunctionExecutionResponse = {
  status?: string;
  responseStatusCode?: number;
  responseBody?: string;
  responseHeaders?: Array<{ name?: string; value?: string }>;
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const functionPath = `/v1${cleanPath}`;
  const method = (options.method || "GET").toUpperCase();
  const body = typeof options.body === "string"
    ? options.body
    : options.body == null
      ? ""
      : JSON.stringify(options.body);
  const functionHeaders: Record<string, string> = {};
  new Headers(options.headers).forEach((value, key) => { functionHeaders[key] = value; });

  let userJwt: string | null = null;
  if (token) {
    try {
      const sessionJwt = await account.createJWT();
      userJwt = sessionJwt.jwt;
      functionHeaders["x-fastmoon-jwt"] = userJwt;
    } catch {
      clearToken();
      throw new ApiError("نشست ورود منقضی شده است؛ دوباره وارد شو.", 401);
    }
  }

  let execution: FunctionExecutionResponse;
  try {
    const requestHeaders: Record<string, string> = {
      "X-Appwrite-Project": APPWRITE_PROJECT_ID,
      "Content-Type": "application/json",
      "Accept": "application/json",
    };
    if (userJwt) requestHeaders["X-Appwrite-JWT"] = userJwt;

    const response = await fetch(
      `${APPWRITE_ENDPOINT}/functions/${encodeURIComponent(APPWRITE_FUNCTION_ID)}/executions`,
      {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({
          body,
          async: false,
          path: functionPath,
          method,
          headers: functionHeaders,
        }),
        cache: "no-store",
      },
    );

    const responseData = await response.json().catch(() => null) as FunctionExecutionResponse & {
      message?: string;
      error?: { message?: string } | string;
    } | null;

    if (!response.ok) {
      if (response.status === 401 && token) clearToken();
      const errorMessage = typeof responseData?.error === "string"
        ? responseData.error
        : responseData?.error?.message || responseData?.message || `ارتباط با Appwrite ناموفق بود (${response.status}).`;
      throw new ApiError(errorMessage, response.status);
    }
    if (!responseData) throw new ApiError("پاسخ Appwrite قابل‌خواندن نیست.", response.status);
    execution = responseData;
  } catch (reason) {
    if (reason instanceof ApiError) throw reason;
    const message = reason instanceof Error ? reason.message : "ارتباط با Appwrite برقرار نشد.";
    throw new ApiError(message);
  }

  const status = execution.responseStatusCode || 200;
  if (status < 200 || status >= 300) {
    if (status === 401 && token) clearToken();
    let payload: { error?: { message?: string } | string; message?: string } | null = null;
    try {
      payload = JSON.parse(execution.responseBody || "null");
    } catch {
      payload = null;
    }
    const message = typeof payload?.error === "string"
      ? payload.error
      : payload?.error?.message || payload?.message || `درخواست ناموفق بود (${status}).`;
    throw new ApiError(message, status);
  }

  const rawBody = typeof execution.responseBody === "string" ? execution.responseBody.trim() : "";
  if (!rawBody) {
    const contentLength = execution.responseHeaders?.find((item) => item.name?.toLowerCase() === "content-length")?.value;
    throw new ApiError(
      `بدنه پاسخ تابع خالی برگشت (HTTP ${status}${contentLength ? `، طول اعلام‌شده ${contentLength} بایت` : ""}).`,
      status,
    );
  }

  let payload: { data?: T; error?: { message?: string } | string } | T;
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    throw new ApiError("پاسخ سرور قابل‌خواندن نیست.", status);
  }

  if (payload && typeof payload === "object" && "error" in payload && payload.error) {
    const errorValue = payload.error;
    const message = typeof errorValue === "string" ? errorValue : errorValue.message || `درخواست ناموفق بود (${status}).`;
    throw new ApiError(message, status);
  }

  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload.data ?? payload) as T;
  }
  return payload as T;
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
