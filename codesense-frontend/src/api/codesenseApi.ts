import { apiRequest } from "./client";
import type { ChatResponse, IndexRepoRequest, RepositoryInfo } from "../types/api";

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

/*
 * Future endpoints plug in here without touching UI components, e.g.:
 *   deleteRepository(repoName) -> DELETE /api/repos/{repoName}
 *   reindexRepository(repoName) -> POST /api/repos/{repoName}/reindex
 *   getChatHistory(chatId) -> GET /api/chats/{chatId}/messages
 *   getCurrentUser() -> GET /api/auth/me
 */
