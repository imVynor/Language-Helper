/**
 * Text-to-Speech Service Interface.
 *
 * Initially uses platform-native Android/iOS TTS.
 * Can be extended to support local TTS models later.
 */

export interface ITTSService {
  /** Speak the given text in the specified language. */
  speak(text: string, language: string): Promise<void>;

  /** Stop current speech immediately. */
  stop(): void;

  /** Whether the service is currently speaking. */
  isSpeaking(): boolean;

  /** Set the speech rate (0.5 = half speed, 1.0 = normal, 2.0 = double). */
  setRate(rate: number): void;

  /** Set the speech pitch. */
  setPitch(pitch: number): void;

  /** Enable or disable TTS output. */
  setEnabled(enabled: boolean): void;

  /** Get the current enabled state. */
  isEnabled(): boolean;

  /** Initialize the TTS engine. */
  initialize(): Promise<void>;

  /** Clean up resources. */
  destroy(): void;
}
