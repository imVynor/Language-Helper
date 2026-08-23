/**
 * Pronunciation Analysis Service Interface.
 *
 * Future-compatible interface for pronunciation scoring.
 * Phase 1: Mock implementation that does not infer pronunciation from transcription alone.
 *
 * Eventually may analyze:
 *   - Phonemes
 *   - Pronunciation accuracy
 *   - Word-level confidence
 *   - Fluency
 *   - Pauses
 *   - Speaking rate
 */

export interface PronunciationResult {
  overallScore: number;
  phonemeAccuracy?: number;
  fluency?: number;
  speakingRate?: number;
  wordConfidence?: Array<{
    word: string;
    confidence: number;
  }>;
}

export interface IPronunciationService {
  /**
   * Analyze pronunciation from an audio recording.
   */
  analyzePronunciation(audioFilePath: string, language: string): Promise<PronunciationResult>;

  /**
   * Whether the service is available.
   */
  isReady(): boolean;

  /**
   * Initialize the pronunciation engine.
   */
  initialize(): Promise<void>;
}
