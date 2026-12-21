"use client";

import { io, type Socket } from "socket.io-client";
import {
  APP_AUTH_EVENT,
  apiClient,
  refreshAccessToken,
  type ApiError,
} from "@/lib/api/apiClient";
import { clearAuthSession, getToken } from "@/lib/api/cookies";
import type { ApiEnvelope } from "@/lib/api/envelope";

export type SocketConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline"
  | "disabled";

export interface RealtimeConnectionData {
  enabled: boolean;
  url: string | null;
  path: string | null;
  user_channel?: string | null;
}

export interface RealtimeEventEnvelope<T = unknown> {
  channel: string;
  event: string;
  data: T;
  id?: string;
  sent_at?: string;
}

export interface SubscribeAckResponse {
  ok: boolean;
  channel?: string;
  code?: string;
  message?: string;
}

// Customize per project:
const BOOTSTRAP_ENDPOINT = "api/v1/general/realtime/connection";
const KNOWN_EVENTS: string[] = ["notification.created"];
const MAX_BACKOFF_MS = 30_000;

type StatusListener = (status: SocketConnectionStatus) => void;
type EventHandler<T = unknown> = (envelope: RealtimeEventEnvelope<T>) => void;

interface ChannelEntry {
  refCount: number;
  onSubscribedCallbacks: Set<() => void>;
}

async function fetchRealtimeConnection(): Promise<RealtimeConnectionData> {
  const response = await apiClient<ApiEnvelope<RealtimeConnectionData>>(
    BOOTSTRAP_ENDPOINT,
    {
      headers: { "user-type": "client" },
      skipAuthRedirect: true,
    }
  );
  return response.data;
}

class RealtimeSocketManager {
  private socket: Socket | null = null;
  private status: SocketConnectionStatus = "idle";
  private initPromise: Promise<void> | null = null;
  private authTokenUsed: string | null = null;
  private backoffMs = 1000;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private authListenerBound = false;

  private statusListeners = new Set<StatusListener>();
  private channels = new Map<string, ChannelEntry>();
  private eventListeners = new Map<string, Set<EventHandler>>();

  getStatus(): SocketConnectionStatus {
    return this.status;
  }

  onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(next: SocketConnectionStatus) {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private bindAuthListener() {
    if (this.authListenerBound || typeof window === "undefined") return;
    this.authListenerBound = true;
    window.addEventListener(APP_AUTH_EVENT, () => {
      const currentToken = getToken() ?? null;
      if (currentToken !== this.authTokenUsed) {
        this.reconnectWithCurrentIdentity();
      }
    });
  }

  private clearRetryTimer() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private scheduleReconnect() {
    this.clearRetryTimer();
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
    this.setStatus("reconnecting");
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.socket) {
        const token = getToken() ?? null;
        this.authTokenUsed = token;
        this.socket.auth = token ? { token } : {};
        this.socket.connect();
      } else {
        void this.ensureConnected();
      }
    }, delay);
  }

  private reconnectWithCurrentIdentity() {
    this.clearRetryTimer();
    this.backoffMs = 1000;
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.initPromise = null;
    if (this.channels.size > 0 || getToken()) {
      this.setStatus("reconnecting");
      void this.ensureConnected();
    } else {
      this.setStatus("idle");
    }
  }

  async ensureConnected(): Promise<void> {
    if (typeof window === "undefined") return;
    this.bindAuthListener();

    if (this.status === "disabled") return;
    if (this.socket?.connected) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.setStatus(this.socket ? "reconnecting" : "connecting");
        const connection = await fetchRealtimeConnection();

        if (!connection.enabled || !connection.url) {
          this.setStatus("disabled");
          return;
        }

        const token = getToken() ?? null;
        this.authTokenUsed = token;

        if (this.socket) {
          this.socket.removeAllListeners();
          this.socket.disconnect();
        }

        const socket = io(connection.url, {
          path: connection.path || "/socket.io",
          transports: ["websocket"],
          auth: token ? { token } : {},
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: MAX_BACKOFF_MS,
        });

        this.socket = socket;
        this.attachSocketListeners(socket);
      } catch {
        this.setStatus("offline");
        this.scheduleReconnect();
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  private attachSocketListeners(socket: Socket) {
    socket.on("connect", () => {
      this.clearRetryTimer();
      this.backoffMs = 1000;
      this.setStatus("connected");
      for (const [channel, entry] of this.channels.entries()) {
        this.emitSubscribe(socket, channel, entry.onSubscribedCallbacks);
      }
    });

    socket.on("disconnect", (reason) => {
      this.setStatus("reconnecting");
      if (reason === "io server disconnect") {
        this.scheduleReconnect();
      }
    });

    socket.on("connect_error", (err) => {
      const code = (err as { data?: { code?: string } })?.data?.code;
      void this.handleConnectError(code);
    });

    for (const eventName of KNOWN_EVENTS) {
      socket.on(eventName, (envelope: RealtimeEventEnvelope) => {
        const handlers = this.eventListeners.get(eventName);
        if (!handlers) return;
        for (const handler of handlers) {
          handler(envelope);
        }
      });
    }
  }

  private async handleConnectError(code?: string) {
    if (!code) {
      this.setStatus("offline");
      return;
    }

    if (code === "AUTH_EXPIRED") {
      const newToken = await refreshAccessToken();
      if (newToken && this.socket) {
        this.authTokenUsed = newToken;
        this.socket.auth = { token: newToken };
        this.socket.connect();
        return;
      }
      this.setStatus("offline");
      return;
    }

    if (code === "AUTH_REVOKED") {
      try {
        await fetchRealtimeConnection();
        this.scheduleReconnect();
      } catch (err) {
        const status = (err as ApiError)?.status;
        if (status === 401 || status === 403) {
          clearAuthSession();
          window.dispatchEvent(new Event(APP_AUTH_EVENT));
          this.setStatus("offline");
        } else {
          this.scheduleReconnect();
        }
      }
      return;
    }

    if (code === "AUTH_INVALID" || code === "AUTH_FAILED") {
      clearAuthSession();
      window.dispatchEvent(new Event(APP_AUTH_EVENT));
      this.setStatus("offline");
    }
  }

  private emitSubscribe(
    socket: Socket,
    channel: string,
    callbacks: Iterable<() => void>
  ) {
    socket.emit("subscribe", { channel }, (res?: SubscribeAckResponse) => {
      if (res?.ok) {
        for (const cb of callbacks) cb();
      } else if (res) {
        console.warn(`[Realtime] subscribe rejected for ${channel}:`, res);
      }
    });
  }

  subscribeChannel(channel: string, onSubscribed?: () => void): () => void {
    let entry = this.channels.get(channel);
    const isNew = !entry;
    if (!entry) {
      entry = { refCount: 0, onSubscribedCallbacks: new Set() };
      this.channels.set(channel, entry);
    }

    entry.refCount += 1;
    if (onSubscribed) entry.onSubscribedCallbacks.add(onSubscribed);

    if (this.socket?.connected) {
      if (isNew) {
        this.emitSubscribe(this.socket, channel, entry.onSubscribedCallbacks);
      } else if (onSubscribed) {
        onSubscribed();
      }
    } else {
      void this.ensureConnected();
    }

    return () => {
      const current = this.channels.get(channel);
      if (!current) return;
      current.refCount -= 1;
      if (onSubscribed) current.onSubscribedCallbacks.delete(onSubscribed);
      if (current.refCount <= 0) {
        this.channels.delete(channel);
        if (this.socket?.connected) {
          this.socket.emit("unsubscribe", { channel });
        }
      }
    };
  }

  onEvent<T = unknown>(
    eventName: string,
    handler: EventHandler<T>
  ): () => void {
    let set = this.eventListeners.get(eventName);
    if (!set) {
      set = new Set();
      this.eventListeners.set(eventName, set);
    }
    const wrapped = handler as EventHandler;
    set.add(wrapped);
    return () => {
      set?.delete(wrapped);
    };
  }
}

export const realtimeSocketManager = new RealtimeSocketManager();
