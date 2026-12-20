import { useCallback, useMemo, useState } from "react";
import { indexLocalRepository, indexRepository } from "./api/codesenseApi";
import { ChatHeader } from "./components/ChatHeader";
import { ChatInput } from "./components/ChatInput";
import { DeleteRepoModal } from "./components/DeleteRepoModal";
import { ErrorBanner } from "./components/ErrorBanner";
import { MessageList } from "./components/MessageList";
import { Sidebar } from "./components/Sidebar";
import { useChatSession } from "./hooks/useChatSession";
import { useRepositories } from "./hooks/useRepositories";
import { useSidebarLayout } from "./hooks/useSidebarLayout";
import { useTheme } from "./hooks/useTheme";
import { getUnavailableReason } from "./lib/repository";
import type { RepositoryInfo } from "./types/api";

export default function App() {
  const {
    repositories,
    isLoading,
    loadError,
    refresh,
    dismissLoadError,
    deletingRepoName,
    deleteError,
    deleteRepository,
    dismissDeleteError,
  } = useRepositories();
  const { theme, toggleTheme } = useTheme();
  const {
    width: sidebarWidth,
    collapsed: sidebarCollapsed,
    isDesktop,
    isResizing: isResizingSidebar,
    startResize: startSidebarResize,
    adjustWidth: adjustSidebarWidth,
    collapseSidebar,
    expandSidebar,
  } = useSidebarLayout();
  const [selectedRepoName, setSelectedRepoName] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [repoPendingDelete, setRepoPendingDelete] = useState<RepositoryInfo | null>(null);

  // The active repository is derived on every render, so it can never point at
  // a repository that disappeared or stopped being READY after a refresh:
  // prefer the user's selection, otherwise fall back to the first READY repo.
  const selectedRepository = useMemo(
    () =>
      repositories.find(
        (repo) => repo.repoName === selectedRepoName && repo.status === "READY",
      ) ?? null,
    [repositories, selectedRepoName],
  );
  const fallbackRepository = useMemo(
    () => repositories.find((repo) => repo.status === "READY") ?? null,
    [repositories],
  );
  const activeRepository = selectedRepository ?? fallbackRepository;

  const activeRepoName =
    activeRepository?.status === "READY" ? activeRepository.repoName : null;
  const canChat = activeRepoName !== null;

  const {
    chatId,
    messages,
    isSending,
    error: chatError,
    canRetry,
    sendMessage,
    retryLastMessage,
    startNewChat,
    dismissError,
    sessions,
    isLoadingSessions,
    isLoadingMessages,
    historyError,
    selectSession,
    deleteSession,
    dismissHistoryError,
    reloadHistory,
  } = useChatSession(activeRepoName);

  const openSidebar = useCallback(() => setSidebarOpen(true), []);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const handleSelectRepo = useCallback((repo: RepositoryInfo) => {
    if (repo.status !== "READY") return;
    setSelectedRepoName(repo.repoName);
    setSidebarOpen(false);
  }, []);

  const handleNewChat = useCallback(() => {
    startNewChat();
    setSidebarOpen(false);
  }, [startNewChat]);

  const handleSelectSession = useCallback(
    (sessionChatId: string) => {
      selectSession(sessionChatId);
      setSidebarOpen(false);
    },
    [selectSession],
  );

  const handleDeleteSession = useCallback(
    (sessionChatId: string) => {
      void deleteSession(sessionChatId);
    },
    [deleteSession],
  );

  const handleRetryHistory = useCallback(() => {
    reloadHistory();
  }, [reloadHistory]);

  const handleRequestDeleteRepo = useCallback((repo: RepositoryInfo) => {
    setRepoPendingDelete(repo);
  }, []);

  const handleCancelDeleteRepo = useCallback(() => {
    if (deletingRepoName !== null) return;
    setRepoPendingDelete(null);
  }, [deletingRepoName]);

  const handleConfirmDeleteRepo = useCallback(async () => {
    if (!repoPendingDelete) return;
    const target = repoPendingDelete;
    const targetIndex = repositories.findIndex((repo) => repo.repoName === target.repoName);
    const orderedAfter =
      targetIndex >= 0
        ? [...repositories.slice(targetIndex + 1), ...repositories.slice(0, targetIndex)]
        : repositories;
    const nextReady =
      orderedAfter.find((repo) => repo.repoName !== target.repoName && repo.status === "READY") ??
      null;
    const wasActive = activeRepoName === target.repoName;
    const wasSelected = selectedRepoName === target.repoName;

    const succeeded = await deleteRepository(target.repoName);
    if (!succeeded) {
      setRepoPendingDelete(null);
      return;
    }

    if (wasActive) {
      // Select the next READY repo (its chat history loads automatically) or
      // reset to the empty state when no READY repositories remain.
      setSelectedRepoName(nextReady ? nextReady.repoName : null);
    } else if (wasSelected) {
      // The deleted repo was selected but not active (e.g. still indexing);
      // clear the stale selection so the active fallback stays in charge.
      setSelectedRepoName(null);
    }
    setRepoPendingDelete(null);
  }, [
    repoPendingDelete,
    repositories,
    activeRepoName,
    selectedRepoName,
    deleteRepository,
  ]);

  const handleIndexRepository = useCallback(
    async (githubUrl: string): Promise<RepositoryInfo> => {
      try {
        const repo = await indexRepository(githubUrl);
        await refresh();
        setSelectedRepoName(repo.repoName);
        setSidebarOpen(false);
        return repo;
      } catch (error) {
        // The backend persists a failed index as FAILED — refresh so the list
        // shows that state, then rethrow for the form's inline error message.
        void refresh();
        throw error;
      }
    },
    [refresh],
  );

  const handleIndexLocalRepository = useCallback(
    async (localPath: string, repoName?: string): Promise<RepositoryInfo> => {
      try {
        const repo = await indexLocalRepository(localPath, repoName);
        await refresh();
        setSelectedRepoName(repo.repoName);
        setSidebarOpen(false);
        return repo;
      } catch (error) {
        // Mirror the GitHub flow: refresh so failed attempts show up, then
        // rethrow for the form's inline error message.
        void refresh();
        throw error;
      }
    },
    [refresh],
  );

  const handleSend = useCallback(
    (message: string) => {
      void sendMessage(message);
    },
    [sendMessage],
  );

  const handleSelectPrompt = useCallback(
    (prompt: string) => {
      if (!canChat || isSending) return;
      void sendMessage(prompt);
    },
    [canChat, isSending, sendMessage],
  );

  const handleRetryChat = useCallback(() => {
    void retryLastMessage();
  }, [retryLastMessage]);

  const handleRetryRepositories = useCallback(() => {
    void refresh();
  }, [refresh]);

  const unavailableReason = activeRepository
    ? activeRepository.status === "READY"
      ? null
      : getUnavailableReason(activeRepository.status)
    : repositories.length === 0
      ? "Index a GitHub repository to start chatting."
      : "Select a READY repository to start chatting.";

  const isBackendOffline = loadError !== null && repositories.length === 0;
  const showChatBanner = chatError !== null;
  const showLoadBanner = loadError !== null;
  const showDeleteBanner = deleteError !== null;
  const isLoadingHistory = isLoadingSessions || isLoadingMessages;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        collapsed={sidebarCollapsed}
        isDesktop={isDesktop}
        width={sidebarWidth}
        isResizing={isResizingSidebar}
        onCollapse={collapseSidebar}
        onResizeStart={startSidebarResize}
        onResizeBy={adjustSidebarWidth}
        repositories={repositories}
        isLoadingRepositories={isLoading}
        loadError={loadError}
        onRetryLoad={handleRetryRepositories}
        selectedRepoName={activeRepoName}
        onSelectRepo={handleSelectRepo}
        onRequestDeleteRepo={handleRequestDeleteRepo}
        deletingRepoName={deletingRepoName}
        onIndex={handleIndexRepository}
        onIndexLocal={handleIndexLocalRepository}
        onNewChat={handleNewChat}
        sessions={sessions}
        activeChatId={chatId}
        isLoadingSessions={isLoadingSessions}
        historyError={historyError}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onRetryHistory={handleRetryHistory}
        onDismissHistoryError={dismissHistoryError}
      />

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-white bg-[radial-gradient(ellipse_65%_45%_at_50%_0%,rgba(99,102,241,0.07),transparent_70%)] dark:bg-zinc-950 dark:bg-[radial-gradient(ellipse_65%_45%_at_50%_0%,rgba(99,102,241,0.10),transparent_70%)]">
        <ChatHeader
          repository={activeRepository}
          chatId={chatId}
          theme={theme}
          onToggleTheme={toggleTheme}
          sidebarCollapsed={sidebarCollapsed}
          onExpandSidebar={expandSidebar}
          onOpenSidebar={openSidebar}
          onNewChat={handleNewChat}
        />

        {(showLoadBanner || showChatBanner || showDeleteBanner) && (
          <div className="mx-auto w-full max-w-3xl shrink-0 space-y-2 px-4 pt-3 sm:px-6">
            {showLoadBanner && loadError && (
              <ErrorBanner
                title={loadError.isNetworkError ? "Backend offline" : "Couldn't load repositories"}
                message={loadError.message}
                onDismiss={dismissLoadError}
                onRetry={handleRetryRepositories}
                retrying={isLoading}
              />
            )}
            {showChatBanner && chatError && (
              <ErrorBanner
                title={chatError.isNetworkError ? "Backend offline" : "Couldn't get an answer"}
                message={chatError.message}
                onDismiss={dismissError}
                onRetry={canRetry ? handleRetryChat : undefined}
                retrying={isSending}
              />
            )}
            {showDeleteBanner && deleteError && (
              <ErrorBanner
                title="Couldn't delete repository"
                message={deleteError.message}
                onDismiss={dismissDeleteError}
              />
            )}
          </div>
        )}

        <MessageList
          messages={messages}
          isSending={isSending}
          isLoadingHistory={isLoadingHistory}
          activeRepository={activeRepository}
          repositoryCount={repositories.length}
          isLoadingRepositories={isLoading}
          isBackendOffline={isBackendOffline}
          onSelectPrompt={handleSelectPrompt}
          onOpenSidebar={openSidebar}
        />

        <ChatInput
          key={chatId}
          onSend={handleSend}
          canChat={canChat}
          isSending={isSending}
          activeRepoName={activeRepoName}
          unavailableReason={unavailableReason}
        />
      </div>

      {repoPendingDelete && (
        <DeleteRepoModal
          repoName={repoPendingDelete.repoName}
          isDeleting={deletingRepoName !== null}
          onCancel={handleCancelDeleteRepo}
          onConfirm={handleConfirmDeleteRepo}
        />
      )}
    </div>
  );
}
