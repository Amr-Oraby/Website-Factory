"use client";

import { useSyncExternalStore } from "react";

export type ToastStatus = "success" | "create" | "delete" | "error" | "info";

export interface ToastOptions {
  duration?: number;
  id?: string;
}

export interface ToastItem {
  id: string;
  status: ToastStatus;
  message: string;
  duration: number;
  open: boolean;
}

const TOAST_LIMIT = 4;
const DEFAULT_DURATION = 4500;
const TOAST_REMOVE_DELAY = 300;

let toastCounter = 0;
let memoryToasts: ToastItem[] = [];
const listeners = new Set<() => void>();
const removalTimers = new Map<string, ReturnType<typeof setTimeout>>();

const EMPTY_TOASTS: ToastItem[] = [];

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return memoryToasts;
}

function getServerSnapshot() {
  return EMPTY_TOASTS;
}

function scheduleRemoval(id: string) {
  if (removalTimers.has(id)) {
    return;
  }

  const timer = setTimeout(() => {
    removalTimers.delete(id);
    memoryToasts = memoryToasts.filter((item) => item.id !== id);
    emitChange();
  }, TOAST_REMOVE_DELAY);

  removalTimers.set(id, timer);
}

function dismissToast(id?: string) {
  let changed = false;

  memoryToasts = memoryToasts.map((item) => {
    if (id === undefined || item.id === id) {
      if (item.open) {
        changed = true;
      }
      scheduleRemoval(item.id);
      return { ...item, open: false };
    }
    return item;
  });

  if (changed) {
    emitChange();
  }
}

function pushToast(
  status: ToastStatus,
  message?: string | null,
  options?: ToastOptions
): string {
  toastCounter = (toastCounter + 1) % Number.MAX_SAFE_INTEGER;
  const id = options?.id ?? `toast-${toastCounter}`;
  const normalizedMessage = typeof message === "string" ? message.trim() : "";
  const duration = options?.duration ?? DEFAULT_DURATION;

  const existingTimer = removalTimers.get(id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    removalTimers.delete(id);
  }

  const nextToast: ToastItem = {
    id,
    status,
    message: normalizedMessage,
    duration,
    open: true,
  };

  memoryToasts = [
    nextToast,
    ...memoryToasts.filter((item) => item.id !== id),
  ].slice(0, TOAST_LIMIT);

  emitChange();
  return id;
}

export const toast = {
  success: (message?: string | null, options?: ToastOptions) =>
    pushToast("success", message, options),
  create: (message?: string | null, options?: ToastOptions) =>
    pushToast("create", message, options),
  delete: (message?: string | null, options?: ToastOptions) =>
    pushToast("delete", message, options),
  error: (message?: string | null, options?: ToastOptions) =>
    pushToast("error", message, options),
  info: (message?: string | null, options?: ToastOptions) =>
    pushToast("info", message, options),
  dismiss: dismissToast,
};

export function useToastState() {
  const toasts = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  return {
    toasts,
    dismiss: dismissToast,
  };
}
