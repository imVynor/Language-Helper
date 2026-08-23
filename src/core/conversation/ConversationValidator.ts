/**
 * ConversationValidator — parses and validates structured LLM JSON responses.
 *
 * The LLM is instructed to return JSON. This validator:
 *   1. Safely parses the JSON (handles markdown fences, trailing commas, etc.)
 *   2. Validates required fields exist with correct types
 *   3. Falls back gracefully if parsing fails
 */

import {logger} from '../../utils/logger';
import type {CoachLLMResponse, StructuredCorrection, VocabularyWord, ConversationScore} from './ConversationTypes';

const TAG = 'ConversationValidator';
const MAX_CORRECTIONS = 3;
const MAX_VOCABULARY = 2;

/**
 * Parse an LLM text response into a CoachLLMResponse.
 *
 * Accepts:
 *   - bare JSON: {"reply":"...", ...}
 *   - markdown-fenced JSON: ```json\n{"reply":"...", ...}\n```
 *   - malformed JSON with trailing commas stripped
 *
 * Returns a validated CoachLLMResponse, or a fallback if parsing fails.
 */
export function parseLLMResponse(raw: string): CoachLLMResponse {
  if (!raw || raw.trim().length === 0) {
    logger.warn(TAG, 'Empty LLM response — using fallback');
    return createFallback();
  }

  // 1. Strip markdown code fences if present
  let cleaned = raw.trim();
  const jsonMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    cleaned = jsonMatch[1].trim();
  }

  // 2. Try to parse JSON
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // 3. Fallback: try stripping trailing commas (common LLM mistake)
    try {
      const withoutTrailing = cleaned
        .replace(/,\s*}/g, '}')
        .replace(/,\s*]/g, ']');
      parsed = JSON.parse(withoutTrailing);
    } catch {
      logger.error(TAG, 'Failed to parse LLM JSON response — using fallback');
      return createFallback();
    }
  }

  // 4. Validate and fill required fields
  return {
    reply: parseStringField(parsed, 'reply', "I couldn't process that. Could you try again?"),
    translation: parseOptionalStringField(parsed, 'translation'),
    corrections: parseCorrections(parsed),
    newWords: parseVocabulary(parsed),
    score: parseScore(parsed),
  };
}

/**
 * Create a safe fallback response when the LLM output is unusable.
 */
export function createFallback(): CoachLLMResponse {
  return {
    reply: "I couldn't respond right now.",
    translation: undefined,
    corrections: [],
    newWords: [],
    score: {
      grammar: 0,
      fluency: 0,
    },
  };
}

// ─── Internal helpers ─────────────────────────────────────────

function parseStringField(
  obj: Record<string, unknown>,
  key: string,
  fallback: string,
): string {
  const val = obj[key];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return fallback;
}

function parseOptionalStringField(
  obj: Record<string, unknown>,
  key: string,
): string | undefined {
  const val = obj[key];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return undefined;
}

function parseCorrections(obj: Record<string, unknown>): StructuredCorrection[] {
  const raw = obj.corrections;
  if (!Array.isArray(raw)) return [];

  const valid: StructuredCorrection[] = [];
  for (const item of raw) {
    if (valid.length >= MAX_CORRECTIONS) break;
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as any).original === 'string' &&
      typeof (item as any).corrected === 'string' &&
      typeof (item as any).reason === 'string'
    ) {
      valid.push({
        original: (item as any).original,
        corrected: (item as any).corrected,
        reason: (item as any).reason,
      });
    }
  }
  return valid;
}

function parseVocabulary(obj: Record<string, unknown>): VocabularyWord[] {
  const raw = obj.newWords;
  if (!Array.isArray(raw)) return [];

  // Accept both "newWords" and "vocabulary" keys
  const items = raw.length > 0 ? raw : (Array.isArray(obj.vocabulary) ? obj.vocabulary : []);

  const valid: VocabularyWord[] = [];
  for (const item of items) {
    if (valid.length >= MAX_VOCABULARY) break;
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as any).word === 'string' &&
      (item as any).word.trim().length > 0 &&
      typeof (item as any).meaning === 'string'
    ) {
      valid.push({
        word: (item as any).word.trim(),
        meaning: (item as any).meaning.trim(),
      });
    }
  }
  return valid;
}

function parseScore(obj: Record<string, unknown>): ConversationScore {
  const raw = obj.score;
  if (!raw || typeof raw !== 'object') {
    return {grammar: 0, fluency: 0};
  }

  const s = raw as Record<string, unknown>;
  return {
    grammar: clampScore(parseIntField(s, 'grammar')),
    fluency: clampScore(parseIntField(s, 'fluency')),
  };
}

function parseIntField(obj: Record<string, unknown>, key: string): number {
  const val = obj[key];
  if (typeof val === 'number' && isFinite(val)) return Math.round(val);
  if (typeof val === 'string') {
    const n = parseInt(val, 10);
    if (!isNaN(n)) return n;
  }
  return 0;
}

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, n));
}
