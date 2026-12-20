import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "../lib/cn";
import type { RepositoryStatus } from "../types/api";

interface StatusBadgeProps {
  status: RepositoryStatus;
  className?: string;
}

const STATUS_STYLES: Record<RepositoryStatus, { label: string; className: string; description: string }> = {
  READY: {
    label: "READY",
    className:
      "border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
    description: "Indexed and ready to chat with",
  },
  INDEXING: {
    label: "INDEXING",
    className:
      "border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
    description: "Indexing in progress",
  },
  FAILED: {
    label: "FAILED",
    className:
      "border-rose-500/30 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
    description: "Indexing failed",
  },
};

const STATUS_ICONS: Record<RepositoryStatus, typeof CheckCircle2> = {
  READY: CheckCircle2,
  INDEXING: Loader2,
  FAILED: AlertCircle,
};

/** Small colored status pill (READY / INDEXING / FAILED) with an icon. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.FAILED;
  const Icon = STATUS_ICONS[status] ?? AlertCircle;

  return (
    <span
      title={style.description}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
        style.className,
        className,
      )}
    >
      <Icon className={cn("h-2.5 w-2.5", status === "INDEXING" && "animate-spin")} aria-hidden="true" />
      {style.label}
    </span>
  );
}
