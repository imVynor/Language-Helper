/**
 * LanguageCoachService — orchestrates the full conversation pipeline.
 *
 * Pipeline:
 *   Microphone → SpeechRecognition → LanguageCoachService → LLM → Corrections → Store → TTS
 *
 * This is the central coordinator that ties all AI services together.
 */

import type {ILanguageCoachService, ConversationPipelineResult} from './LanguageCoachService';
import type {ILLMService} from '../llm/ILLMService';
import type {ILearningEngine} from './LearningEngine';
import type {Message, ConversationContextData} from '../../types/conversation';
import type {ConceptId} from '../../types/learning';
import {generateId} from '../../utils/generateId';
import {validateLLMResponse} from '../../utils/validation';
import {logger} from '../../utils/logger';

const TAG = 'LanguageCoachService';

export class LanguageCoachService implements ILanguageCoachService {
  private llm: ILLMService;
  private learningEngine: ILearningEngine;

  constructor(llm: ILLMService, learningEngine: ILearningEngine) {
    this.llm = llm;
    this.learningEngine = learningEngine;
  }

  async processUtterance(params: {
    transcript: string;
    conversationId: string;
    userId: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<ConversationPipelineResult> {
    const {transcript, conversationId, userId, targetLanguage, nativeLanguage, proficiency, context} = params;

    // 1. Get LLM analysis
    const llmResponse = await this.llm.analyzeUtterance({
      transcript,
      targetLanguage,
      nativeLanguage,
      proficiency,
      context,
    });

    // 2. Validate the LLM response
    if (!validateLLMResponse(llmResponse)) {
      throw new Error('Invalid LLM response structure');
    }

    // 3. Record errors in learning engine
    if (llmResponse.hasErrors && llmResponse.errors.length > 0) {
      await this.learningEngine.recordErrors(userId, llmResponse.errors);

      // Record correct usage for concepts not in error
      const errorTypes = new Set(llmResponse.errors.map(e => e.type));
      const allTypes: Array<'grammar' | 'vocabulary' | 'word_order' | 'naturalness'> = [
        'grammar', 'vocabulary', 'word_order', 'naturalness',
      ];
      const correctConcepts = allTypes
        .filter(c => !errorTypes.has(c))
        .map(c => this.mapToConceptId(c));

      if (correctConcepts.length > 0) {
        await this.learningEngine.recordCorrectUsage(userId, correctConcepts);
      }
    } else {
      // All correct — record correct usage
      await this.learningEngine.recordCorrectUsage(userId, [
        'past_tense', 'present_tense', 'articles', 'vocabulary', 'fluency',
      ]);
    }

    // 4. Create user message record
    const userMessage: Message = {
      id: generateId(),
      conversationId,
      role: 'user',
      originalText: transcript,
      correctedText: llmResponse.correctedText,
      timestamp: Date.now(),
    };

    // 5. Create assistant message record
    const assistantMessage: Message = {
      id: generateId(),
      conversationId,
      role: 'assistant',
      originalText: llmResponse.assistantReply,
      timestamp: Date.now(),
    };

    logger.info(TAG, 'Utterance processed successfully', {
      hasErrors: llmResponse.hasErrors,
      errorCount: llmResponse.errors.length,
    });

    return {
      userMessage,
      llmResponse,
      assistantMessage,
    };
  }

  async generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string> {
    return this.llm.generateOpening(params);
  }

  async buildContext(
    _conversationId: string,
    userId: string,
    targetLanguage: string,
    nativeLanguage: string,
    proficiency: string,
  ): Promise<ConversationContextData> {
    const weaknesses = await this.learningEngine.getWeaknesses(userId, 5);
    const weakConcepts = weaknesses.map(w => w.concept);

    return {
      recentMessages: [], // Would be populated from DB in later phases
      currentTopic: 'free',
      proficiency,
      targetLanguage,
      nativeLanguage,
      topWeaknesses: weakConcepts,
    };
  }

  private mapToConceptId(type: string): ConceptId {
    const map: Record<string, ConceptId> = {
      grammar: 'past_tense',
      vocabulary: 'vocabulary',
      word_order: 'word_order',
      naturalness: 'fluency',
    };
    return map[type] || 'vocabulary';
  }
}
