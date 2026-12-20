import { apiRequest } from "./client";
import type {
  ChatMessageResponse,
  ChatResponse,
  ChatSession,
  IndexRepoRequest,
  RepositoryInfo,
} from "../types/api";

export type { ChatMessageResponse, ChatSession };

/**
 * Service layer for the CodeSense backend.
 * UI code only talks to these functions — never to fetch directly.
 */

/** GET /api/repos — all repositories known to the backend. */
export function getRepositories(): Promise<RepositoryInfo[]> {
  return apiRequest<RepositoryInfo[]>("/api/repos", { method: "GET" });
}

/**
 * POST /api/repos/index — downloads, chunks, and embeds a GitHub repo.
 * This call is synchronous and can take 10–60+ seconds.
 */
export function indexRepository(githubUrl: string): Promise<RepositoryInfo> {
  const payload: IndexRepoRequest = { githubUrl };
  return apiRequest<RepositoryInfo>("/api/repos/index", {
    method: "POST",
    body: payload,
  });
}

/**
 * GET /api/chat?repoName=&question=&chatId=
 *
 * Kept isolated on purpose: if the backend later switches /api/chat to POST
 * (or streaming), only this function needs to change.
 */
export function sendChatMessage(
  repoName: string,
  question: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const params = new URLSearchParams({
    repoName,
    question,
    chatId,
  });
  return apiRequest<ChatResponse>(`/api/chat?${params.toString()}`, {
    method: "GET",
    signal,
  });
}

/** GET /api/chat/sessions?repoName= — persisted chat sessions, newest first. */
export function getChatSessions(repoName: string): Promise<ChatSession[]> {
  return apiRequest<ChatSession[]>(
    `/api/chat/sessions?repoName=${encodeURIComponent(repoName)}`,
    { method: "GET" },
  );
}

/** GET /api/chat/sessions/{chatId}/messages — full conversation history. */
export function getSessionMessages(chatId: string): Promise<ChatMessageResponse[]> {
  return apiRequest<ChatMessageResponse[]>(
    `/api/chat/sessions/${encodeURIComponent(chatId)}/messages`,
    { method: "GET" },
  );
}

/** DELETE /api/chat/sessions/{chatId} — removes a saved session and its messages. */
export function deleteChatSession(chatId: string): Promise<void> {
  return apiRequest<void>(`/api/chat/sessions/${encodeURIComponent(chatId)}`, {
    method: "DELETE",
  }).then(() => undefined);
}
