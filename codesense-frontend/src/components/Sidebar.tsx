import { BookMarked, FolderGit2, Plus, RefreshCw, UserRound, X } from "lucide-react";
import { useEffect } from "react";
import { API_BASE_URL } from "../api/client";
import type { ApiError } from "../api/client";
import { cn } from "../lib/cn";
import { formatDateTime, formatRelativeTime } from "../lib/format";
import { formatRepoSlug } from "../lib/github";
import { getUnavailableReason, getUnavailableSummary } from "../lib/repository";
import type { RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";
import { IndexRepoForm } from "./IndexRepoForm";
import { Logo } from "./Logo";
import { StatusBadge } from "./StatusBadge";

interface SidebarProps {
  /** Mobile drawer state. On lg+ screens the sidebar is always visible. */
  isOpen: boolean;
  onClose: () => void;
  repositories: RepositoryInfo[];
  isLoadingRepositories: boolean;
  loadError: ApiError | null;
  onRetryLoad: () => void;
  selectedRepoName: string | null;
  onSelectRepo: (repo: RepositoryInfo) => void;
  onIndex: (githubUrl: string) => Promise<RepositoryInfo>;
  onNewChat: () => void;
}

function RepositoryRow({
  repo,
  isSelected,
  onSelect,
}: {
  repo: RepositoryInfo;
  isSelected: boolean;
  onSelect: (repo: RepositoryInfo) => void;
}) {
  const isReady = repo.status === "READY";
  const unavailableReason = getUnavailableReason(repo.status);
  const slug = formatRepoSlug(repo.githubUrl);
  const indexedRelative = formatRelativeTime(repo.indexedAt);
  const indexedExact = formatDateTime(repo.indexedAt);

  const tooltip = isReady
    ? `${slug}${indexedExact ? ` · indexed ${indexedExact}` : ""}`
    : (unavailableReason ?? "Chat is unavailable for this repository.");

  return (
    <li>
      <button
        type="button"
        onClick={() => {
          if (isReady) onSelect(repo);
        }}
        aria-disabled={!isReady}
        aria-current={isSelected ? "true" : undefined}
        title={tooltip}
        className={cn(
          "group flex w-full items-start gap-2.5 rounded-xl border px-2.5 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60",
          isSelected
            ? "border-indigo-500/40 bg-indigo-500/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]"
            : isReady
              ? "border-transparent hover:border-zinc-800 hover:bg-zinc-900/70"
              : "cursor-not-allowed border-transparent opacity-65",
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
            isSelected
              ? "border-indigo-400/30 bg-indigo-500/15 text-indigo-300"
              : "border-zinc-800 bg-zinc-900 text-zinc-400",
          )}
          aria-hidden="true"
        >
          <FolderGit2 className="h-3.5 w-3.5" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "truncate text-[13px] font-medium",
                isSelected ? "text-zinc-50" : isReady ? "text-zinc-200" : "text-zinc-400",
              )}
            >
              {repo.repoName}
            </span>
            <StatusBadge status={repo.status} />
          </span>
          <span
            className="mt-1 block truncate text-[11px] text-zinc-500"
            title={isReady && indexedExact ? `Indexed ${indexedExact}` : undefined}
          >
            {isReady
              ? `${slug}${indexedRelative ? ` · ${indexedRelative}` : ""}`
              : getUnavailableSummary(repo.status)}
          </span>
        </span>
      </button>
    </li>
  );
}

