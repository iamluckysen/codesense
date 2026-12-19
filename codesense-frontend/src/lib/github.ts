export interface ParsedRepoUrl {
  owner: string;
  repo: string;
  /** Canonical URL sent to the backend: https://github.com/owner/repo */
  normalizedUrl: string;
}

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const REPO_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Validates a public GitHub repository URL of the form
 * https://github.com/owner/repo (optional .git suffix / trailing slash).
 * Returns null when the URL is not a repository root URL.
 */
export function parseGitHubRepoUrl(value: string): ParsedRepoUrl | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "github.com" && hostname !== "www.github.com") return null;
  if (parsed.port || parsed.search || parsed.hash) return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length !== 2) return null;

  const [owner, rawRepo] = segments;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!OWNER_PATTERN.test(owner) || !REPO_PATTERN.test(repo) || repo === "." || repo === "..") {
    return null;
  }

  return {
    owner,
    repo,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
  };
}

export type RepoUrlValidation =
  | { valid: true; value: ParsedRepoUrl }
  | { valid: false; message: string };

/** Form-friendly validation with a specific message for each failure mode. */
export function validateGitHubRepoUrl(value: string): RepoUrlValidation {
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, message: "Enter a GitHub repository URL to index." };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      message: "The URL must start with https://github.com/owner/repo.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      message: "That doesn't look like a valid URL. Use https://github.com/owner/repo.",
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "github.com" && hostname !== "www.github.com") {
    return { valid: false, message: "Only public github.com repositories are supported." };
  }
  if (parsed.protocol !== "https:") {
    return { valid: false, message: "Use the https:// URL of the repository." };
  }
  if (parsed.search || parsed.hash || parsed.port) {
    return { valid: false, message: "Remove query strings, ports, and anchors from the repository URL." };
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length > 2) {
    return {
      valid: false,
      message: "Use the repository root URL, without subpaths like /tree, /blob, or /issues.",
    };
  }

  const result = parseGitHubRepoUrl(trimmed);
  if (!result) {
    return {
      valid: false,
      message: "Use the format https://github.com/owner/repo with a valid owner and repository name.",
    };
  }
  return { valid: true, value: result };
}

/** "owner/repo" label for a stored GitHub URL, falling back to the raw value. */
export function formatRepoSlug(githubUrl: string): string {
  const parsed = parseGitHubRepoUrl(githubUrl);
  if (parsed) return `${parsed.owner}/${parsed.repo}`;
  return githubUrl.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\/$/, "");
}

/** Only allow http(s) GitHub links to be rendered as anchors. */
export function toSafeGithubHref(githubUrl: string): string | null {
  try {
    const parsed = new URL(githubUrl);
    const hostname = parsed.hostname.toLowerCase();
    if (parsed.protocol === "https:" && (hostname === "github.com" || hostname === "www.github.com")) {
      return parsed.toString();
    }
  } catch {
    // Invalid URL — fall through.
  }
  return null;
}
