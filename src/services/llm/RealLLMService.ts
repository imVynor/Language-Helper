import type {ILLMService, CoachResponseResult} from './ILLMService';
import type {LLMResponse, ConversationContextData} from '../../types/conversation';
import type {ConversationHistoryMessage} from '../../core/conversation/ConversationTypes';
import {getLanguageConfig} from '../../config/languages';
import Config from 'react-native-config';
import {logger} from '../../utils/logger';

const TAG = 'RealLLMService';

export class RealLLMService implements ILLMService {
  private ready = false;

  async initialize(): Promise<void> {
    this.ready = true;
    logger.info(TAG, 'RealLLMService initialized.');
  }

  isReady(): boolean {
    return this.ready;
  }

  destroy(): void {
    this.ready = false;
  }

  /**
   * Main interface method called by ConversationManager to generate a tutor response.
   */
  async generateCoachResponse(params: {
    transcript: string;
    systemPrompt: string;
    history: ConversationHistoryMessage[];
  }): Promise<CoachResponseResult> {
    const {transcript, systemPrompt, history} = params;

    logger.info(TAG, `generateCoachResponse started. User text="${transcript.substring(0, 60)}"`);

    // 1. Verify API credentials exist
    const apiKey = Config.GEMINI_API_KEY;
    const hasKey = apiKey && apiKey.trim().length > 0;

    if (!hasKey) {
      logger.warn(TAG, '[LLM] provider=gemini failed - GEMINI_API_KEY missing');
      throw new Error('Gemini API key is missing');
    }

    const model = Config.GEMINI_MODEL || 'gemini-2.5-flash';

    // 2. Enhance the system prompt to enforce conversational details and natural follow-up
    const enhancedSystemPrompt = [
      systemPrompt,
      '',
      'ADDITIONAL GUIDANCE FOR CONVERSATIONAL FLOW:',
      '- Avoid generic responses (e.g., "That\'s interesting! Tell me more.").',
      '- Explicitly reference specific details mentioned by the user in the previous turn.',
      '- Ask a natural, contextual follow-up question related directly to the user\'s message to keep the conversation going.',
      '- For non-English target languages, reply in the target language and include a concise natural translation in the "translation" field.',
      '- The translation must convey meaning naturally, not transliteration, and it must stay concise.',
      '- If the target language is English, set "translation" to an empty string ("").',
    ].join('\n');

    // 3. Map rolling history to Gemini API contents structure
    const contents = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{text: msg.text}],
    }));

    // Append current user utterance
    contents.push({
      role: 'user',
      parts: [{text: transcript}],
    });

    // 4. Define OpenAPI 3.0 response schema for Gemini API structured output
    const responseSchema = {
      type: 'object',
      properties: {
        reply: {
          type: 'string',
          description: 'Natural tutor conversational response in the target language (1-3 sentences). MUST ask a contextual follow-up question.',
        },
        translation: {
          type: 'string',
          description: 'Concise English translation of reply. Use natural meaning, not transliteration. Return an empty string for English target language.',
        },
        corrections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              original: {
                type: 'string',
                description: 'The exact incorrect phrase or word spoken by the user.',
              },
              corrected: {
                type: 'string',
                description: 'The corrected phrase or word in the target language.',
              },
              reason: {
                type: 'string',
                description: 'Gently explain why it is wrong and how to fix it.',
              },
            },
            required: ['original', 'corrected', 'reason'],
          },
          description: 'Corrections for important grammar mistakes only. Max 3 corrections.',
        },
        newWords: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              word: {
                type: 'string',
                description: 'A new vocabulary word useful in this context.',
              },
              meaning: {
                type: 'string',
                description: 'Simple definition of the word.',
              },
            },
            required: ['word', 'meaning'],
          },
          description: 'At most 2 useful vocabulary words to introduce. Empty if none.',
        },
        score: {
          type: 'object',
          properties: {
            grammar: {
              type: 'integer',
              description: 'Grammar score from 0 to 100.',
            },
            fluency: {
              type: 'integer',
              description: 'Fluency score from 0 to 100.',
            },
          },
          required: ['grammar', 'fluency'],
        },
      },
      required: ['reply', 'translation', 'corrections', 'newWords', 'score'],
    };

    // 5. Build the API payload
    const payload = {
      systemInstruction: {
        parts: [{text: enhancedSystemPrompt}],
      },
      contents: contents,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
      },
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;

    try {
      logger.info(TAG, 'Sending request to Gemini API...');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.warn(TAG, `[LLM] provider=gemini failed status=${response.status}: ${errorText}`);
        throw new Error(`Gemini API returned status ${response.status}`);
      }

      const responseData = await response.json();
      logger.info(TAG, 'Gemini response received.');

      // Extract JSON string from Gemini response candidates
      const rawText = responseData.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
        logger.warn(TAG, '[LLM] provider=gemini failed - malformed response');
        throw new Error('Malformed Gemini response structure');
      }

      return {
        rawText,
      };
    } catch (error: any) {
      if (error.message && error.message.includes('Gemini API')) {
        throw error;
      }
      logger.warn(TAG, `[LLM] provider=gemini failed network/parse error: ${error.message}`);
      throw new Error(`Gemini network/parse failure: ${error.message}`);
    }
  }

  /**
   * Adapter for legacy analyzeUtterance interface method (used by LanguageCoachService).
   */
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
      const parsed = JSON.parse(result.rawText);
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
    } catch (e) {
      logger.error(TAG, 'Legacy analyzeUtterance failed to parse response JSON', e);
      return {
        correctedText: params.transcript,
        hasErrors: false,
        errors: [],
        assistantReply: "I couldn't respond right now.",
      };
    }
  }

  /**
   * Opening generator interface method.
   */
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
