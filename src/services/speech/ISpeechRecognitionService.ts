/**
 * Speech Recognition Service Interface.
 *
 * Designed to support local streaming ASR engines (sherpa-onnx, whisper.cpp, etc.)
 * without coupling UI code to a particular implementation.
 *
 * Implementation phases:
 *   Phase 1: Mock (text input simulation)
 *   Phase 2: Real microphone + streaming ASR via sherpa-onnx
 */

export interface SpeechRecognitionEvents {
  onPartialTranscript: (text: string) => void;
  onFinalTranscript: (text: string) => void;
  onError: (error: SpeechRecognitionError) => void;
  onStateChange: (state: SpeechRecognitionState) => void;
}

export type SpeechRecognitionState =
  | 'idle'
  | 'uninitialized'
  | 'loading'
  | 'ready'
  | 'listening'
  | 'processing'
  | 'error';

export interface SpeechRecognitionError {
  code: string;
  message: string;
}

export interface ISpeechRecognitionService {
  /**
   * Initialize the ASR engine (load model, etc.).
   * Must be called before startListening.
   */
  initialize(language: string): Promise<void>;

  /** Start listening and capturing audio. */
  startListening(): Promise<void>;

  /** Stop listening and finalize the current utterance. */
  stopListening(): Promise<string | null>;

  /** Cancel listening without producing a final transcript. */
  cancelListening(): void;

  /** Whether the service is currently listening. */
  isListening(): boolean;

  /** Get the current state. */
  getState(): SpeechRecognitionState;

  /** Register event callbacks. */
  setEventHandlers(handlers: Partial<SpeechRecognitionEvents>): void;

  /** Clean up resources. */
  destroy(): void;
}
