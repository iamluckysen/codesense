import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { toApiError, type ApiError } from "../api/client";
import {
  deleteChatSession,
  getChatSessions,
  getSessionMessages,
  sendChatMessage,
} from "../api/codesenseApi";
import { createId } from "../lib/id";
import type { ChatMessage } from "../types/chat";
import type { ChatMessageResponse, ChatSession } from "../types/api";

export interface ChatSessionState {
  /** Conversation id sent to the backend (chat memory key). */
  chatId: string;
  messages: ChatMessage[];
  isSending: boolean;
  error: ApiError | null;
  lastFailedQuestion: string | null;
}

export interface UseChatSessionResult {
  chatId: string;
  messages: ChatMessage[];
  isSending: boolean;
  error: ApiError | null;
  /** True when the last failed question can be retried. */
  canRetry: boolean;
  sendMessage: (question: string) => Promise<void>;
  retryLastMessage: () => Promise<void>;
  /** Generates a fresh draft chatId and clears the thread (no backend call). */
  startNewChat: () => void;
  dismissError: () => void;

  /** Persisted sessions for the active repository, most recently updated first. */
  sessions: ChatSession[];
  isLoadingSessions: boolean;
  isLoadingMessages: boolean;
  historyError: ApiError | null;
  /** Loads a saved session's messages into the conversation view. */
  selectSession: (chatId: string) => void;
  /** Deletes a saved session; if active, moves to the next session or a fresh chat. */
  deleteSession: (chatId: string) => Promise<void>;
  dismissHistoryError: () => void;
  /** Retries loading the active repository's chat history. */
  reloadHistory: () => void;
}

type ChatSessionAction =
  | { type: "request/start"; chatId: string; userMessage: ChatMessage | null }
  | { type: "request/success"; chatId: string; assistantMessage: ChatMessage }
  | { type: "request/failure"; chatId: string; question: string; error: ApiError }
  | { type: "error/dismiss" }
  | { type: "session/reset"; chatId: string }
  | { type: "history/replace"; chatId: string; messages: ChatMessage[] };

function createSession(chatId: string = createId()): ChatSessionState {
  return {
    chatId,
    messages: [],
    isSending: false,
    error: null,
    lastFailedQuestion: null,
  };
}

function chatSessionReducer(state: ChatSessionState, action: ChatSessionAction): ChatSessionState {
  switch (action.type) {
    case "request/start": {
      if (action.chatId !== state.chatId) return state;
      return {
        ...state,
        messages: action.userMessage ? [...state.messages, action.userMessage] : state.messages,
        isSending: true,
        error: null,
        lastFailedQuestion: null,
      };
    }
    case "request/success": {
      if (action.chatId !== state.chatId) return state;
      return {
        ...state,
        messages: [...state.messages, action.assistantMessage],
        isSending: false,
        error: null,
        lastFailedQuestion: null,
      };
    }
    case "request/failure": {
      if (action.chatId !== state.chatId) return state;
      return {
        ...state,
        isSending: false,
        error: action.error,
        lastFailedQuestion: action.question,
      };
    }
    case "error/dismiss":
      return { ...state, error: null, lastFailedQuestion: null };
    case "session/reset":
      return createSession(action.chatId);
    case "history/replace": {
      if (action.chatId !== state.chatId) return state;
      return {
        ...state,
        messages: action.messages,
        isSending: false,
        error: null,
        lastFailedQuestion: null,
      };
    }
    default:
      return state;
  }
}

const EMPTY_ANSWER_FALLBACK =
  "I couldn't produce an answer for that question. Try rephrasing it or asking something more specific.";

/** Maps persisted backend messages onto UI ChatMessage objects. */
function mapHistoryMessages(raw: ChatMessageResponse[]): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item.content !== "string") continue;
    if (item.role !== "user" && item.role !== "assistant") continue;
    messages.push({
      id: createId(),
      role: item.role,
      content: item.content,
      // Persisted messages don't carry per-message timestamps.
      timestamp: "",
    });
  }
  return messages;
}

/**
 * Owns one conversation plus the selected repository's persisted chat history:
 * chatId, message thread, session list, loading states, and request lifecycle.
 * Switching repositories loads the repo's sessions and auto-selects the most
 * recent one (or starts a clean draft when the repo has no history).
 */
