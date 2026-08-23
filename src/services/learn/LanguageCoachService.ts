/**
 * LanguageCoachService Interface.
 *
 * Orchestrates the conversation pipeline:
 *
 * Microphone → SpeechRecognition → LanguageCoachService → LLM → Corrections → Store → TTS
 *
 * This is the central coordinator that ties all AI services together.
 */

import type {LLMResponse, Message, ConversationContextData} from '../../types/conversation';

export interface ConversationPipelineResult {
  userMessage: Message;
  llmResponse: LLMResponse;
  assistantMessage: Message;
}

export interface ILanguageCoachService {
  /**
   * Process a finalized user utterance through the full pipeline:
   * 1. Send to LLM for correction + reply generation
   * 2. Store results
   * 3. Update learning engine
   * 4. Return structured result
   */
  processUtterance(params: {
    transcript: string;
    conversationId: string;
    userId: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<ConversationPipelineResult>;

  /**
   * Generate a conversation opening.
   */
  generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string>;

  /**
   * Get the current conversation context for the LLM.
   */
  buildContext(
    conversationId: string,
    userId: string,
    targetLanguage: string,
    nativeLanguage: string,
    proficiency: string,
  ): Promise<ConversationContextData>;
}
