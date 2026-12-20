import { apiRequest } from "./client";
import type {
  ChatMessageResponse,
  ChatResponse,
  ChatSession,
  IndexLocalRepoRequest,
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
 * POST /api/repos/index-local — reads, chunks, and embeds a folder on the
 * backend machine directly. `repoName` is optional; an empty string lets the
 * backend derive the name from the folder.
 */
export function indexLocalRepository(
  localPath: string,
  repoName?: string,
): Promise<RepositoryInfo> {
  const payload: IndexLocalRepoRequest = {
    localPath: localPath.trim(),
    repoName: repoName?.trim() || "",
  };
  return apiRequest<RepositoryInfo>("/api/repos/index-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
  });
}

/**
 * POST /api/chat — asks a question about an indexed repository.
 * The chatId is the backend's conversation-memory key.
 */
export function sendChatMessage(
  repoName: string,
  question: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  return apiRequest<ChatResponse>("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { repoName, question, chatId },
    signal,
  });
}

/**
 * DELETE /api/repos/{repoName} — permanently removes a repository along with
 * its indexed chunks and saved chat history. Backend responds with 204.
 */
export function deleteRepository(repoName: string): Promise<void> {
  return apiRequest<void>(`/api/repos/${encodeURIComponent(repoName)}`, {
    method: "DELETE",
  }).then(() => undefined);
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
