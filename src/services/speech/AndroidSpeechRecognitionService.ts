/**
 * AndroidSpeechRecognitionService — uses Android's built-in SpeechRecognizer.
 *
 * Simple, reliable, platform-native speech recognition.
 * No ML models, no AARs, no ONNX — just the Android API.
 *
 * State machine:
 *   uninitialized → ready → listening → processing → ready
 *
 * Events from native module (AndroidSpeechRecognizerModule):
 *   onPartialResult  → partial transcript
 *   onFinalResult    → final transcript
 *   onError          → error with code/message
 *   onReady          → ready for speech
 *   onBeginningOfSpeech → user started speaking
 *   onEndOfSpeech    → user stopped speaking
 *   onVolumeChanged  → RMS level
 *   onCancelled      → recognition was cancelled
 */

import {NativeModules, NativeEventEmitter} from 'react-native';
import type {
  ISpeechRecognitionService,
  SpeechRecognitionEvents,
  SpeechRecognitionState,
} from './ISpeechRecognitionService';
import {logger} from '../../utils/logger';

const TAG = 'AndroidSpeechRecognition';

interface NativeAndroidRecognizer {
  initialize(language: string): Promise<boolean>;
  startListening(): Promise<boolean>;
  stopListening(): Promise<null>;
  cancelListening(): void;
  isListening(): Promise<boolean>;
  destroy(): void;
  isRecognitionAvailable(): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export class AndroidSpeechRecognitionService implements ISpeechRecognitionService {
  private nativeModule: NativeAndroidRecognizer | null = null;
  private nativeEmitter: NativeEventEmitter | null = null;
  private state: SpeechRecognitionState = 'uninitialized';
  private handlers: Partial<SpeechRecognitionEvents> = {};
  private isMicActive = false;

  // Accumulated partial transcript
  private partialTranscript = '';

  // Event listeners to clean up
  private eventListeners: Array<{remove: () => void}> = [];

  private currentLanguage: string | null = null;

  // Initialization guard — tracks in-flight init promise to prevent races
  private initPromise: Promise<void> | null = null;

  constructor() {
    const module = NativeModules.AndroidSpeechRecognizerModule;
    if (module) {
      this.nativeModule = module as NativeAndroidRecognizer;
      this.nativeEmitter = new NativeEventEmitter(module);
      logger.info(TAG, 'AndroidSpeechRecognizerModule found');
    } else {
      logger.warn(TAG, 'AndroidSpeechRecognizerModule not found');
    }
  }

  // ─── ISpeechRecognitionService Implementation ──────────

  async initialize(language: string): Promise<void> {
    // If already ready/listening for the SAME language, return immediately
    if (this.currentLanguage === language && (this.state === 'ready' || this.state === 'listening')) {
      return;
    }

    // If initialization is already in flight, await the same promise
    if (this.initPromise) {
      return this.initPromise;
    }

    this.state = 'loading';
    this.handlers.onStateChange?.('loading');

    this.initPromise = (async () => {
      try {
        if (!this.nativeModule) {
          throw new Error(
            'AndroidSpeechRecognizerModule not found. Ensure it is registered in MainApplication.',
          );
        }

        const available = await this.nativeModule.isRecognitionAvailable();
        if (!available) {
          throw new Error(
            'Speech recognition is not available on this device. ' +
              'Use a Google APIs emulator image or a physical device.',
          );
        }

        await this.nativeModule.initialize(language);
        this.currentLanguage = language;
        this.removeEventListeners();
        this.setupEventListeners();
        this.state = 'ready';
        this.handlers.onStateChange?.('ready');
        logger.info(TAG, `Initialized for language: ${language}`);
      } catch (error) {
        const err = error as Error;
        logger.error(TAG, 'Failed to initialize', err);
        this.state = 'error';
        this.currentLanguage = null;
        this.handlers.onError?.({code: 'INIT_FAILED', message: err.message});
        this.handlers.onStateChange?.('error');
        this.initPromise = null;
        throw error;
      }
    })();

    return this.initPromise;
  }

  async startListening(): Promise<void> {
    if (this.state === 'uninitialized') {
      throw new Error('ASR not initialized. Call initialize() first.');
    }
    if (this.state === 'listening') {
      logger.warn(TAG, 'Already listening, ignoring');
      return;
    }

    try {
      this.state = 'listening';
      this.isMicActive = true;
      this.partialTranscript = '';
      this.handlers.onStateChange?.('listening');
      await this.nativeModule!.startListening();
      logger.info(TAG, 'Listening started');
    } catch (error) {
      const err = error as Error;
      logger.error(TAG, 'Failed to start listening', err);
      this.state = 'error';
      this.isMicActive = false;
      this.handlers.onError?.({code: 'LISTEN_FAILED', message: err.message});
      this.handlers.onStateChange?.('error');
      throw error;
    }
  }

  async stopListening(): Promise<string | null> {
    if (this.state !== 'listening') {
      logger.info(TAG, `stopListening: not listening (state=${this.state}), returning partial`);
      return this.partialTranscript || null;
    }

    try {
      this.state = 'processing';
      this.handlers.onStateChange?.('processing');
      this.isMicActive = false;

      logger.info(TAG, `[Speech] stopListening: calling native stop`);
      await this.nativeModule!.stopListening();
      logger.info(TAG, `[Speech] stopListening: native stopped, waiting for final result`);

      // ── RACE FIX ──────────────────────────────────────────────
      // After recognizer.stopListening(), Android fires onResults()
      // asynchronously on the main thread — AFTER the native promise
      // has already resolved. Without this delay, partialTranscript
      // would contain only the last partial result, not the final
      // text returned by onResults/onFinalResult.
      const finalText = await this.waitForFinalResult();
      // ──────────────────────────────────────────────────────────

      logger.info(TAG, `[Speech] Final transcript: "${finalText || '(empty)'}"`);

      // Native onFinalResult event will invoke the callback. Do not trigger it twice here.

      this.state = 'ready';
      this.handlers.onStateChange?.('ready');

      return finalText;
    } catch (error) {
      const err = error as Error;
      logger.error(TAG, 'Failed to stop listening', err);
      this.state = 'error';
      this.handlers.onError?.({code: 'STOP_FAILED', message: err.message});
      this.handlers.onStateChange?.('error');
      return this.partialTranscript || null;
    }
  }

  cancelListening(): void {
    this.isMicActive = false;
    this.partialTranscript = '';
    this.nativeModule?.cancelListening();
    this.state = 'ready';
    this.handlers.onStateChange?.('ready');
  }

  isListening(): boolean {
    return this.state === 'listening' && this.isMicActive;
  }

  getState(): SpeechRecognitionState {
    return this.state;
  }

  setEventHandlers(handlers: Partial<SpeechRecognitionEvents>): void {
    this.handlers = handlers;
  }

  destroy(): void {
    this.initPromise = null;
    this.removeEventListeners();
    this.nativeModule?.destroy();
    this.state = 'uninitialized';
    this.handlers = {};
    this.isMicActive = false;
    this.partialTranscript = '';
  }

  // ─── Private ─────────────────────────────────────────────

  private setupEventListeners(): void {
    logger.info(TAG, `[JS] registering NativeEventEmitter listeners`);
    if (!this.nativeEmitter) {
      logger.error(TAG, `[JS] nativeEmitter is null — cannot register listeners`);
      return;
    }

    this.eventListeners.push(
      this.nativeEmitter.addListener('onPartialResult', (event: {text?: string}) => {
        const text = event?.text || '';
        logger.info(TAG, `[JS] received native partial event text="${text.substring(0, 60)}"`);
        if (text.length > 0) {
          this.partialTranscript = text;
          this.handlers.onPartialTranscript?.(text);
        }
      }),
    );

    this.eventListeners.push(
      this.nativeEmitter.addListener('onFinalResult', (event: {text?: string}) => {
        const text = event?.text || '';
        logger.info(TAG, `[JS] FINAL EVENT RECEIVED text="${text.substring(0, 60)}"`);
        logger.info(TAG, `[JS] handlers.onFinalTranscript exists = ${typeof this.handlers.onFinalTranscript === 'function'}`);
        if (text.length > 0) {
          this.partialTranscript = text;
          logger.info(TAG, `[JS] calling onFinalTranscript handler`);
          this.handlers.onFinalTranscript?.(text);
        }
        // Auto-transition to ready when Android recognizer finalizes
        logger.info(TAG, `[JS] state → ready (auto-finalize)`);
        this.isMicActive = false;
        this.state = 'ready';
        this.handlers.onStateChange?.('ready');
      }),
    );

    this.eventListeners.push(
      this.nativeEmitter.addListener(
        'onError',
        (event: {code?: string; message?: string}) => {
          const code = event?.code || 'UNKNOWN';
          const message = event?.message || 'Unknown speech recognition error';
          logger.error(TAG, `Error: ${code} — ${message}`);
          this.isMicActive = false;
          this.handlers.onError?.({code, message});
          if (this.state === 'listening') {
            this.state = 'error';
            this.handlers.onStateChange?.('error');
          }
        },
      ),
    );

    this.eventListeners.push(
      this.nativeEmitter.addListener('onReady', () => {
        logger.info(TAG, 'Ready for speech');
      }),
    );

    this.eventListeners.push(
      this.nativeEmitter.addListener('onBeginningOfSpeech', () => {
        logger.info(TAG, 'Beginning of speech');
      }),
    );

    this.eventListeners.push(
      this.nativeEmitter.addListener('onEndOfSpeech', () => {
        logger.info(TAG, 'End of speech');
      }),
    );        this.eventListeners.push(
          this.nativeEmitter.addListener('onCancelled', () => {
            this.isMicActive = false;
            this.state = 'ready';
            this.handlers.onStateChange?.('ready');
          }),
        );

        logger.info(TAG, `[JS] listeners registered and confirmed (${this.eventListeners.length} listeners). remove() was NOT called.`);
      }

  private removeEventListeners(): void {
    for (const listener of this.eventListeners) {
      listener.remove();
    }
    this.eventListeners = [];
  }

  /**
   * Wait for the onFinalResult event from the native side.
   *
   * Android's SpeechRecognizer fires onResults() asynchronously on the main
   * thread after stopListening() completes. The onFinalResult React Native
   * event arrives AFTER the native stopListening promise resolves.
   *
   * This creates a one-shot listener and returns a Promise that resolves
   * when the event arrives (or after a 3-second timeout as safety net).
   */
  private waitForFinalResult(): Promise<string | null> {
    const emitter = this.nativeEmitter;
    if (!emitter) {
      return Promise.resolve(this.partialTranscript || null);
    }

    return new Promise<string | null>((resolve) => {
      // Safety timeout: if onFinalResult never arrives, return current partial
      const timeoutId = setTimeout(() => {
        logger.warn(TAG, 'waitForFinalResult: timeout (3s), using partial');
        resolve(this.partialTranscript || null);
      }, 3000);

      // One-shot listener: fire once on the next onFinalResult event
      let listener: {remove: () => void} | null = null;

      const handler = (event: {text?: string}) => {
        clearTimeout(timeoutId);
        if (listener) listener.remove();
        const text = event?.text || '';
        if (text.length > 0) {
          this.partialTranscript = text;
        }
        // Only resolve — don't call onFinalTranscript or update state here.
        // The permanent onFinalResult listener (from setupEventListeners)
        // already handles the event dispatch and state transition. This
        // one-shot listener only exists to unblock stopListening().
        resolve(text || null);
      };

      listener = emitter.addListener('onFinalResult', handler);
    });
  }
}
