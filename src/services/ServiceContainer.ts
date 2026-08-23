/**
 * Service Container — provides dependency injection for all AI services.
 *
 * This is the central registry for all service implementations.
 * DevConfig controls which implementations are used.
 *
 * Default runtime uses Android-native services (no ML models, no AARs).
 * Mock mode uses in-memory simulation for development.
 */

import type {ISpeechRecognitionService} from './speech/ISpeechRecognitionService';
import type {ILLMService} from './llm/ILLMService';
import type {ITranslationService} from './translation/ITranslationService';
import type {ITTSService} from './tts/ITTSService';
import type {IPronunciationService} from './pronunciation/IPronunciationService';
import type {ILearningEngine} from './learn/LearningEngine';
import type {ILanguageCoachService} from './learn/LanguageCoachService';

import {AndroidSpeechRecognitionService} from './speech/AndroidSpeechRecognitionService';
import {MockTTSService} from './tts/MockTTSService';
import {AndroidTTSService} from './tts/AndroidTTSService';
import {MockLLMService} from './llm/MockLLMService';
import {RealLLMService} from './llm/RealLLMService';
import {GroqLLMService} from './llm/GroqLLMService';
import {OpenRouterLLMService} from './llm/OpenRouterLLMService';
import {FallbackLLMService} from './llm/FallbackLLMService';
import {MockTranslationService} from './translation/MockTranslationService';
import {MockPronunciationService} from './pronunciation/MockPronunciationService';
import {MockLearningEngine} from './learn/MockLearningEngine';
import {LanguageCoachService} from './learn/LanguageCoachServiceImplementation';
import {DevConfig} from './DevConfig';
import {logger} from '../utils/logger';

const TAG = 'ServiceContainer';

export class ServiceContainer {
  private static instance: ServiceContainer;

  readonly speechRecognition: ISpeechRecognitionService;
  readonly llm: ILLMService;
  readonly translation: ITranslationService;
  readonly tts: ITTSService;
  readonly pronunciation: IPronunciationService;
  readonly learningEngine: ILearningEngine;
  readonly languageCoach: ILanguageCoachService;

  private constructor() {
    // Speech recognition — always use Android native
    this.speechRecognition = new AndroidSpeechRecognitionService();
    logger.info(TAG, 'Speech: AndroidSpeechRecognitionService');

    // Text-to-speech
    switch (DevConfig.ttsMode) {
      case 'mock':
        this.tts = new MockTTSService();
        logger.info(TAG, 'TTS: MockTTSService');
        break;
      case 'android':
      default:
        this.tts = new AndroidTTSService();
        logger.info(TAG, 'TTS: AndroidTTSService');
        break;
    }

    // LLM Selection
    if (DevConfig.llmMode === 'real') {
      const groq = new GroqLLMService();
      const openRouter = new OpenRouterLLMService();
      const gemini = new RealLLMService();

      this.llm = new FallbackLLMService([
        {name: 'groq', service: groq},
        {name: 'openrouter', service: openRouter},
        {name: 'gemini', service: gemini},
      ]);
      logger.info(TAG, 'LLM: FallbackLLMService [Groq -> OpenRouter -> Gemini]');
    } else {
      this.llm = new MockLLMService();
      logger.info(TAG, 'LLM: MockLLMService');
    }

    this.translation = new MockTranslationService();
    this.pronunciation = new MockPronunciationService();
    this.learningEngine = new MockLearningEngine();
    this.languageCoach = new LanguageCoachService(
      this.llm,
      this.learningEngine,
    );
  }

  static getInstance(): ServiceContainer {
    if (!ServiceContainer.instance) {
      ServiceContainer.instance = new ServiceContainer();
    }
    return ServiceContainer.instance;
  }

  /** Initialize all services. */
  async initializeAll(): Promise<void> {
    await this.llm.initialize();
    await this.tts.initialize();
    await this.pronunciation.initialize();
    await this.translation.initialize();
    // Speech recognition is initialized lazily on first use
  }
}
