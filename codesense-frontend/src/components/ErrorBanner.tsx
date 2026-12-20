import { AlertCircle, RotateCw, X } from "lucide-react";
import { cn } from "../lib/cn";

interface ErrorBannerProps {
  title?: string;
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

/** Dismissible inline error banner with an optional retry action. */
export function ErrorBanner({
  title = "Something went wrong",
  message,
  onDismiss,
  onRetry,
  retrying = false,
  className,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm shadow-lg shadow-rose-100/60 backdrop-blur dark:border-rose-500/30 dark:bg-rose-950/50 dark:shadow-black/20",
        className,
      )}
    >
      <AlertCircle
        className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400"
        aria-hidden="true"
      />

      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-rose-900 dark:text-rose-50">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed break-words text-rose-700 dark:text-rose-200/80">
          {message}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 disabled:cursor-not-allowed disabled:opacity-60 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-50 dark:hover:bg-rose-500/20"
          >
            <RotateCw className={cn("h-3 w-3", retrying && "animate-spin")} aria-hidden="true" />
            {retrying ? "Retrying…" : "Retry"}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            title="Dismiss"
            className="rounded-lg p-1.5 text-rose-400 transition hover:bg-rose-100 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 dark:text-rose-300/70 dark:hover:bg-rose-500/15 dark:hover:text-rose-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
