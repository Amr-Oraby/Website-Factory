import { AlertCircle, Inbox, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function DataStateSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 overflow-hidden rounded-[12px] border border-border/50 bg-card pb-6"
        >
          <div className="h-[191px] w-full animate-pulse bg-secondary" />
          <div className="flex flex-col gap-3 px-6">
            <div className="h-5 w-2/3 animate-pulse rounded-[8px] bg-secondary" />
            <div className="h-4 w-1/2 animate-pulse rounded-[8px] bg-secondary" />
            <div className="h-[44px] w-full animate-pulse rounded-[12px] bg-secondary" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface DataErrorProps {
  message: string;
  retryLabel: string;
  retryHref?: string;
  onRetry?: () => void;
}

export function DataError({
  message,
  retryLabel,
  retryHref,
  onRetry,
}: DataErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-[12px] border border-border bg-card px-6 py-12 text-center"
    >
      <AlertCircle className="size-10 text-destructive" aria-hidden="true" />
      <p className="max-w-md text-sm leading-[1.5] text-foreground">
        {message}
      </p>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : retryHref ? (
        <Button asChild variant="outline">
          <a href={retryHref}>{retryLabel}</a>
        </Button>
      ) : null}
    </div>
  );
}

interface DataEmptyAction {
  label: string;
  href: string;
}

interface DataEmptyProps {
  message: string;
  className?: string;
  action?: DataEmptyAction;
}

export function DataEmpty({ message, className, action }: DataEmptyProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-[12px] border border-border bg-card px-6 py-12 text-center",
        className
      )}
    >
      <Inbox className="size-10 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm leading-[1.5] text-muted-foreground">{message}</p>
      {action ? (
        <Button asChild variant="outline">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}

interface EmptyFilterResultsProps {
  title: string;
  description: string;
  action?: DataEmptyAction;
  className?: string;
}

export function EmptyFilterResults({
  title,
  description,
  action,
  className,
}: EmptyFilterResultsProps) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-3 px-4 py-10 text-center sm:gap-4 sm:py-14",
        className
      )}
    >
      <SearchX
        className="size-12 text-muted-foreground/70"
        aria-hidden="true"
      />
      <h3 className="text-base font-bold text-foreground sm:text-xl">
        {title}
      </h3>
      <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
        {description}
      </p>
      {action ? (
        <Button asChild variant="outline" className="mt-1">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
