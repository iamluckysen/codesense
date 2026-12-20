import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../lib/cn";
import hljs from "../lib/highlight";

interface CodeBlockProps {
  code: string;
  language?: string | null;
}

const LANGUAGE_LABELS: Record<string, string> = {
  bash: "Bash",
  sh: "Shell",
  shell: "Shell",
  zsh: "Zsh",
  c: "C",
  cpp: "C++",
  csharp: "C#",
  cs: "C#",
  css: "CSS",
  diff: "Diff",
  dockerfile: "Dockerfile",
  go: "Go",
  gradle: "Gradle",
  graphql: "GraphQL",
  html: "HTML",
  xml: "XML",
  ini: "INI",
  java: "Java",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JSX",
  json: "JSON",
  kotlin: "Kotlin",
  kt: "Kotlin",
  less: "Less",
  lua: "Lua",
  makefile: "Makefile",
  md: "Markdown",
  markdown: "Markdown",
  php: "PHP",
  properties: "Properties",
  py: "Python",
  python: "Python",
  rb: "Ruby",
  ruby: "Ruby",
  rs: "Rust",
  rust: "Rust",
  scss: "SCSS",
  sql: "SQL",
  swift: "Swift",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  vue: "Vue",
  yaml: "YAML",
  yml: "YAML",
};

function normalizeLanguage(language?: string | null): string {
  if (!language) return "";
  const cleaned = language.trim().toLowerCase();
  // Handle fences like ```java title="Foo.java" — first token is the language.
  return cleaned.split(/\s+/)[0] ?? "";
}

function formatLanguageLabel(language: string): string {
  if (!language) return "Code";
  return LANGUAGE_LABELS[language] ?? `${language.charAt(0).toUpperCase()}${language.slice(1)}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Clipboard API with a legacy execCommand fallback for non-secure contexts. */
async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or unavailable — fall through to the legacy path.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const succeeded = document.execCommand("copy");
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
}

/** Fenced code block with a language header, syntax highlighting, and Copy button. */
export function CodeBlock({ code, language }: CodeBlockProps) {
  const normalizedLanguage = normalizeLanguage(language);
  const source = useMemo(() => code.replace(/\n$/, ""), [code]);
  // Identifies this exact code block; feedback recorded for older content is ignored.
  const contentKey = `${normalizedLanguage}\u0000${source}`;

  const [copyFeedback, setCopyFeedback] = useState<{ key: string; ok: boolean } | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  const copied = copyFeedback !== null && copyFeedback.key === contentKey && copyFeedback.ok;
  const copyFailed = copyFeedback !== null && copyFeedback.key === contentKey && !copyFeedback.ok;

  const highlightedHtml = useMemo(() => {
    if (!source) return "";
    if (normalizedLanguage && hljs.getLanguage(normalizedLanguage)) {
      try {
        return hljs.highlight(source, { language: normalizedLanguage, ignoreIllegals: true }).value;
      } catch {
        // Fall back to escaped plain text below.
      }
    }
    return escapeHtml(source);
  }, [source, normalizedLanguage]);

  useEffect(
    () => () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    },
    [],
  );

  const handleCopy = useCallback(async () => {
    const succeeded = await copyTextToClipboard(source);
    setCopyFeedback({ key: contentKey, ok: succeeded });

    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      resetTimerRef.current = null;
    }, 1800);
  }, [source, contentKey]);

  const label = formatLanguageLabel(normalizedLanguage);

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-zinc-800 bg-[#0b0b0f] shadow-lg shadow-slate-900/10 dark:shadow-black/25">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/80 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" aria-hidden="true" />
          <span className="truncate font-mono text-[11px] font-medium tracking-wide text-zinc-400">
            {label}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          disabled={!source}
          aria-label={copied ? "Code copied to clipboard" : "Copy code to clipboard"}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-not-allowed disabled:opacity-50",
            copied
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-zinc-700/80 bg-zinc-800/60 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-50",
          )}
        >
          {copied ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          <span aria-live="polite">{copied ? "Copied!" : copyFailed ? "Copy failed" : "Copy"}</span>
        </button>
      </div>

      <pre className="code-scroll overflow-x-auto p-4 text-[13px] leading-6">
        <code
          className={cn(
            "hljs block font-mono whitespace-pre",
            normalizedLanguage ? `language-${normalizedLanguage}` : undefined,
          )}
          // highlight.js output is HTML-escaped source wrapped in <span> tokens.
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      </pre>
    </div>
  );
}
