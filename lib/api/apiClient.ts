"use client";

import {
  clearAuthSession,
  getOrCreateGuestToken,
  getToken,
} from "./cookies";

let isRedirectingToLogin = false;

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
  if (endpoint.includes("auth/login") || endpoint.includes("auth/logout")) {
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

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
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
