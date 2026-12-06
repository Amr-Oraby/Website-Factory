"use client";

import Cookies from "js-cookie";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const USER_DATA_COOKIE = "user_data";
export const GUEST_TOKEN_COOKIE = "guest_token";

const DEFAULT_SESSION_DAYS = 60;
const GUEST_TOKEN_DAYS = 365;

// Only mark cookies `Secure` on HTTPS so local http://localhost still works
function isSecureContext(): boolean {
  return (
    typeof window !== "undefined" && window.location.protocol === "https:"
  );
}

/**
 * Decodes JWT `exp` claim (Unix timestamp in seconds), or returns null if opaque/invalid.
 */
export function getTokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    const claims = JSON.parse(atob(padded)) as { exp?: number };
    return typeof claims.exp === "number" ? claims.exp : null;
  } catch {
    return null;
  }
}

// Read the access_token cookie (undefined if logged out)
export function getToken(): string | undefined {
  return Cookies.get(ACCESS_TOKEN_COOKIE);
}

// Read and parse safe user_data JSON cookie (null if missing/invalid)
export function getUserData<T = Record<string, unknown>>(): T | null {
  const raw = Cookies.get(USER_DATA_COOKIE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Stores access_token and safe user_data in browser cookies and clears any guest_token.
 */
export function setAuthSession(token: string, userData?: unknown): void {
  const expSeconds = getTokenExpiry(token);
  const expires = expSeconds ? new Date(expSeconds * 1000) : DEFAULT_SESSION_DAYS;
  const options: Cookies.CookieAttributes = {
    path: "/",
    sameSite: "lax",
    secure: isSecureContext(),
    expires,
  };

  Cookies.set(ACCESS_TOKEN_COOKIE, token, options);

  if (userData !== undefined) {
    Cookies.set(USER_DATA_COOKIE, JSON.stringify(userData), options);
  }

  clearGuestToken();
}

// Delete access_token and user_data cookies on logout or 401
export function clearAuthSession(): void {
  Cookies.remove(ACCESS_TOKEN_COOKIE, { path: "/" });
  Cookies.remove(USER_DATA_COOKIE, { path: "/" });
}

// Return existing guest_token cookie or create a new 1-year random token
export function getOrCreateGuestToken(): string {
  const existing = Cookies.get(GUEST_TOKEN_COOKIE);
  if (existing && existing.trim().length > 0) {
    return existing.trim();
  }

  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  const newToken = `gt_${Date.now().toString(36)}_${randomPart}`;

  Cookies.set(GUEST_TOKEN_COOKIE, newToken, {
    path: "/",
    sameSite: "lax",
    secure: isSecureContext(),
    expires: GUEST_TOKEN_DAYS,
  });

  return newToken;
}

// Delete guest_token cookie (e.g., after login)
export function clearGuestToken(): void {
  Cookies.remove(GUEST_TOKEN_COOKIE, { path: "/" });
}
