import { Code2 } from "lucide-react";
import { cn } from "../lib/cn";

interface LogoProps {
  className?: string;
  iconClassName?: string;
}

/** Gradient brand mark used in the sidebar, chat header, and empty states. */
export function Logo({ className, iconClassName }: LogoProps) {
  return (
    <span
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 via-indigo-500 to-emerald-500 text-white shadow-lg shadow-indigo-950/50 ring-1 ring-white/10",
        className,
      )}
      aria-hidden="true"
    >
      <Code2 className={cn("h-5 w-5", iconClassName)} strokeWidth={2.4} />
    </span>
  );
}
