/**
 * Types for the pluggable final ASR backend architecture.
 *
 * The final ASR backend runs on the complete utterance PCM buffer after
 * manual stop. It replaces/strictly improves upon the streaming transcript
 * which is show-nly for live visual feedback.
 *
 * Backends:
 *   'whisper'  → Whisper Base INT8 (OfflineWhisperModelConfig)
 *   'parakeet' → Parakeet TDT 0.6B v2 INT8 (OfflineTransducerModelConfig)
 *   'compare'  → Run both; return comparison results
 */

/** Final ASR backend mode. */
export type FinalASRBackend = 'whisper' | 'parakeet' | 'compare';

/** Status of an ASR backend execution. */
export type ASRBackendStatus = 'not_run' | 'initializing' | 'running' | 'success' | 'error';

/** Structured result from a single final ASR backend. */
export interface SingleFinalASRResult {
  status: ASRBackendStatus;
  text?: string;
  source: FinalASRBackend;
  model: string;          // e.g. 'whisper-base-int8', 'parakeet-tdt-0.6b-v2-int8'
  processingTimeMs?: number;
  audioDurationMs?: number;
  realtimeFactor?: number;
  error?: {
    message: string;
    code?: string;
  };
}

export type ASRBackendResult = SingleFinalASRResult;

/** Result from compare mode — both backends on identical PCM. */
export interface CompareFinalASRResult {
  sessionId: number;
  sampleCount: number;
  sampleRate: number;
  whisper: ASRBackendResult;
  parakeet: ASRBackendResult;
  agreementScore?: number;
}

/** Union type returned by the final ASR service. */
export type FinalASRResult =
  | SingleFinalASRResult
  | CompareFinalASRResult;

/** Raw PCM data for final ASR transcription. */
export interface PcmData {
  samples: number[];
  sampleRate: number;
  sampleCount: number;
}

/** Audio duration information derived from PCM data. */
export interface PcmAudioInfo {
  sampleCount: number;
  sampleRate: number;
  durationMs: number;
}

export function getPcmAudioInfo(pcm: PcmData): PcmAudioInfo {
  return {
    sampleCount: pcm.sampleCount || pcm.samples.length,
    sampleRate: pcm.sampleRate,
    durationMs:
      pcm.sampleRate > 0
        ? ((pcm.sampleCount || pcm.samples.length) / pcm.sampleRate) * 1000
        : 0,
  };
}

/** Build a successful SingleFinalASRResult. */
export function buildResult(
  text: string,
  source: FinalASRBackend,
  model: string,
  processingTimeMs: number,
  audioDurationMs: number,
): SingleFinalASRResult {
  return {
    status: 'success',
    text,
    source,
    model,
    processingTimeMs,
    audioDurationMs,
    realtimeFactor:
      audioDurationMs > 0 ? processingTimeMs / audioDurationMs : 0,
  };
}

/** Build an error SingleFinalASRResult. */
export function buildErrorResult(
  source: FinalASRBackend,
  model: string,
  message: string,
  code: string = 'UNKNOWN_ERROR',
): SingleFinalASRResult {
  return {
    status: 'error',
    source,
    model,
    error: {
      message,
      code,
    },
  };
}
