/**
 * Tests for the Language Coach conversation pipeline.
 *
 * Covers:
 *   1. ConversationValidator.parseLLMResponse() with valid JSON
 *   2. Malformed JSON fallback
 *   3. Markdown-fenced JSON parsing
 *   4. Trailing comma handling
 *   5. Missing fields fallback
 *   6. MockLLMService.generateCoachResponse() — grammar error detection
 */

import {parseLLMResponse, createFallback} from '../ConversationValidator';
import {ConversationManager} from '../ConversationManager';
import {MockLLMService} from '../../../services/llm/MockLLMService';
import type {CoachLLMResponse} from '../ConversationTypes';

// ─── ConversationValidator Tests ──────────────────────────

describe('ConversationValidator.parseLLMResponse', () => {
  it('parses a valid JSON response correctly', () => {
    const input = JSON.stringify({
      reply: "That's great! What did you buy there?",
      translation: 'Very good! What did you buy there?',
      corrections: [
        {
          original: 'Yesterday I go market',
          corrected: 'Yesterday I went to the market',
          reason: "Use 'went' because the action happened in the past.",
        },
      ],
      newWords: [{word: 'purchase', meaning: 'to buy something'}],
      score: {grammar: 82, fluency: 76},
    });

    const result = parseLLMResponse(input);
    expect(result.reply).toBe("That's great! What did you buy there?");
    expect(result.corrections).toHaveLength(1);
    expect(result.corrections[0].original).toBe('Yesterday I go market');
    expect(result.corrections[0].corrected).toBe('Yesterday I went to the market');
    expect(result.newWords).toHaveLength(1);
    expect(result.newWords[0].word).toBe('purchase');
    expect(result.score.grammar).toBe(82);
    expect(result.score.fluency).toBe(76);
    expect(result.translation).toBe('Very good! What did you buy there?');
  });

  it('preserves translation when present and omits it gracefully when missing', () => {
    const translated = parseLLMResponse(JSON.stringify({
      reply: 'बहुत अच्छा!',
      translation: 'Very good!',
      corrections: [],
      newWords: [],
      score: {grammar: 90, fluency: 90},
    }));

    const missing = parseLLMResponse(JSON.stringify({
      reply: 'Okay!',
      corrections: [],
      newWords: [],
      score: {grammar: 10, fluency: 10},
    }));

    expect(translated.translation).toBe('Very good!');
    expect(missing.translation).toBeUndefined();
  });

  it('handles markdown-fenced JSON', () => {
    const json = JSON.stringify({
      reply: 'Hello!',
      corrections: [],
      newWords: [],
      score: {grammar: 90, fluency: 85},
    });
    const input = '```json\n' + json + '\n```';

    const result = parseLLMResponse(input);
    expect(result.reply).toBe('Hello!');
    expect(result.corrections).toHaveLength(0);
  });

  it('handles markdown-fenced JSON without language tag', () => {
    const json = JSON.stringify({
      reply: 'Hi!',
      corrections: [],
      newWords: [],
      score: {grammar: 85, fluency: 80},
    });
    const input = '```\n' + json + '\n```';

    const result = parseLLMResponse(input);
    expect(result.reply).toBe('Hi!');
  });

  it('gracefully falls back on malformed JSON', () => {
    const input = 'this is not json at all';

    const result = parseLLMResponse(input);
    expect(result.reply).toBe("I couldn't respond right now.");
    expect(result.corrections).toHaveLength(0);
    expect(result.newWords).toHaveLength(0);
    expect(result.score.grammar).toBe(0);
    expect(result.score.fluency).toBe(0);
  });

  it('handles trailing commas in arrays and objects', () => {
    const input = `{
      "reply": "Tell me more!",
      "corrections": [],
      "newWords": [],
      "score": {"grammar": 75, "fluency": 80,}
    }`;

    const result = parseLLMResponse(input);
    expect(result.reply).toBe('Tell me more!');
    expect(result.score.grammar).toBe(75);
  });

  it('fills missing fields with defaults', () => {
    const input = JSON.stringify({
      reply: 'Okay!',
      // no corrections, newWords, or score
    });

    const result = parseLLMResponse(input);
    expect(result.reply).toBe('Okay!');
    expect(result.corrections).toHaveLength(0);
    expect(result.newWords).toHaveLength(0);
    expect(result.score.grammar).toBe(0);
    expect(result.score.fluency).toBe(0);
  });

  it('handles empty input gracefully', () => {
    expect(parseLLMResponse('').reply).toBe("I couldn't respond right now.");
    expect(parseLLMResponse('   ').reply).toBe("I couldn't respond right now.");
  });

  it('trims whitespace from reply strings', () => {
    const input = JSON.stringify({
      reply: '  Hello there!  ',
      corrections: [],
      newWords: [],
      score: {grammar: 50, fluency: 50},
    });

    const result = parseLLMResponse(input);
    expect(result.reply).toBe('Hello there!');
  });

  it('enforces max 3 corrections', () => {
    const corrections = [
      {original: 'a', corrected: 'b', reason: 'r1'},
      {original: 'c', corrected: 'd', reason: 'r2'},
      {original: 'e', corrected: 'f', reason: 'r3'},
      {original: 'g', corrected: 'h', reason: 'r4'},
    ];
    const input = JSON.stringify({
      reply: 'Hi!',
      corrections,
      newWords: [],
      score: {grammar: 70, fluency: 70},
    });

    const result = parseLLMResponse(input);
    expect(result.corrections).toHaveLength(3);
  });

  it('enforces max 2 vocabulary words', () => {
    const newWords = [
      {word: 'apple', meaning: 'a fruit'},
      {word: 'banana', meaning: 'another fruit'},
      {word: 'cherry', meaning: 'yet another fruit'},
    ];
    const input = JSON.stringify({
      reply: 'Hi!',
      corrections: [],
      newWords,
      score: {grammar: 70, fluency: 70},
    });

    const result = parseLLMResponse(input);
    expect(result.newWords).toHaveLength(2);
  });

  it('clamps scores to 0-100 range', () => {
    const input = JSON.stringify({
      reply: 'Hi!',
      corrections: [],
      newWords: [],
      score: {grammar: -10, fluency: 150},
    });

    const result = parseLLMResponse(input);
    expect(result.score.grammar).toBe(0);
    expect(result.score.fluency).toBe(100);
  });
});

