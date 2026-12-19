import { useCallback, useEffect, useReducer, useRef } from "react";
import { toApiError, type ApiError } from "../api/client";
import { sendChatMessage } from "../api/codesenseApi";
import { createId } from "../lib/id";
import type { ChatMessage } from "../types/chat";

export interface ChatSessionState {
  /** Conversation id sent to the backend (Groq session memory key). */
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
  /** Generates a fresh chatId and clears the thread. */
  startNewChat: () => void;
  dismissError: () => void;
}

type ChatSessionAction =
  | { type: "request/start"; chatId: string; userMessage: ChatMessage | null }
  | { type: "request/success"; chatId: string; assistantMessage: ChatMessage }
  | { type: "request/failure"; chatId: string; question: string; error: ApiError }
  | { type: "error/dismiss" }
  | { type: "session/reset"; chatId: string };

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
    default:
      return state;
  }
}

const EMPTY_ANSWER_FALLBACK =
  "I couldn't produce an answer for that question. Try rephrasing it or asking something more specific.";

/**
 * Owns one conversation: its chatId, locally stored message thread, and
 * request lifecycle. Pass the active repository name (or null when none is
 * ready); switching repositories or calling `startNewChat` starts a fresh
 * session with a new chatId.
 *
 * Messages are intentionally stored as plain ChatMessage objects so loading
 * persisted history from PostgreSQL later is a drop-in reducer action.
 */
export function useChatSession(repoName: string | null): UseChatSessionResult {
  const [state, dispatch] = useReducer(chatSessionReducer, undefined, () => createSession());

  // Mirror chatId in a ref so callbacks always read the latest value synchronously.
  const chatIdRef = useRef(state.chatId);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const cancelInFlight = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
  }, []);

  const beginNewChat = useCallback(() => {
    cancelInFlight();
    const nextChatId = createId();
    chatIdRef.current = nextChatId;
    dispatch({ type: "session/reset", chatId: nextChatId });
  }, [cancelInFlight]);

  // A different repository is a different conversation.
  const previousRepoRef = useRef(repoName);
  useEffect(() => {
    if (previousRepoRef.current === repoName) return;
    previousRepoRef.current = repoName;
    beginNewChat();
  }, [repoName, beginNewChat]);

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
    [repoName],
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
  };
}
