"use client";

import type { ComponentType } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastIconBadge,
  ToastProvider,
  ToastViewport,
} from "@/components/ui/toast";
import { useToastState, type ToastStatus } from "@/lib/toast";

const STATUS_ICONS: Record<ToastStatus, ComponentType<{ className?: string }>> =
  {
    success: CheckCircle2,
    create: PlusCircle,
    delete: Trash2,
    error: AlertCircle,
    info: Info,
  };

export function Toaster() {
  const locale = useLocale();
  const t = useTranslations("notifications");
  const { toasts, dismiss } = useToastState();

  const isRtl = locale === "ar";
  const dir: "rtl" | "ltr" = isRtl ? "rtl" : "ltr";

  return (
    <ToastProvider swipeDirection={isRtl ? "right" : "left"}>
      {toasts.map((item) => {
        const Icon = STATUS_ICONS[item.status];
        const displayMessage =
          item.message || t(`fallbacks.${item.status}`);

        return (
          <Toast
            key={item.id}
            dir={dir}
            open={item.open}
            duration={item.duration}
            onOpenChange={(open) => {
              if (!open) {
                dismiss(item.id);
              }
            }}
          >
            <ToastIconBadge status={item.status}>
              <Icon className="size-5" />
            </ToastIconBadge>
            <ToastDescription>{displayMessage}</ToastDescription>
            <ToastClose aria-label={t("close")} />
          </Toast>
        );
      })}
      <ToastViewport dir={dir} />
    </ToastProvider>
  );
}
