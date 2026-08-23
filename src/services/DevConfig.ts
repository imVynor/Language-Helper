/**
 * Runtime Configuration.
 *
 * Centralized flags for service modes.
 */

export const DevConfig = {
  /**
   * ASR mode.
   *   'android' → AndroidSpeechRecognitionService (Android SpeechRecognizer)
   *   'mock'    → Mock mode for testing
   */
  asrMode: 'android' as 'mock' | 'android',

  /**
   * TTS mode.
   *   'android' → AndroidTTSService (Android TextToSpeech)
   *   'mock'    → MockTTSService (no output)
   */
  ttsMode: 'android' as 'mock' | 'android',

  /**
   * LLM mode.
   *   'real' → RealLLMService (active Gemini 2.5 Flash API calls)
   *   'mock' → MockLLMService (simulated JSON responses)
   */
  llmMode: 'real' as 'mock' | 'real',
};
