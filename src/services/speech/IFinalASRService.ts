/**
 * IFinalASRService — interface for final/offline ASR backends.
 *
 * Each implementation wraps a sherpa-onnx OfflineRecognizer configuration:
 *   - Whisper → OfflineWhisperModelConfig
 *   - Parakeet → OfflineTransducerModelConfig
 *
 * The service receives the complete utterance PCM and returns the
 * authoritative transcript used for downstream grammar correction
 * and learning analytics.
 */

import type {FinalASRResult, PcmData} from './FinalASRTypes';

export interface IFinalASRService {
  /** Unique backend identifier. */
  readonly name: string;

  /**
   * Initialize the offline recognizer model.
   * Called lazily before first transcription.
   */
  initialize(): Promise<boolean>;

  /** Whether the model has been initialized. */
  isInitialized(): boolean;

  /**
   * Transcribe buffered PCM audio.
   * Returns the authoritative transcript.
   */
  transcribe(pcm: PcmData): Promise<FinalASRResult>;

  /** Release the native recognizer resources. */
  destroy(): void;
}
