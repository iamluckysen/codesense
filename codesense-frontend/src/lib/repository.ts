import type { RepositoryStatus } from "../types/api";

/** Short explanation when a repository cannot be chatted with yet. */
export function getUnavailableReason(status: RepositoryStatus): string | null {
  switch (status) {
    case "READY":
      return null;
    case "INDEXING":
      return "Indexing is still in progress. Chat becomes available once indexing finishes.";
    case "FAILED":
      return "Indexing failed for this repository. Re-index it from the form above to chat with it.";
    default:
      return "This repository isn't ready to chat with yet.";
  }
}

/** Compact second line for a disabled repository row. */
export function getUnavailableSummary(status: RepositoryStatus): string {
  switch (status) {
    case "INDEXING":
      return "Indexing in progress · chat unavailable";
    case "FAILED":
      return "Indexing failed · re-index to chat";
    default:
      return "Chat unavailable";
  }
}
