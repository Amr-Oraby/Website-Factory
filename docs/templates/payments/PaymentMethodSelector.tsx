"use client";

import Image from "next/image";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PaymentBrand {
  key: string;
  name: string;
  image?: string;
}

export interface PaymentMethodWithBrands {
  code: string;
  name: string;
  description?: string;
  image?: string;
  min_amount: number | null;
  max_amount: number | null;
  brands: PaymentBrand[];
}

export interface SelectedPaymentMethod {
  methodCode: string;
  brandKey: string | null;
  /** True when the chosen gateway has nested brands and requires brandKey selection. */
  requiresBrand: boolean;
}

export function isAmountWithinMethodLimits(
  method: Pick<PaymentMethodWithBrands, "min_amount" | "max_amount">,
  amount?: number
): boolean {
  if (amount === undefined || !Number.isFinite(amount)) return true;
  if (method.min_amount !== null && amount < method.min_amount) return false;
  if (method.max_amount !== null && amount > method.max_amount) return false;
  return true;
}

interface PaymentMethodSelectorProps {
  methods: PaymentMethodWithBrands[];
  isLoading?: boolean;
  isError?: boolean;
  isFetching?: boolean;
  onRetry?: () => void;
  value: SelectedPaymentMethod | null;
  onChange: (selection: SelectedPaymentMethod) => void;
  amount?: number;
  excludeWallet?: boolean;
  disabled?: boolean;
  labels: {
    title: string;
    error: string;
    retry: string;
    empty: string;
    outOfRange: string;
    selectBrand: string;
  };
  className?: string;
}

export function PaymentMethodSelector({
  methods: rawMethods,
  isLoading,
  isError,
  isFetching,
  onRetry,
  value,
  onChange,
  amount,
  excludeWallet = true,
  disabled = false,
  labels,
  className,
}: PaymentMethodSelectorProps) {
  const methods = excludeWallet
    ? rawMethods.filter((m) => m.code.toLowerCase() !== "wallet")
    : rawMethods;

  if (isLoading) {
    return (
      <div className={cn("flex flex-col gap-3", className)} aria-busy="true">
        <p className="text-sm font-semibold text-foreground">{labels.title}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-[12px] border border-border/50 bg-muted"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className={cn(
          "flex flex-col items-start gap-3 rounded-[12px] border border-destructive/30 bg-destructive/10 p-4",
          className
        )}
      >
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{labels.error}</span>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={onRetry}
          >
            <RefreshCw
              className={cn("me-1.5 size-3.5", isFetching && "animate-spin")}
              strokeWidth={1.75}
            />
            {labels.retry}
          </Button>
        )}
      </div>
    );
  }

  if (methods.length === 0) {
    return (
      <div
        className={cn(
          "rounded-[12px] border border-border/50 bg-muted/50 p-4 text-sm text-muted-foreground",
          className
        )}
      >
        {labels.empty}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <p className="text-sm font-semibold text-foreground">{labels.title}</p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
        {methods.map((method) => {
          const isWithinLimits = isAmountWithinMethodLimits(method, amount);
          const isMethodDisabled = disabled || !isWithinLimits;
          const isSelected = value?.methodCode === method.code;
          const requiresBrand = method.brands.length > 0;

          return (
            <div
              key={method.code}
              className={cn(
                "flex flex-col gap-3 rounded-[12px] border p-3.5 transition-colors",
                isSelected
                  ? "border-primary bg-primary/5"
                  : "border-border/60 bg-card hover:border-primary/40",
                isMethodDisabled && "opacity-60"
              )}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isMethodDisabled}
                onClick={() => {
                  if (value?.methodCode !== method.code) {
                    onChange({
                      methodCode: method.code,
                      brandKey: null,
                      requiresBrand,
                    });
                  }
                }}
                className="flex w-full items-start justify-between gap-3 text-start disabled:cursor-not-allowed"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {method.image && (
                    <Image
                      src={method.image}
                      alt={method.name}
                      width={40}
                      height={28}
                      unoptimized
                      className="h-7 w-10 shrink-0 rounded object-contain"
                    />
                  )}
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {method.name}
                    </span>
                    {method.description && (
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {method.description}
                      </span>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <CheckCircle2
                    className="size-4 shrink-0 text-primary"
                    strokeWidth={2}
                  />
                )}
              </button>

              {!isWithinLimits && (
                <p className="text-xs text-destructive">{labels.outOfRange}</p>
              )}

              {isSelected && method.brands.length > 0 && (
                <div className="flex flex-col gap-2 border-t border-border/40 pt-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    {labels.selectBrand}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {method.brands.map((brand) => {
                      const isBrandSelected = value?.brandKey === brand.key;
                      return (
                        <button
                          key={brand.key}
                          type="button"
                          disabled={disabled}
                          aria-pressed={isBrandSelected}
                          onClick={() =>
                            onChange({
                              methodCode: method.code,
                              brandKey: brand.key,
                              requiresBrand,
                            })
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed",
                            isBrandSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border/60 bg-background text-foreground hover:border-primary/50"
                          )}
                        >
                          {brand.image && (
                            <Image
                              src={brand.image}
                              alt={brand.name}
                              width={24}
                              height={16}
                              unoptimized
                              className="h-4 w-6 shrink-0 object-contain"
                            />
                          )}
                          <span>{brand.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
