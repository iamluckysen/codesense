import type { Element } from "hast";
import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "../lib/cn";
import { CodeBlock } from "./CodeBlock";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

interface ExtractedCode {
  code: string;
  language: string | null;
}

/**
 * Pulls the raw source and language out of a `<pre><code class="language-x">`
 * hast subtree so CodeBlock can highlight it and copy the original text.
 */
function extractCodeFromPre(node: Element | undefined): ExtractedCode {
  const codeElement = node?.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "code",
  );
  if (!codeElement) return { code: "", language: null };

  const code = codeElement.children
    .map((child) => (child.type === "text" ? child.value : ""))
    .join("");

  const classNames: unknown = codeElement.properties?.className;
  const classes: string[] = Array.isArray(classNames)
    ? classNames.map(String)
    : typeof classNames === "string"
      ? classNames.split(/\s+/)
      : [];
  const languageClass = classes.find((name) => name.startsWith("language-"));

  return {
    code: code.replace(/\n$/, ""),
    language: languageClass ? languageClass.slice("language-".length) : null,
  };
}

const markdownComponents: Components = {
  // Fenced code blocks: <pre> wraps a <code class="language-*"> element.
  pre({ node }) {
    const { code, language } = extractCodeFromPre(node);
    return <CodeBlock code={code} language={language} />;
  },

  // Inline code. Fenced blocks never reach here because <pre> is overridden.
  code({ node: _node, className, children, ...props }) {
    return (
      <code className={cn("markdown-inline-code", className)} {...props}>
        {children}
      </code>
    );
  },

  a({ node: _node, href, children, ...props }) {
    const isExternal = typeof href === "string" && /^https?:\/\//i.test(href);
    return (
      <a
        href={href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        {...props}
      >
        {children}
      </a>
    );
  },

  // Horizontal scroll container so wide GFM tables never break the layout.
  table({ node: _node, children, ...props }) {
    return (
      <div className="markdown-table-wrap">
        <table {...props}>{children}</table>
      </div>
    );
  },
};

/**
 * Renders assistant Markdown (GFM tables, task lists, strikethrough) with
 * custom styling for inline code pills and syntax-highlighted code blocks.
 */
export const MarkdownRenderer = memo(function MarkdownRenderer({
  content,
  className,
}: MarkdownRendererProps) {
  return (
    <div className={cn("markdown-body", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
});
