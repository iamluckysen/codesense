import {
  ExternalLink,
  FolderGit2,
  Menu,
  Moon,
  PanelLeftOpen,
  SquarePen,
  Sun,
} from "lucide-react";
import type { Theme } from "../hooks/useTheme";
import { toSafeGithubHref, formatRepoSlug } from "../lib/github";
import { shortSessionId } from "../lib/format";
import type { RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";
import { StatusBadge } from "./StatusBadge";

interface ChatHeaderProps {
  repository: RepositoryInfo | null;
  chatId: string;
  theme: Theme;
  onToggleTheme: () => void;
  /** True when the desktop sidebar is collapsed, showing the expand button. */
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenSidebar: () => void;
  onNewChat: () => void;
}

const iconButtonClasses =
  "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-50";

/**
 * Top bar of the chat area: active repository name, GitHub link, status badge,
 * current session indicator, theme toggle, and mobile navigation controls.
 */
export function ChatHeader({
  repository,
  chatId,
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenSidebar,
  onNewChat,
}: ChatHeaderProps) {
  const githubHref = repository ? toSafeGithubHref(repository.githubUrl) : null;
  const fullSessionId = `Session ID: ${chatId}`;
  const nextThemeLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-3 backdrop-blur-md sm:px-5 dark:border-zinc-800/80 dark:bg-zinc-950/75">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        {sidebarCollapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className={`${iconButtonClasses} hidden shrink-0 lg:inline-flex`}
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          title="Open sidebar"
          className={`${iconButtonClasses} shrink-0 lg:hidden`}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {repository ? (
          <>
            <span
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              aria-hidden="true"
            >
              <FolderGit2 className="h-4 w-4" />
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-zinc-50">
                  {repository.repoName}
                </h1>
                <StatusBadge status={repository.status} />
              </div>

              {githubHref ? (
                <a
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={repository.githubUrl}
                  className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded text-xs text-slate-500 transition hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 dark:text-zinc-500 dark:hover:text-indigo-300"
                >
                  <GithubIcon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{formatRepoSlug(repository.githubUrl)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-zinc-500">
                  GitHub repository
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-zinc-50">
              CodeSense AI
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-zinc-500">
              No repository selected
            </p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span
          title={fullSessionId}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400"
        >
          <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-50 dark:bg-emerald-400" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          </span>
          <span className="hidden text-slate-500 sm:inline dark:text-zinc-500">Session</span>
          <span className="font-mono text-slate-700 dark:text-zinc-300">
            {shortSessionId(chatId)}
          </span>
          <span className="sr-only">Current chat session</span>
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={nextThemeLabel}
          title={nextThemeLabel}
          className={iconButtonClasses}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onNewChat}
          aria-label="Start a new chat"
          title="New chat"
          className={`${iconButtonClasses} lg:hidden`}
        >
          <SquarePen className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
