/**
 * Mock LLM Service.
 *
 * Simulates LLM responses for Phase 1 development.
 * Returns realistic structured corrections for common errors.
 */

import type {ILLMService, CoachResponseResult} from './ILLMService';
import type {LLMResponse, ConversationContextData, ErrorCorrection} from '../../types/conversation';
import type {ConversationHistoryMessage} from '../../core/conversation/ConversationTypes';
import {getLanguageConfig} from '../../config/languages';
import {logger} from '../../utils/logger';

export class MockLLMService implements ILLMService {
  private ready = true;

  async analyzeUtterance(params: {
    transcript: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<LLMResponse> {
    const {transcript, nativeLanguage} = params;

    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 800));

    const errors = this.detectErrors(transcript);

    const correctedText = this.applyCorrections(transcript, errors);

    const assistantReply = this.generateReply(transcript);

    return {
      correctedText,
      hasErrors: errors.length > 0,
      errors: errors.map(e => ({
        ...e,
        nativeLanguageExplanation:
          nativeLanguage === 'hi'
            ? this.getExplanationInHindi(e)
            : undefined,
      })),
      naturalAlternative: errors.length > 0 ? correctedText : undefined,
      assistantReply,
    };
  }

  /**
   * Generate a structured mock coach response as JSON text.
   */
  async generateCoachResponse(params: {
    transcript: string;
    systemPrompt: string;
    history: ConversationHistoryMessage[];
  }): Promise<CoachResponseResult> {
    const {transcript} = params;

    logger.info('[LLM]', `request started: "${transcript.substring(0, 60)}"`);

    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 600));

    const response = this.buildCoachResponse(transcript);

    logger.info('[LLM]', `response received: corrections=${response.corrections.length} reply="${response.reply.substring(0, 40)}"`);

    return {
      rawText: JSON.stringify(response, null, 2),
    };
  }

  async generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 300));

    const config = getLanguageConfig(params.targetLanguage);
    const openings = config?.openings || {};
    return openings[params.topic] || openings.free || "Hi! I'm your language practice partner. What would you like to talk about today?";
  }

  isReady(): boolean {
    return this.ready;
  }

  async initialize(): Promise<void> {
    this.ready = true;
  }

  destroy(): void {
    // No cleanup needed for mock
  }

  private detectErrors(transcript: string): Array<{
    original: string;
    replacement: string;
    type: ErrorCorrection['type'];
    explanation: string;
    concept: string;
  }> {
    const errors: Array<{
      original: string;
      replacement: string;
      type: ErrorCorrection['type'];
      explanation: string;
      concept: string;
    }> = [];

    const lower = transcript.toLowerCase();
    const words = transcript.split(/\s+/);

    // Past tense errors
    if (
      /\b(yesterday|last\s+\w+|ago|earlier|previously)\b/i.test(lower)
    ) {
      // Check for present tense verbs that should be past
      const presentPastMap: Record<string, string> = {
        go: 'went',
        goes: 'went',
        eat: 'ate',
        eats: 'ate',
        drink: 'drank',
        drinks: 'drank',
        see: 'saw',
        sees: 'saw',
        come: 'came',
        comes: 'came',
        do: 'did',
        does: 'did',
        have: 'had',
        has: 'had',
        take: 'took',
        takes: 'took',
        buy: 'bought',
        buys: 'bought',
        think: 'thought',
        thinks: 'thought',
        say: 'said',
        says: 'said',
        tell: 'told',
        tells: 'told',
        make: 'made',
        makes: 'made',
        get: 'got',
        gets: 'got',
      };

      for (const word of words) {
        const cleanWord = word.replace(/[^a-zA-Z]/g, '');
        const replacement = presentPastMap[cleanWord.toLowerCase()];
        if (replacement && cleanWord.toLowerCase() !== replacement) {
          errors.push({
            original: cleanWord,
            replacement,
            type: 'grammar',
            explanation: `Use past tense "${replacement}" when referring to something that happened in the past.`,
            concept: 'past_tense',
          });
        }
      }
    }

    // Subject-verb agreement: third-person singular with wrong verb form
    // Matches patterns like: "he have", "she have", "my brother have", "my friend have"
    const havePattern = /\b(he|she|it|my\s+\w+)\s+have\b/i;
    const haveMatch = transcript.match(havePattern);
    if (haveMatch) {
      errors.push({
        original: haveMatch[0].replace(/have/i, 'have'),
        replacement: haveMatch[0].replace(/have/i, 'has'),
        type: 'grammar',
        explanation: `Use "has" with ${haveMatch[1]} because it is third-person singular.`,
        concept: 'subject_verb_agreement',
      });
    }

    // Article errors: missing "a" or "the"
    if (/\b(market|store|school|office|hospital|park|bank)\b/i.test(lower)) {
      const articleNeeded = /\b(go|went|going|come|came|coming|to)\s+(market|store|school|office|hospital|park|bank)\b/i;
      const match = transcript.match(articleNeeded);
      if (match && !/\b(the|a|an)\s+(market|store|school|office|hospital|park|bank)\b/i.test(lower)) {
        errors.push({
          original: match[0],
          replacement: match[0].replace(
            match[2],
            `the ${match[2]}`,
          ),
          type: 'grammar',
          explanation: `Use "the" before "${match[2]}" when referring to a specific place.`,
          concept: 'articles',
        });
      }
    }

    return errors;
  }

  private applyCorrections(
    transcript: string,
    errors: Array<{original: string; replacement: string; type: string; explanation: string; concept: string}>,
  ): string {
    let corrected = transcript;
    for (const error of errors) {
      corrected = corrected.replace(
        new RegExp(error.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
        error.replacement,
      );
    }
    return corrected;
  }

  private getExplanationInHindi(error: {concept: string; original: string; replacement: string}): string {
    switch (error.concept) {
      case 'past_tense':
        return `"${error.original}" की जगह "${error.replacement}" का उपयोग करें क्योंकि यह भूतकाल है।`;
      case 'articles':
        return `यहाँ "${error.replacement}" का उपयोग करें।`;
      default:
        return `"${error.original}" की जगह "${error.replacement}" अधिक उपयुक्त होगा।`;
    }
  }

  private generateReply(
    original: string,
  ): string {
    // Generate a natural conversational reply based on content
    const lower = original.toLowerCase();

    if (lower.includes('market') || lower.includes('shop') || lower.includes('store')) {
      return "Nice! What did you buy there?";
    }
    if (lower.includes('sister') || lower.includes('brother') || lower.includes('family')) {
      return "That's wonderful! How often do you spend time with your family?";
    }
    if (lower.includes('eat') || lower.includes('food') || lower.includes('cook')) {
      return "Sounds delicious! Do you enjoy cooking?";
    }
    if (lower.includes('travel') || lower.includes('trip') || lower.includes('go')) {
      return "That sounds like a great experience! Would you like to go again?";
    }
    if (lower.includes('movie') || lower.includes('film') || lower.includes('watch')) {
      return "I love movies! Would you recommend it?";
    }
    if (lower.includes('work') || lower.includes('job') || lower.includes('office')) {
      return "That's interesting! How long have you been doing that?";
    }

    return "That's great! Tell me more about it.";
  }

  /**
   * Build a structured coach response matching the CoachLLMResponse schema.
   */
  private buildCoachResponse(transcript: string): {
    reply: string;
    corrections: Array<{original: string; corrected: string; reason: string}>;
    newWords: Array<{word: string; meaning: string}>;
    score: {grammar: number; fluency: number};
  } {
    const errors = this.detectErrors(transcript);
    const reply = this.generateReply(transcript);

    const corrections = errors.map(e => ({
      original: e.original,
      corrected: e.replacement,
      reason: e.explanation,
    }));

    // Detect if vocabulary words would be useful
    const lower = transcript.toLowerCase();
    const newWords: Array<{word: string; meaning: string}> = [];
    if (lower.includes('market') || lower.includes('shop') || lower.includes('buy')) {
      newWords.push({word: 'purchase', meaning: 'to buy something'});
    }
    if (lower.includes('go') && !newWords.some(w => w.word === 'purchase')) {
      newWords.push({word: 'visit', meaning: 'to go to a place'});
    }

    const score = {
      grammar: corrections.length > 0 ? Math.max(50, 85 - corrections.length * 10) : 92,
      fluency: transcript.split(/\s+/).length > 5 ? 78 : 85,
    };

    return {
      reply,
      corrections,
      newWords,
      score,
    };
  }
}
