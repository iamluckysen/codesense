export type ChatRole = "user" | "assistant";

/**
 * UI-level chat message. The shape is intentionally flat and JSON-serializable
 * so persisted history from PostgreSQL can be mapped onto it without changes
 * to the chat components.
 */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  /** ISO-8601 timestamp. */
  timestamp: string;
}

export interface StarterPrompt {
  title: string;
  description: string;
}
