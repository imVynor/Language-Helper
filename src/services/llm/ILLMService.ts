/**
 * LLM Service Interface.
 *
 * Abstract interface for language model inference.
 * Supports two modes:
 *   1. analyzeUtterance() — legacy method used by LanguageCoachService
 *   2. generateCoachResponse() — new method used by ConversationManager MVP
 *
 * Both return structured JSON — never relies on parsing arbitrary text.
 */

import type {LLMResponse} from '../../types/conversation';
import type {ConversationContextData} from '../../types/conversation';
import type {ConversationHistoryMessage} from '../../core/conversation/ConversationTypes';

export interface CoachResponseResult {
  /** Raw text returned by the LLM (already valid JSON-shaped) */
  rawText: string;
}

export interface ILLMService {
  /**
   * Analyze a user's spoken utterance and return structured corrections
   * along with a natural conversational reply.
   */
  analyzeUtterance(params: {
    transcript: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<LLMResponse>;

  /**
   * Generate a structured coach response for the ConversationManager.
   *
   * The LLM receives the system prompt + conversation history + newest
   * transcript and must return a JSON string matching the CoachLLMResponse schema.
   */
  generateCoachResponse(params: {
    transcript: string;
    systemPrompt: string;
    history: ConversationHistoryMessage[];
  }): Promise<CoachResponseResult>;

  /**
   * Generate an opening line from the AI tutor to start a conversation.
   */
  generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string>;

  /**
   * Check whether the service is available and ready.
   */
  isReady(): boolean;

  /**
   * Initialize the service (load model, etc.).
   */
  initialize(): Promise<void>;

  /**
   * Clean up resources.
   */
  destroy(): void;
}
