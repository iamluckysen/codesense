import { ArrowUp, Info, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { cn } from "../lib/cn";

interface ChatInputProps {
  onSend: (message: string) => void;
  /** True only when the active repository has status READY. */
  canChat: boolean;
  isSending: boolean;
  activeRepoName?: string | null;
  /** Shown as placeholder + hint when `canChat` is false. */
  unavailableReason?: string | null;
}

const MAX_TEXTAREA_HEIGHT = 200;
const DEFAULT_UNAVAILABLE_REASON = "Select a READY repository to start chatting.";

/**
 * Auto-growing composer. Enter sends, Shift + Enter inserts a newline.
 * Disabled when no READY repository is selected or while awaiting a response.
 */
export function ChatInput({
  onSend,
  canChat,
  isSending,
  activeRepoName,
  unavailableReason,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wasDisabledRef = useRef(true);

  const disabled = !canChat || isSending;
  const hasText = value.trim().length > 0;

  const placeholder = !canChat
    ? (unavailableReason ?? DEFAULT_UNAVAILABLE_REASON)
    : isSending
      ? "Waiting for CodeSense to respond…"
      : activeRepoName
        ? `Ask anything about ${activeRepoName}…`
        : "Ask a question about the codebase…";

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
  }, []);

  // Re-measure whenever the value changes (typing, paste, or clearing after send).
  useEffect(() => {
    resizeTextarea();
  }, [value, resizeTextarea]);

  // Return focus to the composer once it becomes available again (desktop only,
  // so the on-screen keyboard doesn't pop up on mobile).
  useEffect(() => {
    const wasDisabled = wasDisabledRef.current;
    wasDisabledRef.current = disabled;
    if (disabled || !wasDisabled) return;

    const isDesktop = window.matchMedia?.("(min-width: 1024px)").matches ?? false;
    if (isDesktop) textareaRef.current?.focus();
  }, [disabled]);

  const submit = () => {
    if (disabled) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setValue("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    // Don't send while an IME composition (e.g. Japanese/Chinese input) is active.
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <div className="shrink-0 px-4 pt-2 pb-3 sm:px-6 sm:pb-5">
      <div className="mx-auto w-full max-w-3xl">
        <form
          onSubmit={handleSubmit}
          className={cn(
            "rounded-2xl border bg-white shadow-xl shadow-slate-200/70 backdrop-blur transition-colors dark:bg-zinc-900/80 dark:shadow-2xl dark:shadow-black/40",
            disabled
              ? "border-slate-200 dark:border-zinc-800/80"
              : "border-slate-300 focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:border-zinc-700/80",
          )}
        >
          <div className="flex items-end gap-2 p-2 pl-3.5 sm:pl-4">
            <label htmlFor="chat-input" className="sr-only">
              Message CodeSense
            </label>
            <textarea
              id="chat-input"
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={disabled}
              placeholder={placeholder}
              title={!canChat ? (unavailableReason ?? DEFAULT_UNAVAILABLE_REASON) : undefined}
              autoComplete="off"
              spellCheck
              className="max-h-[200px] min-h-[44px] w-full flex-1 resize-none bg-transparent py-2.5 text-[15px] leading-6 text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-400 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:disabled:text-zinc-500"
            />

            <button
              type="submit"
              disabled={disabled || !hasText}
              aria-label={isSending ? "Waiting for CodeSense to respond" : "Send message"}
              title={isSending ? "Waiting for response…" : "Send message (Enter)"}
              className={cn(
                "mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-900",
                isSending
                  ? "cursor-wait bg-indigo-500/60 text-white"
                  : "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none dark:shadow-indigo-950/40 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600",
              )}
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </form>

        <div className="mt-2 flex items-center justify-between gap-3 px-1 text-[11px] text-slate-500 dark:text-zinc-500">
          {!canChat ? (
            <span className="flex min-w-0 items-center gap-1.5 text-amber-700 dark:text-amber-300/80">
              <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{unavailableReason ?? DEFAULT_UNAVAILABLE_REASON}</span>
            </span>
          ) : (
            <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
          )}
          <span className="hidden shrink-0 md:inline">CodeSense can make mistakes — verify cited files.</span>
        </div>
      </div>
    </div>
  );
}