export function useChatSession(repoName: string | null): UseChatSessionResult {
  const [state, dispatch] = useReducer(chatSessionReducer, undefined, () => createSession());

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [historyError, setHistoryError] = useState<ApiError | null>(null);

  // Mirror latest values in refs so async callbacks stay race-safe.
  const chatIdRef = useRef(state.chatId);
  const repoRef = useRef(repoName);
  const sessionsRef = useRef<ChatSession[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  // Monotonic sequence guards against out-of-order responses.
  const sessionListSeqRef = useRef(0);
  const messageLoadSeqRef = useRef(0);
  // Bumped whenever the user changes conversation context (new chat, select,
  // send, repo switch) so a slow initial history fetch can't hijack the view.
  const conversationEpochRef = useRef(0);

  const applySessions = useCallback((next: ChatSession[]) => {
    sessionsRef.current = next;
    setSessions(next);
  }, []);

  const cancelInFlight = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
  }, []);

  const resetConversation = useCallback((nextChatId: string) => {
    chatIdRef.current = nextChatId;
    dispatch({ type: "session/reset", chatId: nextChatId });
  }, []);

  const loadSessionMessages = useCallback(async (chatId: string): Promise<void> => {
    const seq = ++messageLoadSeqRef.current;
    setIsLoadingMessages(true);
    try {
      const raw = await getSessionMessages(chatId);
      if (seq !== messageLoadSeqRef.current || chatIdRef.current !== chatId) return;
      const messages = mapHistoryMessages(Array.isArray(raw) ? raw : []);
      dispatch({ type: "history/replace", chatId, messages });
      setHistoryError(null);
    } catch (error) {
      if (seq !== messageLoadSeqRef.current) return;
      setHistoryError(toApiError(error));
    } finally {
      if (seq === messageLoadSeqRef.current) setIsLoadingMessages(false);
    }
  }, []);

  const openSession = useCallback(
    (session: ChatSession) => {
      cancelInFlight();
      conversationEpochRef.current += 1;
      setHistoryError(null);
      resetConversation(session.chatId);
      void loadSessionMessages(session.chatId);
    },
    [cancelInFlight, loadSessionMessages, resetConversation],
  );

  const loadRepoHistory = useCallback(
    async (repo: string): Promise<void> => {
      const listSeq = ++sessionListSeqRef.current;
      const epochAtStart = conversationEpochRef.current;
      setIsLoadingSessions(true);
      setHistoryError(null);
      try {
        const raw = await getChatSessions(repo);
        if (listSeq !== sessionListSeqRef.current || repoRef.current !== repo) return;
        const list = Array.isArray(raw) ? raw : [];
        applySessions(list);
        setIsLoadingSessions(false);

        // If the user already started typing/sending or switched chats while
        // the list was loading, keep their current conversation untouched.
        if (epochAtStart !== conversationEpochRef.current) return;
        if (list.length === 0) return;

        openSession(list[0]);
      } catch (error) {
        if (listSeq !== sessionListSeqRef.current || repoRef.current !== repo) return;
        setIsLoadingSessions(false);
        setHistoryError(toApiError(error));
      }
    },
    [applySessions, openSession],
  );

  const refreshSessions = useCallback(
    async (repo: string): Promise<void> => {
      const listSeq = ++sessionListSeqRef.current;
      try {
        const raw = await getChatSessions(repo);
        if (listSeq !== sessionListSeqRef.current || repoRef.current !== repo) return;
        applySessions(Array.isArray(raw) ? raw : []);
      } catch {
        if (listSeq !== sessionListSeqRef.current || repoRef.current !== repo) return;
        // The chat itself succeeded; keep the existing sidebar list on refresh failures.
      } finally {
        if (listSeq === sessionListSeqRef.current) setIsLoadingSessions(false);
      }
    },
    [applySessions],
  );

  const beginNewChat = useCallback(() => {
    cancelInFlight();
    conversationEpochRef.current += 1;
    messageLoadSeqRef.current += 1;
    setIsLoadingMessages(false);
    setHistoryError(null);
    resetConversation(createId());
  }, [cancelInFlight, resetConversation]);

  // A different repository is a different conversation + history list.
  const previousRepoRef = useRef<string | null>(null);
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (previousRepoRef.current === repoName) return;
    previousRepoRef.current = repoName;
    repoRef.current = repoName;

    cancelInFlight();
    conversationEpochRef.current += 1;
    messageLoadSeqRef.current += 1;
    sessionListSeqRef.current += 1;
    setIsLoadingSessions(false);
    setIsLoadingMessages(false);
    setHistoryError(null);
    applySessions([]);
    resetConversation(createId());

    if (repoName) {
      void loadRepoHistory(repoName);
    }
  }, [repoName, cancelInFlight, applySessions, resetConversation, loadRepoHistory]);
  /* oxlint-enable react/set-state-in-effect */

  // Abort any in-flight request on unmount.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      abortRef.current = null;
    },
    [],
  );

  const runCompletion = useCallback(
    async (question: string, appendUserMessage: boolean): Promise<void> => {
      const trimmed = question.trim();
      const activeRepo = repoName;
      if (!trimmed || !activeRepo || inFlightRef.current) return;

      // A question makes the current chat the user's own conversation.
      conversationEpochRef.current += 1;

      const chatId = chatIdRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      const userMessage: ChatMessage | null = appendUserMessage
        ? { id: createId(), role: "user", content: trimmed, timestamp: new Date().toISOString() }
        : null;

      dispatch({ type: "request/start", chatId, userMessage });

      try {
        const response = await sendChatMessage(activeRepo, trimmed, chatId, controller.signal);

        const answer =
          typeof response.answer === "string" && response.answer.trim()
            ? response.answer
            : EMPTY_ANSWER_FALLBACK;
        const assistantMessage: ChatMessage = {
          id: createId(),
          role: "assistant",
          content: answer,
          timestamp: new Date().toISOString(),
        };

        dispatch({ type: "request/success", chatId, assistantMessage });
        // Backend persists/touches the session row on each message; refresh so
        // new chats appear at the top and updated chats bump up.
        if (repoRef.current === activeRepo) {
          void refreshSessions(activeRepo);
        }
      } catch (error) {
        // Requests aborted by New Chat / repo switch / unmount are ignored;
        // the reducer also drops results whose chatId no longer matches.
        if (controller.signal.aborted) return;
        dispatch({ type: "request/failure", chatId, question: trimmed, error: toApiError(error) });
      } finally {
        // Only clear the flags if this is still the active request.
        if (abortRef.current === controller) {
          abortRef.current = null;
          inFlightRef.current = false;
        }
      }
    },
    [repoName, refreshSessions],
  );

  const sendMessage = useCallback(
    (question: string): Promise<void> => runCompletion(question, true),
    [runCompletion],
  );

  const lastFailedQuestion = state.lastFailedQuestion;
  const retryLastMessage = useCallback((): Promise<void> => {
    if (!lastFailedQuestion) return Promise.resolve();
    return runCompletion(lastFailedQuestion, false);
  }, [lastFailedQuestion, runCompletion]);

  const dismissError = useCallback(() => {
    dispatch({ type: "error/dismiss" });
  }, []);

  const selectSession = useCallback(
    (chatId: string) => {
      const session = sessionsRef.current.find((item) => item.chatId === chatId);
      if (!session) return;
      openSession(session);
    },
    [openSession],
  );

  const deleteSession = useCallback(
    async (chatId: string): Promise<void> => {
      const activeRepo = repoRef.current;
      if (!activeRepo) return;

      try {
        await deleteChatSession(chatId);
      } catch (error) {
        setHistoryError(toApiError(error));
        return;
      }

      // Invalidate any in-flight list refresh from before the delete.
      sessionListSeqRef.current += 1;
      setIsLoadingSessions(false);
      const remaining = sessionsRef.current.filter((item) => item.chatId !== chatId);
      applySessions(remaining);
      setHistoryError(null);

      // Only switch conversations if the deleted session was the active one.
      if (chatIdRef.current !== chatId) return;

      cancelInFlight();
      conversationEpochRef.current += 1;
      if (remaining.length > 0) {
        openSession(remaining[0]);
      } else {
        messageLoadSeqRef.current += 1;
        setIsLoadingMessages(false);
        resetConversation(createId());
      }
    },
    [applySessions, cancelInFlight, openSession, resetConversation],
  );

  const dismissHistoryError = useCallback(() => {
    setHistoryError(null);
  }, []);

  const reloadHistory = useCallback(() => {
    const repo = repoRef.current;
    if (!repo) return;
    void loadRepoHistory(repo);
  }, [loadRepoHistory]);

  return {
    chatId: state.chatId,
    messages: state.messages,
    isSending: state.isSending,
    error: state.error,
    canRetry: lastFailedQuestion !== null && repoName !== null,
    sendMessage,
    retryLastMessage,
    startNewChat: beginNewChat,
    dismissError,
    sessions,
    isLoadingSessions,
    isLoadingMessages,
    historyError,
    selectSession,
    deleteSession,
    dismissHistoryError,
    reloadHistory,
  };
}
