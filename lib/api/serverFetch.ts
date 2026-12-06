import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";

function getBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL environment variable is not configured."
    );
  }
  return baseUrl.replace(/\/+$/, "");
}

export interface ServerFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  requireAuth?: boolean;
  locale?: string;
}

export interface ServerFetchError extends Error {
  status?: number;
  data?: unknown;
}

/**
 * Server Component native fetch helper calling NEXT_PUBLIC_API_BASE_URL directly.
 * Reads access_token from cookies() and active locale from next-intl/server.
 */
export async function serverFetch<T>(
  endpoint: string,
  options?: ServerFetchOptions
): Promise<T> {
  const {
    body,
    requireAuth = false,
    locale: customLocale,
    headers: customHeaders,
    ...rest
  } = options ?? {};

  // 1. Resolve locale automatically from next-intl unless manually overridden
  let locale = customLocale;
  if (!locale) {
    try {
      locale = await getLocale();
    } catch {
      locale = "en";
    }
  }

  // 2. Set default JSON & language headers
  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (!headers.has("Accept-Language")) {
    headers.set("Accept-Language", locale);
  }

  // 3. Choose Content-Type based on body (omit for FormData so boundary is auto-set)
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const isUrlSearchParams = body instanceof URLSearchParams;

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

  // 4. Read access_token cookie and attach Bearer auth if present
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;

  if (requireAuth && !token) {
    const err: ServerFetchError = new Error("Unauthorized");
    err.status = 401;
    throw err;
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  // 5. Build full backend URL and send request (fresh by default)
  const cleanEndpoint = endpoint.replace(/^\/+/, "");
  const url = `${getBaseUrl()}/${cleanEndpoint}`;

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
    cache: rest.cache ?? "no-store",
  });

  // 6. Throw structured error on non-2xx responses
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const err: ServerFetchError = new Error(
      errorData.message || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    err.data = errorData;
    throw err;
  }

  // 7. Return {} safely on 204 or empty response body
  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  if (!text) {
    return {} as T;
  }

  return JSON.parse(text) as T;
}
