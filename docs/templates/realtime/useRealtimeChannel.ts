"use client";

import { useEffect, useRef, useState } from "react";
import {
  realtimeSocketManager,
  type RealtimeEventEnvelope,
  type SocketConnectionStatus,
} from "./socketManager";

interface UseRealtimeChannelOptions {
  channel: string | null;
  enabled?: boolean;
  onSubscribed?: () => void;
  events?: Record<string, (envelope: RealtimeEventEnvelope<unknown>) => void>;
}

export function useRealtimeChannel({
  channel,
  enabled = true,
  onSubscribed,
  events,
}: UseRealtimeChannelOptions) {
  const [status, setStatus] = useState<SocketConnectionStatus>(() =>
    realtimeSocketManager.getStatus()
  );

  const onSubscribedRef = useRef(onSubscribed);
  const eventsRef = useRef(events);

  useEffect(() => {
    onSubscribedRef.current = onSubscribed;
  }, [onSubscribed]);

  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  useEffect(() => {
    return realtimeSocketManager.onStatusChange(setStatus);
  }, []);

  const eventKeyList = Object.keys(events ?? {}).join(",");

  useEffect(() => {
    if (!enabled || !channel) return;

    const unsubscribes: Array<() => void> = [];
    const names = eventKeyList ? eventKeyList.split(",") : [];

    for (const eventName of names) {
      unsubscribes.push(
        realtimeSocketManager.onEvent(eventName, (envelope) => {
          eventsRef.current?.[eventName]?.(envelope);
        })
      );
    }

    unsubscribes.push(
      realtimeSocketManager.subscribeChannel(channel, () => {
        onSubscribedRef.current?.();
      })
    );

    return () => {
      for (const unsub of unsubscribes) {
        unsub();
      }
    };
  }, [channel, enabled, eventKeyList]);

  return {
    status,
    isConnected: status === "connected",
    isDisconnected: status === "reconnecting" || status === "offline",
    isDisabled: status === "disabled",
  };
}
