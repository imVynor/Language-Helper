/**
 * AndroidTTSService — uses Android's built-in TextToSpeech.
 *
 * Simple, reliable, platform-native speech synthesis.
 * No ML models, no AARs, no ONNX — just the Android API.
 *
 * Language mapping:
 *   en -> en-IN (Indian English)
 *   hi -> hi-IN (Hindi)
 */

import {NativeModules} from 'react-native';
import type {ITTSService} from './ITTSService';
import {logger} from '../../utils/logger';

const TAG = 'AndroidTTS';

interface NativeAndroidTTS {
  initialize(): Promise<boolean>;
  speak(text: string, language: string): Promise<boolean>;
  stop(): void;
  isSpeaking(): Promise<boolean>;
  setRate(rate: number): void;
  destroy(): void;
  isLanguageAvailable(language: string): Promise<boolean>;
}

export class AndroidTTSService implements ITTSService {
  private nativeModule: NativeAndroidTTS | null = null;
  private initialized = false;
  private rate: number = 1.0;
  private enabled = true;
  private _isSpeaking = false;

  constructor() {
    const module = NativeModules.AndroidTTSModule;
    if (module) {
      this.nativeModule = module as NativeAndroidTTS;
      logger.info(TAG, 'AndroidTTSModule found');
    } else {
      logger.warn(TAG, 'AndroidTTSModule not found');
    }
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    if (!this.nativeModule) {
      throw new Error('AndroidTTSModule not found. Ensure it is registered in MainApplication.');
    }

    try {
      await this.nativeModule.initialize();
      this.initialized = true;
      logger.info(TAG, 'TTS initialized');
    } catch (error) {
      const err = error as Error;
      logger.error(TAG, 'Failed to initialize TTS', err);
      throw error;
    }
  }

  async speak(text: string, language: string): Promise<void> {
    if (!this.initialized || !this.enabled || !this.nativeModule) {
      return;
    }

    try {
      logger.info(TAG, `Speaking: "${text.substring(0, 40)}..." (${language})`);
      this._isSpeaking = true;

      // Set speech rate every time to ensure it's applied
      if (this.rate !== 1.0) {
        this.nativeModule.setRate(this.rate);
      }

      await this.nativeModule.speak(text, language);
    } catch (error) {
      const err = error as Error;
      logger.error(TAG, `Failed to speak: ${err.message}`);
    } finally {
      this._isSpeaking = false;
    }
  }

  stop(): void {
    this._isSpeaking = false;
    if (this.nativeModule) {
      this.nativeModule.stop();
    }
  }

  isSpeaking(): boolean {
    return this._isSpeaking;
  }

  setRate(rate: number): void {
    this.rate = rate;
    if (this.nativeModule) {
      this.nativeModule.setRate(rate);
    }
  }

  setPitch(_pitch: number): void {
    // Android TTS pitch control not exposed through our module yet
    logger.warn(TAG, 'setPitch not implemented');
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  destroy(): void {
    if (this.nativeModule) {
      this.nativeModule.destroy();
    }
    this.initialized = false;
  }
}
