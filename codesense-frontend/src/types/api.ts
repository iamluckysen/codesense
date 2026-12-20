/**
 * Contracts for the CodeSense Spring Boot backend.
 * Keep these in sync with the backend DTOs / entities.
 */

export type RepositoryStatus = "INDEXING" | "READY" | "FAILED";

export interface RepositoryInfo {
  id: number;
  repoName: string;
  githubUrl: string;
  status: RepositoryStatus;
  /** ISO LocalDateTime string, e.g. "2026-12-19T10:15:30.123" */
  indexedAt: string;
}

export interface IndexRepoRequest {
  githubUrl: string;
}

export interface IndexLocalRepoRequest {
  localPath: string;
  repoName: string;
}

export interface ChatResponse {
  repoName: string;
  chatId: string;
  /** Markdown string that cites file paths from the indexed repository. */
  answer: string;
}

export interface ChatSession {
  chatId: string;
  repoName: string;
  title: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageResponse {
  role: "user" | "assistant";
  content: string;
}
