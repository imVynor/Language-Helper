import type {ILLMService, CoachResponseResult} from './ILLMService';
import type {LLMResponse, ConversationContextData} from '../../types/conversation';
import type {ConversationHistoryMessage} from '../../core/conversation/ConversationTypes';
import {getLanguageConfig} from '../../config/languages';
import Config from 'react-native-config';
import {logger} from '../../utils/logger';
import {parseLLMResponse} from '../../core/conversation/ConversationValidator';

const TAG = 'OpenRouterLLMService';

export class OpenRouterLLMService implements ILLMService {
  private ready = false;

  async initialize(): Promise<void> {
    this.ready = true;
    logger.info(TAG, 'OpenRouterLLMService initialized.');
  }

  isReady(): boolean {
    return this.ready;
  }

  destroy(): void {
    this.ready = false;
  }

  async generateCoachResponse(params: {
    transcript: string;
    systemPrompt: string;
    history: ConversationHistoryMessage[];
  }): Promise<CoachResponseResult> {
    const apiKey = Config.OPENROUTER_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      logger.warn(TAG, '[LLM] provider=openrouter failed - OPENROUTER_API_KEY missing');
      throw new Error('OpenRouter API key is missing');
    }

    const model = Config.OPENROUTER_MODEL;
    if (!model || model.trim().length === 0) {
      logger.warn(TAG, '[LLM] provider=openrouter failed - OPENROUTER_MODEL missing');
      throw new Error('OpenRouter model is missing');
    }

    const {transcript, systemPrompt, history} = params;

    const messages = [
      {role: 'system', content: systemPrompt},
      ...history.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.text,
      })),
      {role: 'user', content: transcript},
    ];

    const payload = {
      model: model.trim(),
      messages,
      response_format: {type: 'json_object'},
    };

    const url = 'https://openrouter.ai/api/v1/chat/completions';

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
          'HTTP-Referer': 'https://languagehelper.app',
          'X-Title': 'LanguageHelper',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.warn(TAG, `[LLM] provider=openrouter failed status=${response.status}`);
        throw new Error(`OpenRouter API error status=${response.status}: ${errorText}`);
      }

      const responseData = await response.json();
      const rawText = responseData.choices?.[0]?.message?.content;

      if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
        logger.warn(TAG, '[LLM] provider=openrouter failed - malformed response');
        throw new Error('Malformed response structure from OpenRouter');
      }

      // Validate output with validator
      parseLLMResponse(rawText);

      return {rawText};
    } catch (error: any) {
      if (error.message && error.message.includes('OpenRouter API')) {
        throw error;
      }
      logger.warn(TAG, `[LLM] provider=openrouter failed network/parse error: ${error.message}`);
      throw new Error(`OpenRouter network/parse failure: ${error.message}`);
    }
  }

  async analyzeUtterance(params: {
    transcript: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
    context: ConversationContextData;
  }): Promise<LLMResponse> {
    const history: ConversationHistoryMessage[] = (params.context.recentMessages || []).map((h: any) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      text: h.originalText,
      timestamp: Date.now(),
    }));

    const systemPrompt = `You are a language coach. Help a ${params.proficiency} level learner.`;
    const result = await this.generateCoachResponse({
      transcript: params.transcript,
      systemPrompt,
      history,
    });

    try {
      const parsed = parseLLMResponse(result.rawText);
      return {
        correctedText: parsed.corrections?.[0]?.corrected || params.transcript,
        hasErrors: (parsed.corrections?.length ?? 0) > 0,
        errors: (parsed.corrections ?? []).map((c: any) => ({
          original: c.original,
          replacement: c.corrected,
          explanation: c.reason,
          type: 'grammar',
        })),
        assistantReply: parsed.reply,
      };
    } catch {
      return {
        correctedText: params.transcript,
        hasErrors: false,
        errors: [],
        assistantReply: "I couldn't respond right now.",
      };
    }
  }

  async generateOpening(params: {
    topic: string;
    targetLanguage: string;
    nativeLanguage: string;
    proficiency: string;
  }): Promise<string> {
    const config = getLanguageConfig(params.targetLanguage);
    const openings = config?.openings || {};
    return openings[params.topic] || openings.free || "Hi! I'm your language practice partner. What would you like to talk about today?";
  }
}
