import {
  ArrowLeft,
  ArrowUpRight,
  Clock3,
  Compass,
  Database,
  FolderGit2,
  Layers,
  Loader2,
  PanelLeftOpen,
  ServerCrash,
  Sparkles,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { API_BASE_URL } from "../api/client";
import { formatMessageTime } from "../lib/format";
import { getUnavailableReason } from "../lib/repository";
import type { RepositoryInfo } from "../types/api";
import type { ChatMessage, StarterPrompt } from "../types/chat";
import { Logo } from "./Logo";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MessageListProps {
  messages: ChatMessage[];
  isSending: boolean;
  /** True while the selected repository's history or a session's messages load. */
  isLoadingHistory: boolean;
  activeRepository: RepositoryInfo | null;
  repositoryCount: number;
  isLoadingRepositories: boolean;
  /** True when the repository list couldn't be loaded and nothing is cached. */
  isBackendOffline: boolean;
  onSelectPrompt: (prompt: string) => void;
  onOpenSidebar: () => void;
}

interface StarterPromptCard extends StarterPrompt {
  icon: LucideIcon;
}

const STARTER_PROMPTS: StarterPromptCard[] = [
  {
    icon: Compass,
    title: "What does this project do?",
    description: "Get a high-level overview of the repository and its purpose.",
  },
  {
    icon: Layers,
    title: "Explain the main classes and architecture",
    description: "See how the core components and layers fit together.",
  },
  {
    icon: Database,
    title: "How is the database structured?",
    description: "Explore entities, schemas, relationships, and queries.",
  },
  {
    icon: Terminal,
    title: "How do I run this project locally?",
    description: "Find setup steps, configuration, and entry points.",
  },
];

const ONBOARDING_STEPS = [
  {
    title: "Paste a public GitHub URL",
    description: "Use the Index Repository form in the sidebar, e.g. https://github.com/owner/repo.",
  },
  {
    title: "Wait while it gets embedded",
    description:
      "CodeSense downloads the zipball, splits the code into chunks, and embeds them with local Ollama. This can take 10–60 seconds.",
  },
  {
    title: "Ask questions and get cited answers",
    description: "Pick the repository, ask anything, and get Markdown answers that cite file paths.",
  },
];

const assistantAvatarClasses =
  "mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-emerald-500 text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/20 sm:flex dark:shadow-indigo-950/40 dark:ring-white/10";

function UserMessage({ message }: { message: ChatMessage }) {
  const time = formatMessageTime(message.timestamp);
  return (
    <div className="animate-fade-in-up flex flex-col items-end">
      <div className="max-w-[90%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-white shadow-lg shadow-indigo-500/20 sm:max-w-[80%] dark:shadow-indigo-950/30">
        {message.content}
      </div>
      {time && (
        <span className="mt-1.5 pr-1 text-[11px] text-slate-400 dark:text-zinc-500">
          <span className="sr-only">You, sent at </span>
          {time}
        </span>
      )}
    </div>
  );
}

function AssistantMessage({ message, repoName }: { message: ChatMessage; repoName: string | null }) {
  const time = formatMessageTime(message.timestamp);
  return (
    <div className="animate-fade-in-up flex items-start gap-3">
      <span className={assistantAvatarClasses} aria-hidden="true">
        <Sparkles className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
            CodeSense
          </span>
          {repoName && (
            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-px font-mono text-[10px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-500">
              {repoName}
            </span>
          )}
          {time && (
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
              <span className="sr-only">Answered at </span>
              {time}
            </span>
          )}
        </div>
        <MarkdownRenderer content={message.content} />
      </div>
    </div>
  );
}

/** Animated "thinking" placeholder shown while waiting for the answer. */
function ThinkingIndicator() {
  return (
    <div className="animate-fade-in-up flex items-start gap-3" role="status" aria-live="polite">
      <span className={assistantAvatarClasses} aria-hidden="true">
        <Sparkles className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
            CodeSense
          </span>
          <span className="text-[11px] text-slate-500 dark:text-zinc-500">thinking…</span>
        </div>
        <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-200/60 dark:border-zinc-800 dark:bg-zinc-900/70 dark:shadow-none">
          <span className="flex items-center gap-1" aria-hidden="true">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="animate-thinking-dot h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-indigo-300"
                style={{ animationDelay: `${dot * 160}ms` }}
              />
            ))}
          </span>
          <span className="text-[13px] text-slate-600 dark:text-zinc-400">
            Searching the codebase &amp; generating an answer…
          </span>
        </div>
      </div>
    </div>
  );
}

function EmptyShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl items-center justify-center px-4 py-10 sm:px-6">
      {children}
    </div>
  );
}

const stateCardClasses =
  "w-full rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:shadow-2xl dark:shadow-black/30";

function StarterPromptCards({
  repository,
  onSelectPrompt,
}: {
  repository: RepositoryInfo;
  onSelectPrompt: (prompt: string) => void;
}) {
  return (
    <EmptyShell>
      <div className="w-full">
        <div className="flex flex-col items-center text-center">
          <Logo className="h-12 w-12 rounded-2xl" iconClassName="h-6 w-6" />
          <span className="mt-4 inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
            <FolderGit2
              className="h-3 w-3 shrink-0 text-indigo-500 dark:text-indigo-300"
              aria-hidden="true"
            />
            <span className="truncate">{repository.repoName}</span>
          </span>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-zinc-50">
            Ask anything about this codebase
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
            CodeSense searches the indexed source code and answers with{" "}
            <span className="text-slate-900 dark:text-zinc-200">file-path citations</span>. Pick a
            starter question or type your own below.
          </p>
        </div>

        <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
          {STARTER_PROMPTS.map(({ icon: Icon, title, description }) => (
            <button
              key={title}
              type="button"
              onClick={() => onSelectPrompt(title)}
              className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm shadow-slate-200/50 transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-lg hover:shadow-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 dark:border-zinc-800/90 dark:bg-zinc-900/50 dark:shadow-none dark:hover:border-indigo-500/50 dark:hover:bg-zinc-900 dark:hover:shadow-lg dark:hover:shadow-indigo-950/20"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-600 transition group-hover:border-indigo-300 group-hover:bg-indigo-100 group-hover:text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300 dark:group-hover:border-indigo-400/40 dark:group-hover:bg-indigo-500/20 dark:group-hover:text-indigo-200"
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-slate-900 dark:text-zinc-100">
                  {title}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-500 dark:text-zinc-500">
                  {description}
                </span>
              </span>
              <ArrowUpRight
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-indigo-500 dark:text-zinc-600 dark:group-hover:text-indigo-300"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    </EmptyShell>
  );
}

function FirstRepositoryState({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  return (
    <EmptyShell>
      <div className={`${stateCardClasses} max-w-xl p-6 text-center sm:p-8`}>
        <Logo className="mx-auto h-12 w-12 rounded-2xl" iconClassName="h-6 w-6" />
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-zinc-50">
          Index your first repository
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          CodeSense answers questions about a codebase using retrieval-augmented generation, with
          embeddings computed locally by Ollama.
        </p>

        <ol className="mt-6 space-y-2.5 text-left">
          {ONBOARDING_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-zinc-800/80 dark:bg-zinc-950/50"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 font-mono text-[11px] font-semibold text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-slate-900 dark:text-zinc-200">
                  {step.title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed break-words text-slate-500 dark:text-zinc-500">
                  {step.description}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={onOpenSidebar}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white lg:hidden dark:shadow-indigo-950/40 dark:focus-visible:ring-offset-zinc-950"
        >
          <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          Open sidebar to index a repo
        </button>

        <p className="mt-4 hidden items-center justify-center gap-1.5 text-xs text-slate-500 lg:flex dark:text-zinc-500">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Paste a public GitHub URL in the sidebar to get started.
        </p>
      </div>
    </EmptyShell>
  );
}

function NoReadyRepositoryState({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  return (
    <EmptyShell>
      <div className={`${stateCardClasses} max-w-md p-6 text-center sm:p-8`}>
        <span
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
          aria-hidden="true"
        >
          <Clock3 className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          No repository is ready yet
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Repositories become available once indexing finishes. If one shows{" "}
          <span className="font-medium text-rose-600 dark:text-rose-300">FAILED</span>, submit its
          GitHub URL again from the sidebar form to retry indexing.
        </p>
        <button
          type="button"
          onClick={onOpenSidebar}
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-medium text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 lg:hidden dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
        >
          <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          Open repositories
        </button>
      </div>
    </EmptyShell>
  );
}

function RepositoryNotReadyState({ repository }: { repository: RepositoryInfo }) {
  return (
    <EmptyShell>
      <div className={`${stateCardClasses} max-w-md p-6 text-center sm:p-8`}>
        <span
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
          aria-hidden="true"
        >
          <Clock3 className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          {repository.repoName} isn&apos;t ready to chat yet
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          {getUnavailableReason(repository.status) ?? "Pick a READY repository to start chatting."}
        </p>
      </div>
    </EmptyShell>
  );
}

function BackendOfflineState() {
  return (
    <EmptyShell>
      <div className="flex max-w-md flex-col items-center text-center">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
          aria-hidden="true"
        >
          <ServerCrash className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          Can&apos;t reach the CodeSense backend
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Start the Spring Boot backend at{" "}
          <code className="markdown-inline-code">{API_BASE_URL}</code> and retry — your indexed
          repositories will appear here once the connection is back.
        </p>
      </div>
    </EmptyShell>
  );
}

function LoadingRepositoriesState() {
  return (
    <EmptyShell>
      <div className="flex flex-col items-center gap-3 text-center" role="status">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500 dark:text-indigo-400"
          aria-hidden="true"
        />
        <p className="text-sm text-slate-500 dark:text-zinc-400">Loading your repositories…</p>
      </div>
    </EmptyShell>
  );
}

/** Subtle placeholder while the selected repository's chat history is fetched. */
function LoadingHistoryState() {
  return (
    <EmptyShell>
      <div
        className="flex flex-col items-center gap-3 text-center"
        role="status"
        aria-live="polite"
      >
        <Loader2
          className="h-5 w-5 animate-spin text-indigo-500/80 dark:text-indigo-400/80"
          aria-hidden="true"
        />
        <p className="text-sm text-slate-500 dark:text-zinc-500">Loading chat history…</p>
      </div>
    </EmptyShell>
  );
}

/**
 * Auto-scrolling chat feed. When the thread is empty it renders context-aware
 * empty states: starter prompt cards for a READY repository, onboarding for a
 * fresh install, or guidance when no repository is ready yet.
 */
export function MessageList({
  messages,
  isSending,
  isLoadingHistory,
  activeRepository,
  repositoryCount,
  isLoadingRepositories,
  isBackendOffline,
  onSelectPrompt,
  onOpenSidebar,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageCount = messages.length;

  // Keep the newest message (or thinking indicator) in view. The scroll runs
  // on the next animation frame so freshly rendered Markdown/layout is fully
  // measured; a fresh conversation starts back at the top instead.
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    if (messageCount === 0) {
      container.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const frame = window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, messageCount, isSending]);

  const hasMessages = messageCount > 0;
  const canChat = activeRepository?.status === "READY";

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      aria-label="Conversation"
    >
      {hasMessages ? (
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          <div
            className="space-y-6"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-busy={isSending}
          >
            {messages.map((message) =>
              message.role === "user" ? (
                <UserMessage key={message.id} message={message} />
              ) : (
                <AssistantMessage
                  key={message.id}
                  message={message}
                  repoName={activeRepository?.repoName ?? null}
                />
              ),
            )}
            {isSending && <ThinkingIndicator />}
          </div>
        </div>
      ) : isLoadingHistory && canChat ? (
        <LoadingHistoryState />
      ) : isBackendOffline ? (
        <BackendOfflineState />
      ) : activeRepository && canChat ? (
        <StarterPromptCards repository={activeRepository} onSelectPrompt={onSelectPrompt} />
      ) : activeRepository ? (
        <RepositoryNotReadyState repository={activeRepository} />
      ) : isLoadingRepositories && repositoryCount === 0 ? (
        <LoadingRepositoriesState />
      ) : repositoryCount === 0 ? (
        <FirstRepositoryState onOpenSidebar={onOpenSidebar} />
      ) : (
        <NoReadyRepositoryState onOpenSidebar={onOpenSidebar} />
      )}
    </div>
  );
}
