import { ExternalLink, FolderGit2, Menu, SquarePen } from "lucide-react";
import { toSafeGithubHref, formatRepoSlug } from "../lib/github";
import { shortSessionId } from "../lib/format";
import type { RepositoryInfo } from "../types/api";
import { GithubIcon } from "./GithubIcon";
import { StatusBadge } from "./StatusBadge";

interface ChatHeaderProps {
  repository: RepositoryInfo | null;
  chatId: string;
  onOpenSidebar: () => void;
  onNewChat: () => void;
}

/**
 * Top bar of the chat area: active repository name, GitHub link, status badge,
 * current session indicator, and mobile navigation controls.
 */
export function ChatHeader({ repository, chatId, onOpenSidebar, onNewChat }: ChatHeaderProps) {
  const githubHref = repository ? toSafeGithubHref(repository.githubUrl) : null;
  const fullSessionId = `Session ID: ${chatId}`;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/75 px-3 backdrop-blur-md sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/70 text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {repository ? (
          <>
            <span
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 sm:flex"
              aria-hidden="true"
            >
              <FolderGit2 className="h-4 w-4" />
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-zinc-50 sm:text-[15px]">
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
                  className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded text-xs text-zinc-500 transition hover:text-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                >
                  <GithubIcon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{formatRepoSlug(repository.githubUrl)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <p className="mt-0.5 truncate text-xs text-zinc-500">GitHub repository</p>
              )}
            </div>
          </>
        ) : (
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-zinc-50 sm:text-[15px]">CodeSense AI</h1>
            <p className="truncate text-xs text-zinc-500">No repository selected</p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span
          title={fullSessionId}
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-400"
        >
          <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </span>
          <span className="hidden text-zinc-500 sm:inline">Session</span>
          <span className="font-mono text-zinc-300">{shortSessionId(chatId)}</span>
          <span className="sr-only">Current chat session</span>
        </span>

        <button
          type="button"
          onClick={onNewChat}
          aria-label="Start a new chat"
          title="New chat"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/70 text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:hidden"
        >
          <SquarePen className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
