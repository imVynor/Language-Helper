/**
 * Mock Pronunciation Service.
 *
 * Phase 1 placeholder — does NOT infer pronunciation from transcription.
 * Future phases will analyze actual phonemes, fluency, etc.
 */

import type {IPronunciationService, PronunciationResult} from './IPronunciationService';

export class MockPronunciationService implements IPronunciationService {
  private ready = true;

  async analyzePronunciation(
    _audioFilePath: string,
    _language: string,
  ): Promise<PronunciationResult> {
    // Simulate analysis delay
    await new Promise(resolve => setTimeout(resolve, 300));

    // Return neutral results — no real analysis in mock
    return {
      overallScore: 0.7,
      phonemeAccuracy: 0.7,
      fluency: 0.7,
      speakingRate: 3.5,
      wordConfidence: [],
    };
  }

  isReady(): boolean {
    return this.ready;
  }

  async initialize(): Promise<void> {
    this.ready = true;
  }
}
