"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { Toast as ToastPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const toastIconBadgeVariants = cva(
  "flex size-9 shrink-0 items-center justify-center rounded-xl border",
  {
    variants: {
      status: {
        success: "border-emerald-200 bg-emerald-50 text-emerald-600",
        create: "border-primary/20 bg-primary/5 text-primary",
        delete: "border-destructive/20 bg-destructive/5 text-destructive",
        error: "border-destructive/20 bg-destructive/5 text-destructive",
        info: "border-amber-200 bg-amber-50 text-amber-600",
      },
    },
    defaultVariants: {
      status: "success",
    },
  }
);

function ToastProvider({
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Provider>) {
  return <ToastPrimitive.Provider {...props} />;
}

interface ToastViewportProps
  extends React.ComponentProps<typeof ToastPrimitive.Viewport> {
  dir?: "rtl" | "ltr";
}

function ToastViewport({
  className,
  dir = "ltr",
  ...props
}: ToastViewportProps) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      dir={dir}
      className={cn(
        "fixed top-4 z-[100] flex max-h-screen w-[calc(100vw-2rem)] max-w-[390px] flex-col gap-2.5 outline-none",
        dir === "rtl" ? "right-4" : "left-4",
        className
      )}
      {...props}
    />
  );
}

interface ToastProps extends React.ComponentProps<typeof ToastPrimitive.Root> {
  dir?: "rtl" | "ltr";
}

function Toast({ className, dir = "ltr", ...props }: ToastProps) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      dir={dir}
      className={cn(
        "group pointer-events-auto relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border bg-background px-4 py-3.5 text-foreground shadow-lg transition-all",
        "data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        dir === "rtl"
          ? "data-[state=open]:slide-in-from-right-full data-[state=closed]:slide-out-to-right-full"
          : "data-[state=open]:slide-in-from-left-full data-[state=closed]:slide-out-to-left-full",
        className
      )}
      {...props}
    />
  );
}

interface ToastIconBadgeProps
  extends React.ComponentProps<"div">,
    VariantProps<typeof toastIconBadgeVariants> {}

function ToastIconBadge({
  className,
  status,
  ...props
}: ToastIconBadgeProps) {
  return (
    <div
      data-slot="toast-icon-badge"
      aria-hidden="true"
      className={cn(toastIconBadgeVariants({ status }), className)}
      {...props}
    />
  );
}

function ToastDescription({
  className,
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Description>) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn(
        "min-w-0 flex-1 break-words text-sm font-medium leading-5 text-foreground",
        className
      )}
      {...props}
    />
  );
}

function ToastClose({
  className,
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Close>) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      toast-close=""
      className={cn(
        "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      <X className="size-4" />
    </ToastPrimitive.Close>
  );
}

export {
  ToastProvider,
  ToastViewport,
  Toast,
  ToastIconBadge,
  ToastDescription,
  ToastClose,
  toastIconBadgeVariants,
};