function RepoListSkeleton() {
  return (
    <div>
      <span className="sr-only" role="status">
        Loading repositories…
      </span>
      <ul className="space-y-1" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <li key={item} className="flex animate-pulse items-start gap-2.5 px-2.5 py-2.5">
            <span className="mt-0.5 h-7 w-7 shrink-0 rounded-lg bg-zinc-800/80" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="flex items-center justify-between gap-2">
                <span className="h-3 w-1/2 rounded bg-zinc-800/80" />
                <span className="h-4 w-12 rounded-full bg-zinc-800/70" />
              </span>
              <span className="block h-2.5 w-3/4 rounded bg-zinc-800/60" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Left navigation: brand, "New Chat", "Index Repository" form, repository list
 * with status badges, and a footer slot reserved for GitHub login / profile.
 * Fixed on desktop, collapsible off-canvas drawer on smaller screens.
 */
export function Sidebar({
  isOpen,
  onClose,
  repositories,
  isLoadingRepositories,
  loadError,
  onRetryLoad,
  selectedRepoName,
  onSelectRepo,
  onIndex,
  onNewChat,
}: SidebarProps) {
  // Close the mobile drawer with Escape.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const showSkeleton = isLoadingRepositories && repositories.length === 0;
  const showEmpty = !showSkeleton && repositories.length === 0 && !loadError;
  const showLoadError = !showSkeleton && repositories.length === 0 && loadError !== null;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          isOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        aria-label="Repositories and chat controls"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-full w-[86vw] max-w-[330px] flex-col border-r border-zinc-800/80 bg-zinc-950/95 backdrop-blur-xl transition-[transform,visibility] duration-300 ease-out lg:visible lg:static lg:z-auto lg:w-80 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:bg-zinc-950/70 lg:shadow-none",
          isOpen ? "visible translate-x-0 shadow-2xl shadow-black/60" : "invisible -translate-x-full",
        )}
      >
        {/* Scrollable middle: brand, new chat, indexing form, repositories.
            Keeping this as one scroll region means the repository list stays
            usable even on short landscape / mobile-keyboard viewports. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {/* Brand */}
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo />
            <div className="min-w-0">
              <p className="truncate text-[15px] leading-tight font-semibold tracking-tight text-zinc-50">
                CodeSense <span className="text-indigo-400">AI</span>
              </p>
              <p className="mt-0.5 truncate text-[11px] leading-tight text-zinc-500">
                Context-aware code assistant
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* New chat + indexing form */}
        <div className="shrink-0 space-y-3 border-b border-zinc-800/70 px-4 pt-1 pb-4">
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2.5 text-[13px] font-medium text-zinc-200 transition hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Chat
          </button>

          <section aria-labelledby="index-repo-heading">
            <h2
              id="index-repo-heading"
              className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-zinc-500 uppercase"
            >
              Index Repository
            </h2>
            <IndexRepoForm onIndex={onIndex} />
          </section>
        </div>

        {/* Repository list */}
        <section aria-labelledby="repositories-heading" className="px-3 pt-3 pb-3">
          <div className="flex items-center justify-between gap-2 px-1 pb-2">
            <h2
              id="repositories-heading"
              className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-zinc-500 uppercase"
            >
              Repositories
              {repositories.length > 0 && (
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-1.5 py-px font-mono text-[10px] tracking-normal text-zinc-400">
                  {repositories.length}
                </span>
              )}
            </h2>
            <button
              type="button"
              onClick={onRetryLoad}
              disabled={isLoadingRepositories}
              aria-label="Refresh repositories"
              title="Refresh repositories"
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800/80 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isLoadingRepositories && "animate-spin")}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="pr-0.5">
            {showSkeleton && <RepoListSkeleton />}

            {showLoadError && (
              <div className="rounded-xl border border-dashed border-rose-500/25 bg-rose-950/25 px-3 py-4 text-center">
                <p className="text-xs font-medium text-rose-100">Couldn't load repositories</p>
                <p className="mt-1 text-[11px] leading-relaxed break-words text-rose-200/60">
                  Check that the backend is running at{" "}
                  <span className="font-mono break-all">{API_BASE_URL}</span>.
                </p>
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Try again
                </button>
              </div>
            )}

            {showEmpty && (
              <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-3 py-5 text-center">
                <BookMarked className="mx-auto h-5 w-5 text-zinc-600" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-zinc-300">No repositories yet</p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                  Paste a public GitHub URL above to index your first repository.
                </p>
              </div>
            )}

            {repositories.length > 0 && (
              <ul role="list" className="space-y-1">
                {repositories.map((repo) => (
                  <RepositoryRow
                    key={repo.id ?? repo.repoName}
                    repo={repo}
                    isSelected={repo.repoName === selectedRepoName}
                    onSelect={onSelectRepo}
                  />
                ))}
              </ul>
            )}
          </div>
        </section>
        </div>

        {/* Footer: reserved slot for future GitHub login / user profile */}
        <div className="shrink-0 border-t border-zinc-800/70 p-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-3 py-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-800/80 text-zinc-400"
              aria-hidden="true"
            >
              <UserRound className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-300">Guest session</p>
              <p className="truncate text-[11px] text-zinc-500">GitHub sign-in &amp; history soon</p>
            </div>
            <GithubIcon className="h-4 w-4 shrink-0 text-zinc-600" />
          </div>
        </div>
      </aside>
    </>
  );
}
