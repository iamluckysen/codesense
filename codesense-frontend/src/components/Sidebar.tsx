import {
  BookMarked,
  Folder,
  FolderGit2,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { API_BASE_URL } from "../api/client";
import type { ApiError } from "../api/client";
import {
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
} from "../hooks/useSidebarLayout";
import { cn } from "../lib/cn";
import { formatDateTime, formatRelativeTime } from "../lib/format";
import { formatRepoSlug } from "../lib/github";
import { getUnavailableReason, getUnavailableSummary } from "../lib/repository";
import type { ChatSession, RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";
import { IndexRepoForm } from "./IndexRepoForm";
import { Logo } from "./Logo";
import { StatusBadge } from "./StatusBadge";

interface SidebarProps {
  /** Mobile drawer state. On lg+ screens the sidebar is inline and controlled by `collapsed`. */
  isOpen: boolean;
  onClose: () => void;
  /** Desktop layout state: width (px), collapsed flag, and resize handlers. */
  collapsed: boolean;
  isDesktop: boolean;
  width: number;
  isResizing: boolean;
  onCollapse: () => void;
  onResizeStart: (event: ReactMouseEvent<HTMLElement>) => void;
  onResizeBy: (delta: number) => void;
  repositories: RepositoryInfo[];
  isLoadingRepositories: boolean;
  loadError: ApiError | null;
  onRetryLoad: () => void;
  selectedRepoName: string | null;
  onSelectRepo: (repo: RepositoryInfo) => void;
  onRequestDeleteRepo: (repo: RepositoryInfo) => void;
  deletingRepoName: string | null;
  onIndex: (githubUrl: string) => Promise<RepositoryInfo>;
  onIndexLocal: (localPath: string, repoName?: string) => Promise<RepositoryInfo>;
  onNewChat: () => void;
  /** Persisted chats for the selected repository. */
  sessions: ChatSession[];
  activeChatId: string;
  isLoadingSessions: boolean;
  historyError: ApiError | null;
  onSelectSession: (chatId: string) => void;
  onDeleteSession: (chatId: string) => void;
  onRetryHistory: () => void;
  onDismissHistoryError: () => void;
}

function RepositoryRow({
  repo,
  isSelected,
  isDeleting,
  onSelect,
  onDelete,
}: {
  repo: RepositoryInfo;
  isSelected: boolean;
  isDeleting: boolean;
  onSelect: (repo: RepositoryInfo) => void;
  onDelete: (repo: RepositoryInfo) => void;
}) {
  const isReady = repo.status === "READY";
  const unavailableReason = getUnavailableReason(repo.status);
  const isLocalRepo = repo.githubUrl?.startsWith("local://") ?? false;
  const localFolderPath = isLocalRepo ? (repo.githubUrl?.replace(/^local:\/\//, "") ?? "") : null;
  const sourceLabel = localFolderPath ?? formatRepoSlug(repo.githubUrl);
  const sourceHover = localFolderPath ?? (repo.githubUrl || repo.repoName);
  const indexedRelative = formatRelativeTime(repo.indexedAt);
  const indexedExact = formatDateTime(repo.indexedAt);

  const tooltip = isReady
    ? `${sourceHover}${indexedExact ? ` · indexed ${indexedExact}` : ""}`
    : (unavailableReason ?? "Chat is unavailable for this repository.");

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={() => {
          if (isReady) onSelect(repo);
        }}
        aria-disabled={!isReady}
        aria-current={isSelected ? "true" : undefined}
        title={tooltip}
        className={cn(
          "flex w-full items-start gap-2.5 rounded-xl border py-2.5 pr-9 pl-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60",
          isSelected
            ? "border-indigo-300 bg-indigo-50 shadow-sm shadow-indigo-100/60 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] dark:shadow-none"
            : isReady
              ? "border-transparent hover:border-slate-200 hover:bg-white dark:hover:border-zinc-800 dark:hover:bg-zinc-900/70"
              : "cursor-not-allowed border-transparent opacity-65",
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
            isSelected
              ? "border-indigo-200 bg-indigo-100 text-indigo-600 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "border-slate-200 bg-white text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400",
          )}
          aria-hidden="true"
        >
          {isLocalRepo ? (
            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "truncate text-[13px] font-medium",
                isSelected
                  ? "text-indigo-950 dark:text-zinc-50"
                  : isReady
                    ? "text-slate-800 dark:text-zinc-200"
                    : "text-slate-500 dark:text-zinc-400",
              )}
            >
              {repo.repoName}
            </span>
            <StatusBadge status={repo.status} />
          </span>
          <span
            className="mt-1 block truncate text-[11px] text-slate-500 dark:text-zinc-500"
            title={isReady && indexedExact ? `Indexed ${indexedExact}` : undefined}
          >
            {isReady
              ? `${sourceLabel}${indexedRelative ? ` · ${indexedRelative}` : ""}`
              : getUnavailableSummary(repo.status)}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDelete(repo);
        }}
        disabled={isDeleting}
        aria-label={`Delete repository ${repo.repoName}`}
        title="Delete repository"
        className="absolute top-2 right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 disabled:cursor-wait group-hover:opacity-100 group-focus-within:opacity-100 dark:text-zinc-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
      >
        {isDeleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </li>
  );
}

function ChatSessionRow({
  session,
  isActive,
  onSelect,
  onDelete,
}: {
  session: ChatSession;
  isActive: boolean;
  onSelect: (chatId: string) => void;
  onDelete: (chatId: string) => void;
}) {
  const title = session.title?.trim() || "Untitled chat";
  const updatedLabel = formatRelativeTime(session.updatedAt);

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={() => onSelect(session.chatId)}
        aria-current={isActive ? "true" : undefined}
        title={title}
        className={cn(
          "flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 pr-9 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60",
          isActive
            ? "border-indigo-300 bg-indigo-50 text-indigo-950 shadow-sm shadow-indigo-100/60 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-zinc-50 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]"
            : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900 dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-zinc-900/70 dark:hover:text-zinc-100",
        )}
      >
        <MessageSquare
          className={cn(
            "mt-0.5 h-3.5 w-3.5 shrink-0",
            isActive
              ? "text-indigo-500 dark:text-indigo-300"
              : "text-slate-400 dark:text-zinc-600",
          )}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{title}</span>
          {updatedLabel && (
            <span className="mt-0.5 block truncate text-[11px] text-slate-400 dark:text-zinc-500">
              {updatedLabel}
            </span>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDelete(session.chatId);
        }}
        aria-label={`Delete chat ${title}`}
        title="Delete chat"
        className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-zinc-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
            <span className="mt-0.5 h-7 w-7 shrink-0 rounded-lg bg-slate-200 dark:bg-zinc-800/80" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="flex items-center justify-between gap-2">
                <span className="h-3 w-1/2 rounded bg-slate-200 dark:bg-zinc-800/80" />
                <span className="h-4 w-12 rounded-full bg-slate-200/80 dark:bg-zinc-800/70" />
              </span>
              <span className="block h-2.5 w-3/4 rounded bg-slate-200/70 dark:bg-zinc-800/60" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChatListSkeleton() {
  return (
    <div>
      <span className="sr-only" role="status">
        Loading chat history…
      </span>
      <ul className="space-y-1" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <li key={item} className="flex animate-pulse items-start gap-2 px-2.5 py-2">
            <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded bg-slate-200 dark:bg-zinc-800/80" />
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className="block h-3 w-4/5 rounded bg-slate-200 dark:bg-zinc-800/80" />
              <span className="block h-2.5 w-1/3 rounded bg-slate-200/70 dark:bg-zinc-800/60" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Left navigation: brand, repositories (indexing form + repo list with status
 * badges and delete actions), and persisted chat history for the selected
 * repository. Resizable/collapsible on desktop, slide-over drawer on mobile.
 */
export function Sidebar({
  isOpen,
  onClose,
  collapsed,
  isDesktop,
  width,
  isResizing,
  onCollapse,
  onResizeStart,
  onResizeBy,
  repositories,
  isLoadingRepositories,
  loadError,
  onRetryLoad,
  selectedRepoName,
  onSelectRepo,
  onRequestDeleteRepo,
  deletingRepoName,
  onIndex,
  onIndexLocal,
  onNewChat,
  sessions,
  activeChatId,
  isLoadingSessions,
  historyError,
  onSelectSession,
  onDeleteSession,
  onRetryHistory,
  onDismissHistoryError,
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
  const desktopCollapsed = isDesktop && collapsed;

  const handleResizeKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onResizeBy(-16);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onResizeBy(16);
    }
  };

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
        aria-label="Repositories and chat history"
        aria-hidden={desktopCollapsed ? true : undefined}
        inert={desktopCollapsed ? true : undefined}
        style={isDesktop ? { width: collapsed ? 0 : width } : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-full w-[86vw] max-w-[330px] flex-col overflow-hidden border-r border-slate-200 bg-slate-50/95 backdrop-blur-xl transition-[transform,visibility,width,opacity] duration-300 ease-out lg:relative lg:z-auto lg:max-w-none lg:shrink-0 lg:bg-slate-50/80 dark:border-zinc-800/80 dark:bg-zinc-950/95 dark:lg:bg-zinc-950/70",
          isDesktop
            ? cn(
                "lg:translate-x-0",
                collapsed ? "border-r-0 opacity-0 lg:pointer-events-none" : "opacity-100",
                isResizing && "transition-none",
              )
            : isOpen
              ? "visible translate-x-0 shadow-2xl shadow-black/20 dark:shadow-black/60"
              : "invisible -translate-x-full",
        )}
      >
        {/* Fixed-width inner column so content doesn't reflow while the width animates. */}
        <div
          className="flex h-full min-h-0 w-full shrink-0 flex-col"
          style={isDesktop ? { width } : undefined}
        >
          {/* Brand */}
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Logo />
              <div className="min-w-0">
                <p className="truncate text-[15px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
                  CodeSense <span className="text-indigo-500 dark:text-indigo-400">AI</span>
                </p>
                <p className="mt-0.5 truncate text-[11px] leading-tight text-slate-500 dark:text-zinc-500">
                  Context-aware code assistant
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:inline-flex dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                title="Close sidebar"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
          {/* Repositories section */}
          <section
            aria-labelledby="repositories-heading"
            className="flex min-h-0 flex-[3] flex-col border-t border-slate-200 dark:border-zinc-800/70"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2">
              <h2
                id="repositories-heading"
                className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase dark:text-zinc-500"
              >
                Repositories
                {repositories.length > 0 && (
                  <span className="rounded-full border border-slate-200 bg-white px-1.5 py-px font-mono text-[10px] tracking-normal text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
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
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-wait disabled:opacity-70 dark:text-zinc-500 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-200"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isLoadingRepositories && "animate-spin")}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
              <div className="px-1">
                <h3 className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase dark:text-zinc-500">
                  Index Repository
                </h3>
                <IndexRepoForm onIndex={onIndex} onIndexLocal={onIndexLocal} />
              </div>

              <div className="mt-3">
                {showSkeleton && <RepoListSkeleton />}

                {showLoadError && (
                  <div className="rounded-xl border border-dashed border-rose-300 bg-rose-50 px-3 py-4 text-center dark:border-rose-500/25 dark:bg-rose-950/25">
                    <p className="text-xs font-medium text-rose-800 dark:text-rose-100">
                      Couldn't load repositories
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed break-words text-rose-600 dark:text-rose-200/60">
                      Check that the backend is running at{" "}
                      <span className="font-mono break-all">{API_BASE_URL}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={onRetryLoad}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-100 dark:hover:bg-rose-500/20"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                )}

                {showEmpty && (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-5 text-center dark:border-zinc-800 dark:bg-zinc-900/30">
                    <BookMarked
                      className="mx-auto h-5 w-5 text-slate-400 dark:text-zinc-600"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
                      No repositories yet
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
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
                        isDeleting={deletingRepoName === repo.repoName}
                        onSelect={onSelectRepo}
                        onDelete={onRequestDeleteRepo}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* Chat history section */}
          <section
            aria-labelledby="chat-history-heading"
            className="flex min-h-0 flex-[2] flex-col border-t border-slate-200 dark:border-zinc-800/70"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2">
              <h2
                id="chat-history-heading"
                className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase dark:text-zinc-500"
              >
                Chats
              </h2>
              <button
                type="button"
                onClick={onNewChat}
                title="Start a new chat"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-100"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                New Chat
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
              {historyError && (
                <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11px] dark:border-rose-500/25 dark:bg-rose-950/30">
                  <p className="font-medium text-rose-800 dark:text-rose-100">
                    Couldn't load chat history
                  </p>
                  <p className="mt-0.5 leading-relaxed break-words text-rose-600 dark:text-rose-200/70">
                    {historyError.message}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onRetryHistory}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2 py-0.5 font-medium text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-100 dark:hover:bg-rose-500/20"
                    >
                      <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={onDismissHistoryError}
                      className="rounded-md px-2 py-0.5 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 dark:text-rose-200/70 dark:hover:bg-rose-500/10"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {!selectedRepoName ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-5 text-center dark:border-zinc-800 dark:bg-zinc-900/30">
                  <MessageSquare
                    className="mx-auto h-5 w-5 text-slate-400 dark:text-zinc-600"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
                    No repository selected
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
                    Select a READY repository to see its saved chats.
                  </p>
                </div>
              ) : isLoadingSessions ? (
                <ChatListSkeleton />
              ) : sessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-5 text-center dark:border-zinc-800 dark:bg-zinc-900/30">
                  <MessageSquare
                    className="mx-auto h-5 w-5 text-slate-400 dark:text-zinc-600"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
                    No saved chats yet
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
                    Ask a question to start a conversation for this repository.
                  </p>
                </div>
              ) : (
                <ul role="list" className="space-y-1">
                  {sessions.map((session) => (
                    <ChatSessionRow
                      key={session.chatId}
                      session={session}
                      isActive={session.chatId === activeChatId}
                      onSelect={onSelectSession}
                      onDelete={onDeleteSession}
                    />
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

          {/* Footer: reserved slot for future GitHub login / user profile */}
          <div className="shrink-0 border-t border-slate-200 p-3 dark:border-zinc-800/70">
            <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-500 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-400"
                aria-hidden="true"
              >
                <UserRound className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Guest session
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-zinc-500">
                  GitHub sign-in &amp; history soon
                </p>
              </div>
              <GithubIcon className="h-4 w-4 shrink-0 text-slate-400 dark:text-zinc-600" />
            </div>
          </div>
        </div>

        {/* Desktop resize handle along the right edge */}
        {isDesktop && !collapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={width}
            tabIndex={0}
            title="Drag to resize sidebar"
            onMouseDown={onResizeStart}
            onKeyDown={handleResizeKeyDown}
            className={cn(
              "absolute inset-y-0 right-0 z-20 hidden w-1.5 cursor-col-resize touch-none items-center justify-center transition-colors duration-150 focus-visible:outline-none lg:flex",
              "hover:bg-indigo-400/25 focus-visible:bg-indigo-400/25 dark:hover:bg-indigo-400/20 dark:focus-visible:bg-indigo-400/20",
              isResizing && "bg-indigo-500/30 dark:bg-indigo-400/30",
            )}
          >
            <span
              className={cn(
                "h-10 w-0.5 rounded-full transition-colors duration-150",
                isResizing
                  ? "bg-indigo-500 dark:bg-indigo-300"
                  : "bg-slate-300 dark:bg-zinc-700",
              )}
              aria-hidden="true"
            />
          </div>
        )}
      </aside>
    </>
  );
}
