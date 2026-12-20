/**
 * Centralized HTTP client for the CodeSense backend.
 *
 * Every request goes through `apiRequest`, which:
 *  - resolves paths against VITE_API_BASE_URL (fallback http://localhost:8080),
 *  - always sends cookies (`credentials: "include"`) for future OAuth2 sessions,
 *  - serializes JSON bodies and sets headers,
 *  - converts Spring Boot error payloads into readable `ApiError`s.
 */

const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

/** Base URL of the backend without a trailing slash. */
export const API_BASE_URL = RAW_BASE_URL.trim().replace(/\/+$/, "");

export type ApiErrorKind = "http" | "network" | "parse" | "aborted" | "unknown";

interface ApiErrorOptions {
  kind: ApiErrorKind;
  status?: number;
  statusText?: string;
  body?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP status code, or 0 for network / client-side failures. */
  readonly status: number;
  readonly statusText: string;
  /** Parsed Spring Boot error response, when available. */
  readonly body: unknown;

  constructor(message: string, options: ApiErrorOptions) {
    super(message);
    this.name = "ApiError";
    this.kind = options.kind;
    this.status = options.status ?? 0;
    this.statusText = options.statusText ?? "";
    this.body = options.body ?? null;
  }

  get isNetworkError(): boolean {
    return this.kind === "network";
  }

  get isAborted(): boolean {
    return this.kind === "aborted";
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body" | "headers"> {
  /**
   * Request payload. Plain objects/arrays are JSON-encoded; FormData, Blob,
   * URLSearchParams, ArrayBuffer, and strings are sent as-is.
   */
  body?: unknown;
  headers?: HeadersInit;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function isPassthroughBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

/**
 * Performs a request against the backend and returns the parsed JSON response.
 * Throws `ApiError` for HTTP, network, and parsing failures; aborted requests
 * re-throw the original AbortError so callers can ignore them silently.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, headers: headersInit, ...init } = options;

  const headers = new Headers(headersInit);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");

  let requestBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (isPassthroughBody(body)) {
      requestBody = body;
    } else {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      requestBody = JSON.stringify(body);
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...init,
      headers,
      body: requestBody,
      // Always included — required for future OAuth2 session cookies.
      credentials: "include",
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      `Couldn't reach the CodeSense backend at ${API_BASE_URL}. Make sure it is running, then try again.`,
      { kind: "network" },
    );
  }

  if (!response.ok) {
    const errorBody = await readErrorBody(response);
    throw new ApiError(extractErrorMessage(errorBody, response.status, response.statusText), {
      kind: "http",
      status: response.status,
      statusText: response.statusText,
      body: errorBody,
    });
  }

  // 204 No Content (and other empty bodies) have nothing to parse.
  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(
      "The backend returned an unexpected response format that couldn't be read.",
      { kind: "parse", status: response.status, statusText: response.statusText },
    );
  }
}

async function readErrorBody(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    if (!text.trim()) return null;

    const trimmed = text.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return JSON.parse(trimmed) as unknown;
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function truncate(value: string, maxLength = 400): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

/** Collects messages from Bean Validation style `errors` / `fieldErrors` arrays. */
function readValidationErrors(body: Record<string, unknown>): string | null {
  for (const key of ["errors", "fieldErrors", "violations"]) {
    const entries = body[key];
    if (!Array.isArray(entries)) continue;

    const parts: string[] = [];
    for (const entry of entries) {
      if (typeof entry === "string" && entry.trim()) {
        parts.push(entry.trim());
      } else if (isRecord(entry)) {
        const field = readNonEmptyString(entry.field) ?? readNonEmptyString(entry.propertyPath);
        const text = readNonEmptyString(entry.defaultMessage) ?? readNonEmptyString(entry.message);
        if (text) parts.push(field ? `${field}: ${text}` : text);
      }
    }
    if (parts.length > 0) return parts.join(" · ");
  }
  return null;
}

/**
 * Extracts a human-readable message from a Spring Boot error response.
 * Supports the default error attributes payload, RFC 7807 ProblemDetail,
 * validation error arrays, and plain-text/HTML fallbacks.
 */
export function extractErrorMessage(body: unknown, status?: number, statusText?: string): string {
  if (typeof body === "string" && body.trim()) {
    const trimmed = body.trim();
    // Don't dump raw HTML error pages (proxies / servlet containers) into the UI.
    if (!/^<(!doctype|html|head|body)/i.test(trimmed)) {
      return truncate(trimmed);
    }
  }

  if (isRecord(body)) {
    // Default Spring Boot error body: { message, error, status, path, ... }
    // ProblemDetail (RFC 7807): { title, status, detail, instance, ... }
    const direct =
      readNonEmptyString(body.message) ??
      readNonEmptyString(body.detail) ??
      readNonEmptyString(body.errorMessage) ??
      readNonEmptyString(body.exception);
    if (direct) return truncate(direct);

    const validationMessage = readValidationErrors(body);
    if (validationMessage) return truncate(validationMessage);
  }

  if (status === 400) return "The request was rejected by the backend (HTTP 400 Bad Request).";
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to perform this action.";
  if (status === 404) return "The requested resource was not found on the backend (HTTP 404).";
  if (status === 409) return "That request conflicts with the current state of the backend (HTTP 409).";
  if (status === 413) return "That repository is too large for the backend to accept (HTTP 413).";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status && status >= 500) {
    return `The backend reported an internal error (HTTP ${status}). Check the backend logs for the underlying cause.`;
  }

  if (isRecord(body)) {
    const fallback = readNonEmptyString(body.title) ?? readNonEmptyString(body.error);
    if (fallback) return truncate(fallback);
  }

  if (statusText) return `Request failed: ${statusText}${status ? ` (HTTP ${status})` : ""}.`;
  if (status) return `Request failed with HTTP ${status}.`;
  return "The request failed for an unknown reason.";
}

/** Normalizes any thrown value into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAbortError(error)) {
    return new ApiError("The request was cancelled.", { kind: "aborted" });
  }
  return new ApiError(error instanceof Error && error.message ? error.message : "An unexpected error occurred.", {
    kind: "unknown",
  });
}
