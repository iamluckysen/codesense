import { AlertCircle, CheckCircle2, Download, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toApiError } from "../api/client";
import { cn } from "../lib/cn";
import { validateGitHubRepoUrl } from "../lib/github";
import type { RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";

interface IndexRepoFormProps {
  /** Starts indexing on the backend (synchronous, 10–60+ seconds). */
  onIndex: (githubUrl: string) => Promise<RepositoryInfo>;
}

/** Rotating status copy for the long-running synchronous indexing call. */
const INDEXING_PHASES = [
  "Downloading the repository from GitHub…",
  "Reading source files and splitting them into chunks…",
  "Generating embeddings with local Ollama (this is the slow part)…",
  "Still working — large repositories can take a minute or more…",
];
const SECONDS_PER_PHASE = 6;

function phaseMessageFor(elapsedSeconds: number): string {
  const index = Math.min(Math.floor(elapsedSeconds / SECONDS_PER_PHASE), INDEXING_PHASES.length - 1);
  return INDEXING_PHASES[index];
}

/**
 * "Index Repository" form: validates a public GitHub URL, shows an
 * informative progress panel while the backend indexes, and reports errors
 * inline without leaving the sidebar.
 */
export function IndexRepoForm({ onIndex }: IndexRepoFormProps) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Tick an elapsed-seconds counter while the synchronous request is running.
  useEffect(() => {
    if (!isSubmitting) return;
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isSubmitting]);

  // Auto-dismiss the success note after a few seconds.
  useEffect(() => {
    if (!successMessage) return;
    const timeout = window.setTimeout(() => setSuccessMessage(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validation = validateGitHubRepoUrl(url);
    if (!validation.valid) {
      setError(validation.message);
      setSuccessMessage(null);
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setElapsedSeconds(0);
    setIsSubmitting(true);

    try {
      const repo = await onIndex(validation.value.normalizedUrl);
      setUrl("");
      setSuccessMessage(`${repo.repoName} is indexed and ready to chat with.`);
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const describedBy = [error ? "index-repo-error" : null, "index-repo-hint"].filter(Boolean).join(" ");

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate aria-busy={isSubmitting}>
      <label htmlFor="index-repo-url" className="sr-only">
        Public GitHub repository URL
      </label>

      <div className="relative">
        <GithubIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
        <input
          id="index-repo-url"
          name="githubUrl"
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://github.com/owner/repo"
          value={url}
          disabled={isSubmitting}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setUrl(event.target.value);
            if (error) setError(null);
            if (successMessage) setSuccessMessage(null);
          }}
          className={cn(
            "w-full rounded-xl border bg-white py-2.5 pr-3 pl-9 text-[13px] text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:bg-zinc-900",
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-rose-500/60 dark:focus:border-rose-400"
              : "border-slate-300 hover:border-slate-400 focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:hover:border-zinc-700",
          )}
        />
      </div>

      <p id="index-repo-hint" className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
        Public repositories only. Indexing runs locally and can take up to a minute.
      </p>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-3 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 disabled:cursor-wait disabled:bg-indigo-500/50 disabled:text-white/80 disabled:shadow-none dark:shadow-indigo-950/40 dark:focus-visible:ring-offset-zinc-950"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        {isSubmitting ? "Indexing repository…" : "Index Repository"}
      </button>

      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-in-up mt-2.5 overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50 dark:border-indigo-500/25 dark:bg-indigo-500/[0.07]"
        >
          <div className="flex items-start gap-2.5 px-3 py-2.5">
            <Loader2
              className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-indigo-500 dark:text-indigo-300"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs leading-relaxed font-medium text-indigo-900 dark:text-indigo-100">
                {phaseMessageFor(elapsedSeconds)}
              </p>
              <p className="mt-1 text-[11px] text-indigo-700/70 dark:text-indigo-200/60">
                {elapsedSeconds > 0 ? `${elapsedSeconds}s elapsed · ` : ""}This can take 10–60 seconds
              </p>
            </div>
          </div>
          <div className="relative h-1 overflow-hidden bg-indigo-200/70 dark:bg-indigo-950/60">
            <div className="animate-progress absolute inset-y-0 left-0 w-1/4 rounded-full bg-linear-to-r from-indigo-400 to-emerald-400" />
          </div>
        </div>
      )}

      {error && !isSubmitting && (
        <p
          id="index-repo-error"
          role="alert"
          className="animate-fade-in-up mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}

      {successMessage && !isSubmitting && !error && (
        <p
          role="status"
          className="animate-fade-in-up mt-2.5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs leading-relaxed text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <CheckCircle2
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{successMessage}</span>
        </p>
      )}
    </form>
  );
}
