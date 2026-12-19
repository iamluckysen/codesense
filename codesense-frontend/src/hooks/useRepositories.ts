import { useCallback, useEffect, useRef, useState } from "react";
import { toApiError, type ApiError } from "../api/client";
import { getRepositories } from "../api/codesenseApi";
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

  return { repositories, isLoading, loadError, refresh, dismissLoadError };
}
