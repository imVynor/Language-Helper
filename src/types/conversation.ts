/**
 * Conversation-related type definitions.
 */

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  originalText: string;
  correctedText?: string;
  translatedText?: string;
  timestamp: number;
}

export interface ErrorCorrection {
  original: string;
  replacement: string;
  type: 'grammar' | 'vocabulary' | 'word_order' | 'naturalness';
  explanation: string;
  nativeLanguageExplanation?: string;
}

export interface LLMResponse {
  correctedText: string;
  hasErrors: boolean;
  errors: ErrorCorrection[];
  naturalAlternative?: string;
  assistantReply: string;
  translation?: string;
}

export interface ConversationTopic {
  id: string;
  label: string;
  icon: string;
}

export const DEFAULT_TOPICS: ConversationTopic[] = [
  {id: 'my-day', label: 'My Day', icon: '☀️'},
  {id: 'family', label: 'Family', icon: '👨‍👩‍👧‍👦'},
  {id: 'food', label: 'Food', icon: '🍽️'},
  {id: 'travel', label: 'Travel', icon: '✈️'},
  {id: 'work', label: 'Work', icon: '💼'},
  {id: 'shopping', label: 'Shopping', icon: '🛍️'},
  {id: 'movies', label: 'Movies', icon: '🎬'},
  {id: 'free', label: 'Free Conversation', icon: '💬'},
];

export type MicState =
  | 'idle'
  | 'loading'
  | 'listening'
  | 'processing'
  | 'ai_speaking'
  | 'error';

export interface ConversationContextData {
  recentMessages: Message[];
  currentTopic: string;
  proficiency: string;
  targetLanguage: string;
  nativeLanguage: string;
  topWeaknesses: string[];
}
