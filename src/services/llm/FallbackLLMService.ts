import type {ILLMService, CoachResponseResult} from './ILLMService';
import type {LLMResponse, ConversationContextData} from '../../types/conversation';
import type {ConversationHistoryMessage} from '../../core/conversation/ConversationTypes';
import {logger} from '../../utils/logger';

const TAG = 'FallbackLLMService';

export interface ProviderEntry {
  name: string;
  service: ILLMService;
}

export class FallbackLLMService implements ILLMService {
  private providers: ProviderEntry[];
  private ready = false;

  constructor(providers: (ProviderEntry | ILLMService)[]) {
    this.providers = providers.map((item, idx) => {
      if ('service' in item && 'name' in item) {
        return item as ProviderEntry;
      }
      const svc = item as ILLMService;
      let name = 'unknown';
      if (svc.constructor && svc.constructor.name) {
        name = svc.constructor.name.replace('LLMService', '').toLowerCase();
      }
      return {name: name || `provider_${idx}`, service: svc};
    });
  }

  async initialize(): Promise<void> {
    for (const p of this.providers) {
      try {
        await p.service.initialize();
      } catch (e: any) {
        logger.warn(TAG, `Failed to initialize provider=${p.name}: ${e.message}`);
      }
    }
    this.ready = true;
    logger.info(TAG, `FallbackLLMService initialized with providers: ${this.providers.map(p => p.name).join(', ')}`);
  }

  isReady(): boolean {
    return this.ready && this.providers.some(p => p.service.isReady());
  }

  destroy(): void {
    for (const p of this.providers) {
      p.service.destroy();
    }
    this.ready = false;
  }

  async generateCoachResponse(params: {
    transcript: string;
    systemPrompt: string;
    history: ConversationHistoryMessage[];
  }): Promise<CoachResponseResult> {
    const errors: string[] = [];

    for (let i = 0; i < this.providers.length; i++) {
      const {name, service} = this.providers[i];

      logger.info(TAG, `[LLM] trying provider=${name}`);

      try {
        const result = await service.generateCoachResponse(params);
        logger.info(TAG, `[LLM] provider=${name} success`);
        return result;
      } catch (error: any) {
        const statusMatch = error.message?.match(/status=(\d+)/);
        const statusInfo = statusMatch ? ` status=${statusMatch[1]}` : '';
        logger.warn(TAG, `[LLM] provider=${name} failed${statusInfo}`);
        errors.push(`${name}: ${error.message}`);

        const nextProvider = this.providers[i + 1];
        if (nextProvider) {
          logger.info(TAG, `[LLM] falling back provider=${nextProvider.name}`);
        }
      }
    }

    logger.error(TAG, '[LLM] all providers failed');
    throw new Error(`All LLM providers failed: ${errors.join('; ')}`);
  }

  async analyzeUtterance(params: {
    transcript: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<LLMResponse> {
    for (let i = 0; i < this.providers.length; i++) {
      const {name, service} = this.providers[i];
      try {
        return await service.analyzeUtterance(params);
      } catch {
        logger.warn(TAG, `[LLM analyzeUtterance] provider=${name} failed`);
      }
    }
    return {
      correctedText: params.transcript,
      hasErrors: false,
      errors: [],
      assistantReply: "I couldn't respond right now.",
    };
  }

  async generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string> {
    for (let i = 0; i < this.providers.length; i++) {
      const {name, service} = this.providers[i];
      try {
        return await service.generateOpening(params);
      } catch {
        logger.warn(TAG, `[LLM generateOpening] provider=${name} failed`);
      }
    }
    return "Hi! I'm your language practice partner. What would you like to talk about today?";
  }
}
