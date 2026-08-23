/**
 * Core types for the ConversationManager MVP.
 */

/** A single correction for a learner's utterance */
export interface StructuredCorrection {
  original: string;
  corrected: string;
  reason: string;
}

/** A vocabulary word to teach the learner */
export interface VocabularyWord {
  word: string;
  meaning: string;
}

/** Lightweight per-utterance score */
export interface ConversationScore {
  grammar: number;
  fluency: number;
}

/**
 * Structured response the LLM must return.
 * The LLM is instructed to return JSON matching this shape exactly.
 */
export interface CoachLLMResponse {
  /** The AI tutor's natural reply — speaks aloud via TTS */
  reply: string;
  /** English translation of the reply (optional) */
  translation?: string;
  /** Grammar/correction suggestions (max 3) */
  corrections: StructuredCorrection[];
  /** New vocabulary words to teach (max 2) */
  newWords: VocabularyWord[];
  /** Lightweight scores */
  score: ConversationScore;
}

/** A single message in the rolling conversation history */
export interface ConversationHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

/** The result produced by ConversationManager.processUtterance() */
export interface ProcessedUtteranceResult {
  /** The user's original transcript */
  transcript: string;
  /** The AI tutor's reply */
  reply: string;
  /** English translation of the reply (optional) */
  translation?: string;
  /** Corrections from the LLM */
  corrections: StructuredCorrection[];
  /** Vocabulary suggestions from the LLM */
  vocabulary: VocabularyWord[];
  /** Grammar / fluency scores */
  score: ConversationScore;
}
