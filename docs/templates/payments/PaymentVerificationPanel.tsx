"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type GatewayPaymentStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "refunded"
  | "cancelled";

export interface PaymentTransactionSnapshot {
  merchant_transaction_id: string;
  status: GatewayPaymentStatus;
  status_message?: string | null;
}

export function isPendingPaymentStatus(status: GatewayPaymentStatus): boolean {
  return status === "pending" || status === "processing";
}

export function isTerminalPaymentStatus(status: GatewayPaymentStatus): boolean {
  return (
    status === "completed" ||
    status === "failed" ||
    status === "refunded" ||
    status === "cancelled"
  );
}

/** Flow-scoped sessionStorage helpers so parallel tabs never collide. */
export function pendingTxStorage(flowKey: string) {
  const key = `app:pending_payment_txn:${flowKey}`;
  return {
    save(transactionId: string) {
      if (typeof window === "undefined") return;
      try {
        window.sessionStorage.setItem(key, transactionId);
      } catch {
        // Ignore storage errors
      }
    },
    read(): string | null {
      if (typeof window === "undefined") return null;
      try {
        return window.sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    clear() {
      if (typeof window === "undefined") return;
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    },
  };
}

interface PaymentVerificationPanelProps {
  transactionId: string;
  flowKey: string;
  verifyPayment: (transactionId: string) => Promise<PaymentTransactionSnapshot>;
  fetchPaymentStatus: (
    transactionId: string
  ) => Promise<PaymentTransactionSnapshot>;
  onSettled?: (tx: PaymentTransactionSnapshot) => void;
  onRetry?: () => void;
  labels: {
    verifyingTitle: string;
    errorTitle: string;
    pendingTitle: string;
    completedTitle: string;
    refundedTitle: string;
    failedTitle: string;
    cancelledTitle: string;
    refreshStatus: string;
    tryAgain: string;
  };
  pollIntervalMs?: number;
  maxPollAttempts?: number;
  className?: string;
}

export function PaymentVerificationPanel({
  transactionId,
  flowKey,
  verifyPayment,
  fetchPaymentStatus,
  onSettled,
  onRetry,
  labels,
  pollIntervalMs = 3000,
  maxPollAttempts = 20,
  className,
}: PaymentVerificationPanelProps) {
  const [tx, setTx] = useState<PaymentTransactionSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [errored, setErrored] = useState(false);
  const [pollCount, setPollCount] = useState(0);
  const settledRef = useRef(false);

  const storage = pendingTxStorage(flowKey);

  const handleSnapshot = (snapshot: PaymentTransactionSnapshot) => {
    setTx(snapshot);
    setErrored(false);
    if (isTerminalPaymentStatus(snapshot.status)) {
      storage.clear();
      if (
        (snapshot.status === "completed" || snapshot.status === "refunded") &&
        !settledRef.current
      ) {
        settledRef.current = true;
        onSettled?.(snapshot);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void verifyPayment(transactionId)
      .then((snapshot) => {
        if (!cancelled) handleSnapshot(snapshot);
      })
      .catch(() => {
        if (!cancelled) setErrored(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionId]);

  const shouldPoll =
    tx !== null &&
    isPendingPaymentStatus(tx.status) &&
    pollCount < maxPollAttempts;

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = window.setTimeout(() => {
      void fetchPaymentStatus(transactionId)
        .then((snapshot) => {
          setPollCount((c) => c + 1);
          handleSnapshot(snapshot);
        })
        .catch(() => {
          setPollCount((c) => c + 1);
        });
    }, pollIntervalMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldPoll, pollCount, transactionId, pollIntervalMs]);

  const containerClass = cn(
    "flex flex-col items-center justify-center gap-4 rounded-[20px] bg-background px-6 py-10 text-center shadow-xl",
    className
  );

  if (loading && !tx) {
    return (
      <div className={containerClass} aria-live="polite">
        <Loader2 className="size-16 animate-spin text-primary" />
        <h3 className="text-xl font-bold text-foreground">
          {labels.verifyingTitle}
        </h3>
      </div>
    );
  }

  if (errored && !tx) {
    return (
      <div className={containerClass} aria-live="polite">
        <AlertCircle className="size-16 text-destructive" />
        <h3 className="text-xl font-bold text-foreground">
          {labels.errorTitle}
        </h3>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setLoading(true);
            void verifyPayment(transactionId)
              .then(handleSnapshot)
              .catch(() => setErrored(true))
              .finally(() => setLoading(false));
          }}
        >
          <RefreshCw className="me-1.5 size-4" />
          {labels.refreshStatus}
        </Button>
      </div>
    );
  }

  if (!tx) return null;

  if (isPendingPaymentStatus(tx.status)) {
    const exhausted = pollCount >= maxPollAttempts;
    return (
      <div className={containerClass} aria-live="polite">
        <Loader2
          className={cn("size-16 text-amber-500", !exhausted && "animate-spin")}
        />
        <h3 className="text-xl font-bold text-foreground">
          {labels.pendingTitle}
        </h3>
        {exhausted && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPollCount(0);
              void fetchPaymentStatus(transactionId).then(handleSnapshot);
            }}
          >
            <RefreshCw className="me-1.5 size-4" />
            {labels.refreshStatus}
          </Button>
        )}
      </div>
    );
  }

  if (tx.status === "completed") {
    return (
      <div className={containerClass} aria-live="polite">
        <CheckCircle2 className="size-16 text-emerald-600" />
        <h3 className="text-xl font-bold text-foreground">
          {labels.completedTitle}
        </h3>
      </div>
    );
  }

  if (tx.status === "refunded") {
    return (
      <div className={containerClass} aria-live="polite">
        <RotateCcw className="size-16 text-muted-foreground" />
        <h3 className="text-xl font-bold text-foreground">
          {labels.refundedTitle}
        </h3>
      </div>
    );
  }

  return (
    <div className={containerClass} aria-live="polite">
      <XCircle className="size-16 text-destructive" />
      <h3 className="text-xl font-bold text-foreground">
        {tx.status === "cancelled" ? labels.cancelledTitle : labels.failedTitle}
      </h3>
      {onRetry && (
        <Button type="button" onClick={onRetry}>
          {labels.tryAgain}
        </Button>
      )}
    </div>
  );
}
