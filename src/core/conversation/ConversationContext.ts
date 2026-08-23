/**
 * ConversationContext — manages rolling conversation history.
 *
 * Stores the latest N messages (default 15) as a ring buffer.
 * Used by ConversationManager to provide context to the LLM.
 */

import type {ConversationHistoryMessage} from './ConversationTypes';

const MAX_HISTORY = 15;

export class ConversationContext {
  private messages: ConversationHistoryMessage[] = [];
  private maxSize: number;

  constructor(maxSize: number = MAX_HISTORY) {
    this.maxSize = maxSize;
  }

  /** Add a user message to the history (trims oldest if over limit) */
  addUserMessage(text: string): void {
    this.messages.push({
      role: 'user',
      text,
      timestamp: Date.now(),
    });
    this.trim();
  }

  /** Add an assistant message to the history (trims oldest if over limit) */
  addAssistantMessage(text: string): void {
    this.messages.push({
      role: 'assistant',
      text,
      timestamp: Date.now(),
    });
    this.trim();
  }

  /** Get all history messages (without the system prefix) */
  getMessages(): ConversationHistoryMessage[] {
    return [...this.messages];
  }

  /** Build the full prompt array: system prefix + last N messages */
  buildPrompt(): ConversationHistoryMessage[] {
    return [...this.messages];
  }

  /** Clear all history */
  reset(): void {
    this.messages = [];
  }

  /** Trim oldest messages when over the limit */
  private trim(): void {
    if (this.messages.length > this.maxSize) {
      this.messages = this.messages.slice(this.messages.length - this.maxSize);
    }
  }

  /** Number of messages stored */
  get size(): number {
    return this.messages.length;
  }
}
