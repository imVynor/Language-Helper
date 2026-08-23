/**
 * Mock TTS Service.
 *
 * Simulates text-to-speech for Phase 1.
 * In Phase 2+, this will use platform-native TTS.
 */

import type {ITTSService} from './ITTSService';

export class MockTTSService implements ITTSService {
  private speaking = false;
  private enabled = true;

  async speak(_text: string, _language: string): Promise<void> {
    if (!this.enabled) return;
    this.speaking = true;

    // Simulate speaking duration based on text length
    const duration = Math.min(_text.length * 50, 3000);
    await new Promise(resolve => setTimeout(resolve, duration));

    this.speaking = false;
  }

  stop(): void {
    this.speaking = false;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  setRate(_rate: number): void {
    // Rate control is a no-op in mock
  }

  setPitch(_pitch: number): void {
    // Pitch control is a no-op in mock
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async initialize(): Promise<void> {
    // No initialization needed for mock
  }

  destroy(): void {
    this.stop();
  }
}
