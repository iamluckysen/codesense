import { useCallback, useMemo, useState } from "react";
import { indexRepository } from "./api/codesenseApi";
import { ChatHeader } from "./components/ChatHeader";
import { ChatInput } from "./components/ChatInput";
import { ErrorBanner } from "./components/ErrorBanner";
import { MessageList } from "./components/MessageList";
import { Sidebar } from "./components/Sidebar";
import { useChatSession } from "./hooks/useChatSession";
import { useRepositories } from "./hooks/useRepositories";
import { getUnavailableReason } from "./lib/repository";
import type { RepositoryInfo } from "./types/api";

export default function App() {
  const { repositories, isLoading, loadError, refresh, dismissLoadError } = useRepositories();
  const [selectedRepoName, setSelectedRepoName] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  return (
    <div className="flex h-screen w-full overflow-hidden bg-zinc-950 text-zinc-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        repositories={repositories}
        isLoadingRepositories={isLoading}
        loadError={loadError}
        onRetryLoad={handleRetryRepositories}
        selectedRepoName={activeRepoName}
        onSelectRepo={handleSelectRepo}
        onIndex={handleIndexRepository}
        onNewChat={handleNewChat}
      />

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-zinc-950 bg-[radial-gradient(ellipse_65%_45%_at_50%_0%,rgba(99,102,241,0.10),transparent_70%)]">
        <ChatHeader
          repository={activeRepository}
          chatId={chatId}
          onOpenSidebar={openSidebar}
          onNewChat={handleNewChat}
        />

        {(showLoadBanner || showChatBanner) && (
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
          </div>
        )}

        <MessageList
          messages={messages}
          isSending={isSending}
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
    </div>
  );
}
