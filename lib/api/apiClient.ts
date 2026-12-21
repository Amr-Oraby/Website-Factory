"use client";

import {
  clearAuthSession,
  getOrCreateGuestToken,
  getToken,
  getUserData,
  setAuthSession,
} from "./cookies";

export const APP_AUTH_EVENT = "app-auth-change";

let isRedirectingToLogin = false;
let refreshPromise: Promise<string | null> | null = null;

function isAuthEndpointExempt(endpoint: string): boolean {
  return (
    endpoint.includes("auth/login") ||
    endpoint.includes("auth/logout") ||
    endpoint.includes("auth/token/refresh")
  );
}

function getBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL environment variable is not configured."
    );
  }
  return baseUrl.replace(/\/+$/, "");
}

function getActiveLocale(): string {
  if (typeof document !== "undefined" && document.documentElement.lang) {
    return document.documentElement.lang;
  }
  return "en";
}

function handleUnauthorized(endpoint: string) {
  if (isRedirectingToLogin) return;
  if (isAuthEndpointExempt(endpoint)) {
    return;
  }

  if (
    typeof window !== "undefined" &&
    window.location.pathname.includes("/login")
  ) {
    return;
  }

  isRedirectingToLogin = true;
  clearAuthSession();

  const locale = getActiveLocale();
  // Hard redirect is intentional: full reload clears in-memory React Query cache on session expiry.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/${locale}/login?error=session_expired`;
}

function appendGuestToken(endpoint: string, guestToken: string): string {
  const [pathname, search] = endpoint.split("?");
  const params = new URLSearchParams(search || "");
  if (!params.has("guest_token")) {
    params.set("guest_token", guestToken);
  }
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export interface RefreshTokenOptions {
  /** Relative refresh endpoint path (default: "auth/token/refresh"). */
  endpoint?: string;
  /** Optional JSON body (e.g., { device_token, type: "web" }). */
  body?: Record<string, unknown>;
}

/**
 * Single-flight token refresh: concurrent callers share one in-flight refresh request.
 * On success, updates session cookies and dispatches APP_AUTH_EVENT; on failure, returns null.
 */
export async function refreshAccessToken(
  options?: RefreshTokenOptions
): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const token = getToken();
      if (!token) return null;

      const cleanEndpoint = (options?.endpoint ?? "auth/token/refresh").replace(
        /^\/+/,
        ""
      );

      const response = await fetch(`${getBaseUrl()}/${cleanEndpoint}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Language": getActiveLocale(),
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
      });

      if (!response.ok) return null;

      const payload = (await response.json().catch(() => null)) as {
        data?: { token?: string };
        token?: string;
      } | null;

      const newToken = payload?.data?.token ?? payload?.token;
      if (!newToken) return null;

      setAuthSession(newToken, getUserData() ?? undefined);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(APP_AUTH_EVENT));
      }
      return newToken;
    } catch {
      return null;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export interface ApiClientOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRedirect?: boolean;
  useGuestToken?: boolean;
}

export interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

/**
 * Browser-side native fetch client calling NEXT_PUBLIC_API_BASE_URL directly.
 */
export async function apiClient<T>(
  endpoint: string,
  options?: ApiClientOptions
): Promise<T> {
  const {
    body,
    skipAuthRedirect,
    useGuestToken,
    headers: customHeaders,
    ...rest
  } = options ?? {};

  // 1. Set default JSON & active <html lang> headers
  const headers = new Headers(customHeaders);

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;
  const isUrlSearchParams = body instanceof URLSearchParams;

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (!headers.has("Accept-Language")) {
    headers.set("Accept-Language", getActiveLocale());
  }

  // 2. Choose Content-Type based on body (omit for FormData so boundary is auto-set)
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set(
      "Content-Type",
      isUrlSearchParams
        ? "application/x-www-form-urlencoded"
        : "application/json"
    );
  } else if (
    isFormData ||
    headers.get("Content-Type")?.includes("multipart/form-data")
  ) {
    headers.delete("Content-Type");
  }

  // 3. Attach Bearer token if logged in, or guest-token only when explicitly opted in
  const cleanEndpoint = endpoint.replace(/^\/+/, "");
  let finalEndpoint = cleanEndpoint;

  const token = getToken();
  if (token) {
    if (!headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  } else if (useGuestToken) {
    const guestToken = getOrCreateGuestToken();
    headers.set("guest-token", guestToken);
    finalEndpoint = appendGuestToken(cleanEndpoint, guestToken);
  }

  // 4. Build full backend URL and send request
  const url = `${getBaseUrl()}/${finalEndpoint}`;

  const response = await fetch(url, {
    ...rest,
    headers,
    body: isFormData
      ? body
      : isUrlSearchParams
        ? body.toString()
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
  });

  // 5. Handle 401 session expiry + throw structured error on non-2xx responses
  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      handleUnauthorized(cleanEndpoint);
    }

    const errorData = await response.json().catch(() => ({}));
    const err: ApiError = new Error(
      errorData.message || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    err.data = errorData;
    throw err;
  }

  // 6. Return {} safely on 204 or empty response body
  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  if (!text) {
    return {} as T;
  }

  return JSON.parse(text) as T;
}
