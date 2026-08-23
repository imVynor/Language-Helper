/**
 * Language configuration for the conversation pipeline.
 *
 * Each language defines:
 *   - speechLocale: locale passed to Android SpeechRecognizer
 *   - ttsLocale:    locale passed to Android TextToSpeech
 *   - systemPrompt: the LLM system prompt in the target language
 *
 * Future languages (hi, ta, te, etc.) are just new entries here.
 */

export interface LanguageConfig {
  /** ISO 639-1 code, e.g. 'en', 'hi' */
  code: string;
  /** Display name */
  name: string;
  /** Locale used by Android SpeechRecognizer */
  speechLocale: string;
  /** Locale used by Android TextToSpeech */
  ttsLocale: string;
  /** Whether to show Hindi explanations in corrections */
  showNativeExplanation: boolean;
}

const LANGUAGE_CONFIGS: Record<string, LanguageConfig> = {
  en: {
    code: 'en',
    name: 'English',
    speechLocale: 'en-IN',
    ttsLocale: 'en-IN',
    showNativeExplanation: false,
  },
  hi: {
    code: 'hi',
    name: 'हिन्दी',
    speechLocale: 'hi-IN',
    ttsLocale: 'hi-IN',
    showNativeExplanation: true,
  },
};

export function getLanguageConfig(code: string): LanguageConfig {
  return LANGUAGE_CONFIGS[code] || LANGUAGE_CONFIGS.en;
}

export function getAllLanguageConfigs(): LanguageConfig[] {
  return Object.values(LANGUAGE_CONFIGS);
}

/** Locale fallback chains for Android SpeechRecognizer */
export const SPEECH_LOCALE_FALLBACKS: Record<string, string[]> = {
  en: ['en-IN', 'en-US', 'en-GB'],
  hi: ['hi-IN', 'hi'],
};
