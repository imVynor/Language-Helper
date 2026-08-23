/**
 * Conversation store — manages the active conversation state.
 */

import {create} from 'zustand';
import type {Message, MicState, ErrorCorrection} from '../types/conversation';
import type {StructuredCorrection, VocabularyWord, ConversationScore} from '../core/conversation/ConversationTypes';
import {logger} from '../utils/logger';

const TAG = 'ConversationStore';

interface ConversationState {
  messages: Message[];
  micState: MicState;
  partialTranscript: string;
  currentTopic: string;
  conversationId: string | null;

  /** Legacy correction card (from LanguageCoachService) */
  latestCorrection: {
    originalText: string;
    correctedText: string;
    hasErrors: boolean;
    errors: ErrorCorrection[];
  } | null;

  /** MVP structured corrections from ConversationManager */
  structuredCorrections: StructuredCorrection[];
  vocabulary: VocabularyWord[];
  conversationScore: ConversationScore | null;

  isProcessing: boolean;

  addMessage: (message: Message) => void;
  setMicState: (state: MicState) => void;
  setPartialTranscript: (text: string) => void;
  setCurrentTopic: (topic: string) => void;
  setConversationId: (id: string) => void;
  setLatestCorrection: (correction: {
    originalText: string;
    correctedText: string;
    hasErrors: boolean;
    errors: ErrorCorrection[];
  } | null) => void;
  setStructuredCorrections: (corrections: StructuredCorrection[]) => void;
  setVocabulary: (vocab: VocabularyWord[]) => void;
  setConversationScore: (score: ConversationScore | null) => void;
  setIsProcessing: (processing: boolean) => void;
  addAssistantReply: (reply: string) => void;
  reset: () => void;
}

export const useConversationStore = create<ConversationState>((set) => ({
  messages: [],
  micState: 'idle',
  partialTranscript: '',
  currentTopic: 'free',
  conversationId: null,
  latestCorrection: null,
  structuredCorrections: [],
  vocabulary: [],
  conversationScore: null,
  isProcessing: false,

  addMessage: (message: Message) => {
    set(state => {
      const before = state.messages.length;
      const after = before + 1;
      logger.info(TAG, `message added role=${message.role} id=${message.id.substring(0, 8)} before=${before} after=${after}`);
      return {
        messages: [...state.messages, message],
      };
    });
  },

  setMicState: (state: MicState) => {
    set({micState: state});
  },

  setPartialTranscript: (text: string) => {
    set({partialTranscript: text});
  },

  setCurrentTopic: (topic: string) => {
    set({currentTopic: topic});
  },

  setConversationId: (id: string) => {
    set({conversationId: id});
  },

  setLatestCorrection: (correction) => {
    set({latestCorrection: correction});
  },

  setStructuredCorrections: (corrections: StructuredCorrection[]) => {
    set({structuredCorrections: corrections});
  },

  setVocabulary: (vocab: VocabularyWord[]) => {
    set({vocabulary: vocab});
  },

  setConversationScore: (score: ConversationScore | null) => {
    set({conversationScore: score});
  },

  setIsProcessing: (processing: boolean) => {
    set({isProcessing: processing});
  },

  addAssistantReply: (_reply: string) => {
    // Handled by addMessage with role 'assistant'
  },

  reset: () => {
    set({
      messages: [],
      micState: 'idle',
      partialTranscript: '',
      currentTopic: 'free',
      conversationId: null,
      latestCorrection: null,
      structuredCorrections: [],
      vocabulary: [],
      conversationScore: null,
      isProcessing: false,
    });
  },
}));