describe('createFallback', () => {
  it('returns a safe fallback response', () => {
    const fallback = createFallback();
    expect(fallback.reply).toBe("I couldn't respond right now.");
    expect(fallback.corrections).toEqual([]);
    expect(fallback.newWords).toEqual([]);
    expect(fallback.score).toEqual({grammar: 0, fluency: 0});
  });
});

// ─── MockLLM Grammar Detection Tests ─────────────────────

describe('MockLLMService — grammar correction detection', () => {
  const mockLLM = new MockLLMService();

  /**
   * Helper: call generateCoachResponse and parse the returned JSON string.
   * This tests the full round-trip: prompt → mock → JSON → parse.
   */
  async function processTranscript(
    transcript: string,
  ): Promise<CoachLLMResponse> {
    const result = await mockLLM.generateCoachResponse({
      transcript,
      systemPrompt: 'You are a test tutor.',
      history: [],
    });
    return parseLLMResponse(result.rawText);
  }

  it('corrects "Yesterday I go market" — past tense "go" → "went"', async () => {
    const response = await processTranscript('Yesterday I go market');
    expect(response.corrections.length).toBeGreaterThan(0);
    const hasWentCorrection = response.corrections.some(
      c => c.original === 'go' && c.corrected === 'went',
    );
    expect(hasWentCorrection).toBe(true);
    expect(response.reply.length).toBeGreaterThan(0);
  });

  it('does not over-correct "I like cricket" — no grammar error', async () => {
    const response = await processTranscript('I like cricket');
    // This sentence has no detectable grammar errors
    expect(response.corrections.length).toBe(0);
  });

  it('can preserve an explicit translation in the structured response contract', async () => {
    const response = parseLLMResponse(JSON.stringify({
      reply: 'बहुत अच्छा!',
      translation: 'Very good!',
      corrections: [],
      newWords: [],
      score: {grammar: 90, fluency: 90},
    }));

    expect(response.translation).toBe('Very good!');
  });

  it('corrects "My brother have two cars" — subject-verb agreement', async () => {
    const response = await processTranscript('My brother have two cars');
    expect(response.corrections.length).toBeGreaterThan(0);
    // "have" should be "has" for third-person singular
    const hasCorrection = response.corrections.some(
      c => c.corrected.includes('has'),
    );
    expect(hasCorrection).toBe(true);
  });

  it('returns vocabulary words for relevant topics', async () => {
    const response = await processTranscript('I want to buy a new phone');
    expect(response.newWords.length).toBeGreaterThan(0);
    expect(response.newWords[0].word.length).toBeGreaterThan(0);
    expect(response.newWords[0].meaning.length).toBeGreaterThan(0);
  });

  it('returns scores', async () => {
    const response = await processTranscript('Hello how are you');
    expect(response.score.grammar).toBeGreaterThanOrEqual(0);
    expect(response.score.fluency).toBeGreaterThanOrEqual(0);
    expect(response.score.grammar).toBeLessThanOrEqual(100);
    expect(response.score.fluency).toBeLessThanOrEqual(100);
  });

  it('handles empty transcript gracefully', async () => {
    const response = await processTranscript('');
    expect(response.corrections).toHaveLength(0);
    expect(response.reply.length).toBeGreaterThan(0);
  });
});

