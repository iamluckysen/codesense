import { AlertCircle, CheckCircle2, Download, Folder, Globe, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toApiError } from "../api/client";
import { cn } from "../lib/cn";
import { validateGitHubRepoUrl } from "../lib/github";
import type { RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";

interface IndexRepoFormProps {
  /** Starts indexing a GitHub repository on the backend (synchronous, 10–60+ seconds). */
  onIndex: (githubUrl: string) => Promise<RepositoryInfo>;
  /** Starts indexing a local folder on the backend machine (synchronous). */
  onIndexLocal: (localPath: string, repoName?: string) => Promise<RepositoryInfo>;
}

type IndexMode = "github" | "local";

/** Rotating status copy for the long-running synchronous indexing call. */
const GITHUB_INDEXING_PHASES = [
  "Downloading the repository from GitHub…",
  "Reading source files and splitting them into chunks…",
  "Generating embeddings with local Ollama (this is the slow part)…",
  "Still working — large repositories can take a minute or more…",
];

const LOCAL_INDEXING_PHASES = [
  "Scanning your local folder…",
  "Reading source files and splitting them into chunks…",
  "Generating embeddings with local Ollama (this is the slow part)…",
  "Still working — large folders can take a minute or more…",
];

const SECONDS_PER_PHASE = 6;

const INPUT_BASE_CLASSES =
  "w-full rounded-xl border bg-white py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:bg-zinc-900";
const INPUT_VALID_CLASSES =
  "border-slate-300 hover:border-slate-400 focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:hover:border-zinc-700";
const INPUT_ERROR_CLASSES =
  "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-rose-500/60 dark:focus:border-rose-400";

function phaseMessageFor(elapsedSeconds: number, phases: string[]): string {
  const index = Math.min(Math.floor(elapsedSeconds / SECONDS_PER_PHASE), phases.length - 1);
  return phases[index];
}

const TAB_CLASSES =
  "inline-flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-wait disabled:opacity-60";
const TAB_ACTIVE_CLASSES =
  "bg-white text-slate-900 shadow-sm shadow-slate-200/70 ring-1 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-50 dark:shadow-none dark:ring-zinc-700";
const TAB_INACTIVE_CLASSES =
  "text-slate-500 hover:bg-white/60 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-200";

/**
 * "Index Repository" form: indexes either a public GitHub URL or a local
 * folder on the backend machine, shows an informative progress panel while the
 * backend works, and reports errors inline without leaving the sidebar.
 */
export function IndexRepoForm({ onIndex, onIndexLocal }: IndexRepoFormProps) {
  const [mode, setMode] = useState<IndexMode>("github");
  const [url, setUrl] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [localRepoName, setLocalRepoName] = useState("");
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

  const switchMode = (nextMode: IndexMode) => {
    if (isSubmitting || nextMode === mode) return;
    setMode(nextMode);
    setError(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    let submit: () => Promise<RepositoryInfo>;

    if (mode === "github") {
      const validation = validateGitHubRepoUrl(url);
      if (!validation.valid) {
        setError(validation.message);
        setSuccessMessage(null);
        return;
      }
      const normalizedUrl = validation.value.normalizedUrl;
      submit = () => onIndex(normalizedUrl);
    } else {
      const trimmedPath = localPath.trim();
      if (!trimmedPath) {
        setError("Enter a local folder path to index.");
        setSuccessMessage(null);
        return;
      }
      const trimmedName = localRepoName.trim();
      submit = () => onIndexLocal(trimmedPath, trimmedName || undefined);
    }

    setError(null);
    setSuccessMessage(null);
    setElapsedSeconds(0);
    setIsSubmitting(true);

    try {
      const repo = await submit();
      if (mode === "github") {
        setUrl("");
      } else {
        setLocalPath("");
        setLocalRepoName("");
      }
      setSuccessMessage(`${repo.repoName} is indexed and ready to chat with.`);
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const describedBy = [error ? "index-repo-error" : null, "index-repo-hint"]
    .filter(Boolean)
    .join(" ");
  const isLocalMode = mode === "local";
  const phases = isLocalMode ? LOCAL_INDEXING_PHASES : GITHUB_INDEXING_PHASES;

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate aria-busy={isSubmitting}>
      <div
        role="tablist"
        aria-label="Repository source"
        className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isLocalMode}
          onClick={() => switchMode("github")}
          disabled={isSubmitting}
          className={cn(TAB_CLASSES, !isLocalMode ? TAB_ACTIVE_CLASSES : TAB_INACTIVE_CLASSES)}
        >
          <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
          GitHub
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isLocalMode}
          onClick={() => switchMode("local")}
          disabled={isSubmitting}
          className={cn(TAB_CLASSES, isLocalMode ? TAB_ACTIVE_CLASSES : TAB_INACTIVE_CLASSES)}
        >
          <Folder className="h-3 w-3 shrink-0" aria-hidden="true" />
          Local Folder
        </button>
      </div>

      {isLocalMode ? (
        <>
          <label htmlFor="index-local-path" className="sr-only">
            Local folder path
          </label>
          <div className="relative">
            <Folder
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <input
              id="index-local-path"
              name="localPath"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="C:/Users/you/projects/my-app"
              value={localPath}
              disabled={isSubmitting}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              onChange={(event) => {
                setLocalPath(event.target.value);
                if (error) setError(null);
                if (successMessage) setSuccessMessage(null);
              }}
              className={cn(
                INPUT_BASE_CLASSES,
                error ? INPUT_ERROR_CLASSES : INPUT_VALID_CLASSES,
                "pr-3 pl-9",
              )}
            />
          </div>

          <label htmlFor="index-local-name" className="sr-only">
            Custom repository name (optional)
          </label>
          <input
            id="index-local-name"
            name="localRepoName"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Custom name (optional — defaults to folder name)"
            value={localRepoName}
            disabled={isSubmitting}
            aria-describedby={describedBy}
            onChange={(event) => {
              setLocalRepoName(event.target.value);
              if (error) setError(null);
              if (successMessage) setSuccessMessage(null);
            }}
            className={cn(
              INPUT_BASE_CLASSES,
              error ? INPUT_ERROR_CLASSES : INPUT_VALID_CLASSES,
              "mt-2 px-3",
            )}
          />

          <p
            id="index-repo-hint"
            className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500"
          >
            Reads local folder directly. .env and node_modules are skipped automatically.
          </p>
        </>
      ) : (
        <>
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
                INPUT_BASE_CLASSES,
                error ? INPUT_ERROR_CLASSES : INPUT_VALID_CLASSES,
                "pr-3 pl-9",
              )}
            />
          </div>

          <p
            id="index-repo-hint"
            className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500"
          >
            Public repositories only. Indexing runs locally and can take up to a minute.
          </p>
        </>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-3 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 disabled:cursor-wait disabled:bg-indigo-500/50 disabled:text-white/80 disabled:shadow-none dark:shadow-indigo-950/40 dark:focus-visible:ring-offset-zinc-950"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : isLocalMode ? (
          <Folder className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        {isSubmitting
          ? isLocalMode
            ? "Indexing folder…"
            : "Indexing repository…"
          : isLocalMode
            ? "Index Folder"
            : "Index Repository"}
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
                {phaseMessageFor(elapsedSeconds, phases)}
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
