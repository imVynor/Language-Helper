/**
 * Validation utilities for AI responses and user input.
 */

import type {LLMResponse} from '../types/conversation';
import {isLanguageCodeValid} from '../types/language';

/**
 * Validate that an LLM response has the expected structure.
 * Never display a response that fails validation.
 */
export function validateLLMResponse(data: unknown): data is LLMResponse {
  if (!data || typeof data !== 'object') return false;

  const response = data as Record<string, unknown>;

  if (typeof response.correctedText !== 'string') return false;
  if (typeof response.hasErrors !== 'boolean') return false;
  if (typeof response.assistantReply !== 'string') return false;

  if (!Array.isArray(response.errors)) return false;

  for (const error of response.errors) {
    if (!error || typeof error !== 'object') return false;
    const e = error as Record<string, unknown>;
    if (typeof e.original !== 'string') return false;
    if (typeof e.replacement !== 'string') return false;
    if (!['grammar', 'vocabulary', 'word_order', 'naturalness'].includes(e.type as string)) return false;
    if (typeof e.explanation !== 'string') return false;
  }

  return true;
}

/**
 * Validate language selection.
 */
export function validateLanguageSelection(
  nativeLanguage: string,
  targetLanguage: string,
): {valid: boolean; error?: string} {
  if (!isLanguageCodeValid(nativeLanguage)) {
    return {valid: false, error: 'Invalid native language'};
  }

  if (!isLanguageCodeValid(targetLanguage)) {
    return {valid: false, error: 'Invalid target language'};
  }

  if (nativeLanguage === targetLanguage) {
    return {
      valid: false,
      error: 'Target language must be different from your native language',
    };
  }

  return {valid: true};
}

/**
 * Validate proficiency level.
 */
export function isValidProficiency(
  level: string,
): level is 'beginner' | 'intermediate' | 'advanced' {
  return ['beginner', 'intermediate', 'advanced'].includes(level);
}

/**
 * Sanitize user input for display.
 */
export function sanitizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}