describe('ConversationManager', () => {
  it('returns translation from the parsed LLM response', async () => {
    const llm = {
      generateCoachResponse: jest.fn().mockResolvedValue({
        rawText: JSON.stringify({
          reply: 'बहुत अच्छा!',
          translation: 'Very good!',
          corrections: [],
          newWords: [],
          score: {grammar: 90, fluency: 90},
        }),
      }),
    } as any;

    const manager = new ConversationManager(llm, {
      proficiency: 'beginner',
      targetLanguage: 'hi',
      nativeLanguage: 'en',
      topic: 'free',
    });

    const result = await manager.processUtterance('नमस्ते');
    expect(result.translation).toBe('Very good!');
  });

  it('builds system prompt tailored to Telugu learner', () => {
    const manager = new ConversationManager({} as any, {
      proficiency: 'beginner',
      targetLanguage: 'te',
      nativeLanguage: 'en',
      topic: 'food',
    });

    const prompt = manager.buildSystemPrompt();
    expect(prompt).toContain('Telugu');
    expect(prompt).toContain('English');
    expect(prompt).toContain('Telugu script');
    expect(prompt).toContain('English translation of your reply');
  });

  it('builds system prompt without translation for English learner', () => {
    const manager = new ConversationManager({} as any, {
      proficiency: 'intermediate',
      targetLanguage: 'en',
      nativeLanguage: 'hi',
      topic: 'travel',
    });

    const prompt = manager.buildSystemPrompt();
    expect(prompt).toContain('ALWAYS set the "translation" field to an empty string');
    expect(prompt).toContain('"translation": ""');
  });

  it('generates target-language opening for all supported languages', async () => {
    const languages = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'mr', 'gu', 'bn'];
    for (const lang of languages) {
      const manager = new ConversationManager({} as any, {
        proficiency: 'beginner',
        targetLanguage: lang,
        nativeLanguage: 'en',
        topic: 'free',
      });

      const opening = await manager.generateOpening('free');
      expect(opening).toBeDefined();
      expect(opening.length).toBeGreaterThan(0);
    }
  });
});
