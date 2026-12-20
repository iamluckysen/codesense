import { useCallback, useEffect, useRef, useState } from "react";
import { toApiError, type ApiError } from "../api/client";
import { deleteRepository as deleteRepositoryRequest, getRepositories } from "../api/codesenseApi";
import type { RepositoryInfo } from "../types/api";

export interface UseRepositoriesResult {
  repositories: RepositoryInfo[];
  /** True while a repository list request is in flight. */
  isLoading: boolean;
  /** Error from the most recent list request, if it failed. */
  loadError: ApiError | null;
  /** Re-fetches GET /api/repos. Never throws; errors surface via `loadError`. */
  refresh: () => Promise<void>;
  dismissLoadError: () => void;
  /** Repo currently being deleted, if any. */
  deletingRepoName: string | null;
  /** Error from the most recent delete request, if it failed. */
  deleteError: ApiError | null;
  /** Deletes a repository; resolves true on success, false on error (see `deleteError`). */
  deleteRepository: (repoName: string) => Promise<boolean>;
  dismissDeleteError: () => void;
}

/**
 * Owns the repository list and its loading/error state.
 * Future repository management actions (delete / re-index) belong here too.
 */
export function useRepositories(): UseRepositoriesResult {
  const [repositories, setRepositories] = useState<RepositoryInfo[]>([]);
  // Starts true because the initial fetch kicks off as soon as the app mounts.
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [deletingRepoName, setDeletingRepoName] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  // Monotonic id so an older, slower response can never overwrite a newer one.
  const requestIdRef = useRef(0);

  /**
   * Fetches the list without touching the loading flag up front — used for the
   * initial load, where `isLoading` is already true.
   */
  const fetchRepositories = useCallback(async (): Promise<void> => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    try {
      const data = await getRepositories();
      if (requestId !== requestIdRef.current) return;
      setRepositories(Array.isArray(data) ? data : []);
      setLoadError(null);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setLoadError(toApiError(error));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  /** Manual refresh (retry button, refresh icon, post-indexing reload). */
  const refresh = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    await fetchRepositories();
  }, [fetchRepositories]);

  const dismissLoadError = useCallback(() => {
    setLoadError(null);
  }, []);

  const deleteRepository = useCallback(async (repoName: string): Promise<boolean> => {
    setDeletingRepoName(repoName);
    setDeleteError(null);
    try {
      await deleteRepositoryRequest(repoName);
      setRepositories((previous) => previous.filter((repo) => repo.repoName !== repoName));
      return true;
    } catch (error) {
      setDeleteError(toApiError(error));
      return false;
    } finally {
      setDeletingRepoName((current) => (current === repoName ? null : current));
    }
  }, []);

  const dismissDeleteError = useCallback(() => {
    setDeleteError(null);
  }, []);

  useEffect(() => {
    // Initial data fetch on mount. `isLoading` already starts as true, and
    // state is only updated once the request settles (never synchronously).
    // oxlint-disable-next-line react/set-state-in-effect
    void fetchRepositories();
    return () => {
      // Invalidate any in-flight request when the consumer unmounts.
      requestIdRef.current += 1;
    };
  }, [fetchRepositories]);

  return {
    repositories,
    isLoading,
    loadError,
    refresh,
    dismissLoadError,
    deletingRepoName,
    deleteError,
    deleteRepository,
    dismissDeleteError,
  };
}
