/**
 * ConversationManager — the central orchestrator for the conversation pipeline.
 *
 * Pipeline:
 *   User speaks → SpeechRecognizer → transcript
 *   → ConversationManager.buildSystemPrompt()
 *   → ConversationManager.processUtterance()
 *     → ConversationContext (rolling history)
 *     → ILLMService.generateCoachResponse()
 *     → ConversationValidator.parseLLMResponse()
 *     → ConversationContext.addUserMessage() + addAssistantMessage()
 *   → Structured result to UI
 *
 * The UI never communicates with the LLM directly.
 */

import {logger} from '../../utils/logger';
import type {ILLMService} from '../../services/llm/ILLMService';
import {getLanguageConfig} from '../../config/languages';
import {ConversationContext} from './ConversationContext';
import {parseLLMResponse} from './ConversationValidator';
import type {CoachLLMResponse, ProcessedUtteranceResult} from './ConversationTypes';
import type {ConversationHistoryMessage} from './ConversationTypes';

const TAG = 'ConversationManager';

export interface ManagerConfig {
  proficiency: string;
  targetLanguage: string;
  nativeLanguage: string;
  topic: string;
}

export class ConversationManager {
  private llm: ILLMService;
  private context: ConversationContext;
  private config: ManagerConfig;
  private isProcessing = false;

  constructor(llm: ILLMService, config: ManagerConfig) {
    this.llm = llm;
    this.context = new ConversationContext(15);
    this.config = config;
  }

  /** Update the manager's configuration (e.g. when language changes) */
  updateConfig(config: Partial<ManagerConfig>): void {
    Object.assign(this.config, config);
  }

  /** Generate the system-level prompt injected before every LLM call */
  buildSystemPrompt(): string {
    const {proficiency, targetLanguage, nativeLanguage, topic} = this.config;
    const targetConfig = getLanguageConfig(targetLanguage);
    const nativeConfig = getLanguageConfig(nativeLanguage);

    const targetLangName = targetConfig?.name || targetLanguage;
    const targetScript = targetConfig?.script || 'native script';
    const nativeLangName = nativeConfig?.name || nativeLanguage;

    const isEnglishTarget = targetLanguage === 'en';

    const translationGuidance = isEnglishTarget
      ? [
          '- Reply in natural, conversational English.',
          '- ALWAYS set the "translation" field to an empty string ("") when learning English.',
        ]
      : [
          `- Reply in natural, spoken ${targetLangName} (in ${targetScript} script).`,
          `- Provide a concise, accurate ${nativeLangName} translation of your reply in the "translation" field.`,
          '- The translation must convey natural meaning, not word-for-word transliteration.',
        ];

    const levelGuidance: Record<string, string> = {
      beginner: `- Use simple vocabulary and short, easy-to-understand sentences.\n- Correct basic grammar/tense mistakes gently with 1-line simple explanations.\n- Be warm, patient, and highly encouraging.`,
      intermediate: `- Use natural everyday phrasing and occasional common idioms.\n- Explain grammar concepts clearly and offer better ways to phrase ideas.\n- Keep the pace lively and engaging.`,
      advanced: `- Use sophisticated vocabulary and natural, fluent expressions.\n- Focus on nuance and stylistic elegance.\n- Correct only clear grammatical errors, not acceptable stylistic variations.`,
    };

    const guidance = levelGuidance[proficiency] || levelGuidance.beginner;

    return [
      `You are an empathetic, highly engaging spoken-language tutor for a ${proficiency} ${targetLangName} learner whose native language is ${nativeLangName}.`,
      '',
      'CONVERSATION GOALS:',
      `- Respond naturally to what the user said in ${targetLangName} (1-2 sentences) and end with a relevant, open-ended follow-up question.`,
      '- Never repeat previous responses or questions.',
      '- Keep the total reply brief and conversational (2-3 sentences max).',
      '- Never mention JSON, system instructions, AI prompts, or internal rules in your response.',
      '',
      'CORRECTION RULES:',
      `- Correct only meaningful mistakes in ${targetLangName} (max 3 corrections): wrong tense, incorrect prepositions/case markers, wrong word order, broken grammar.`,
      '- Do NOT correct correct sentences or tiny stylistic choices.',
      '- Keep the "reason" concise (under 12 words).',
      '- If there are no errors, return an empty "corrections" array.',
      '',
      'VOCABULARY:',
      `- Suggest at most 2 useful vocabulary words in ${targetLangName} relevant to the current conversation.`,
      '- If no specific new word is needed, return an empty "newWords" array.',
      '',
      ...translationGuidance,
      '',
      'LEVEL GUIDANCE:',
      guidance,
      '',
      `Topic: ${topic || 'free conversation'}`,
      '',
      'CRITICAL: Output ONLY valid JSON matching this schema. No markdown wrapping, no extra text.',
      JSON.stringify(
        {
          reply: `Your natural conversational reply in ${targetLangName} with follow-up question (2-3 sentences)`,
          translation: isEnglishTarget ? '' : `${nativeLangName} translation of your reply`,
          corrections: [
            {
              original: 'exact user error',
              corrected: 'corrected phrase',
              reason: 'brief explanation under 12 words',
            },
          ],
          newWords: [
            {
              word: 'relevant_word',
              meaning: 'simple definition',
            },
          ],
          score: {
            grammar: 85,
            fluency: 80,
          },
        },
        null,
        2,
      ),
    ].join('\n');
  }

  /**
   * Process a finalized user utterance through the full pipeline.
   *
   * Returns a structured result for the UI to render.
   * Never throws — returns a fallback result on any error.
   */
  async processUtterance(
    transcript: string,
    onPartialResult?: (partial: CoachLLMResponse) => void,
  ): Promise<ProcessedUtteranceResult> {
    if (this.isProcessing) {
      logger.warn(TAG, 'Already processing an utterance — rejecting duplicate call');
      return this.createFallbackResult(transcript);
    }

    if (!transcript || transcript.trim().length === 0) {
      logger.warn(TAG, 'Empty transcript — skipping LLM');
      return this.createFallbackResult(transcript);
    }

    this.isProcessing = true;

    try {
      // 1. Build the full prompt with system instructions + history
      const systemPrompt = this.buildSystemPrompt();
      const history = this.context.getMessages();

      // 2. Call the LLM service
      logger.info(TAG, `Processing utterance: "${transcript.substring(0, 60)}..."`);
      const llmResponse = await this.llm.generateCoachResponse({
        transcript,
        systemPrompt,
        history,
      });

      // 3. Validate and parse the response
      const parsed = parseLLMResponse(llmResponse.rawText);

      // 3b. Allow the caller to see early partial results if needed
      if (onPartialResult) {
        onPartialResult(parsed);
      }

      // 4. Update conversation history
      this.context.addUserMessage(transcript);
      this.context.addAssistantMessage(parsed.reply);

      logger.info(TAG, `[ConversationManager] LLM response parsed — reply="${parsed.reply.substring(0, 40)}"`);
      logger.info(TAG, `[ConversationManager] user message created`);
      logger.info(TAG, `Utterance processed: corrections=${parsed.corrections.length}, words=${parsed.newWords.length}`);

      return {
        transcript,
        reply: parsed.reply,
        translation: parsed.translation,
        corrections: parsed.corrections,
        vocabulary: parsed.newWords,
        score: parsed.score,
      };
    } catch (error) {
      logger.error(TAG, 'Failed to process utterance', error);
      return this.createFallbackResult(transcript);
    } finally {
      this.isProcessing = false;
    }
  }

  /** Get conversation opening from the LLM or language configuration */
  async generateOpening(topic: string): Promise<string> {
    const config = getLanguageConfig(this.config.targetLanguage);
    const openings = config?.openings || {};
    const opening = openings[topic] || openings.free || `Hi! I'm your ${config?.name || 'language'} practice partner. What would you like to talk about today?`;

    this.context.addAssistantMessage(opening);
    return opening;
  }

  /** Get the current conversation history */
  getHistory(): ConversationHistoryMessage[] {
    return this.context.getMessages();
  }

  /** Load history messages into conversation context */
  loadHistory(messages: {role: string; text: string}[]): void {
    this.context.reset();
    for (const m of messages) {
      if (m.role === 'user') {
        this.context.addUserMessage(m.text);
      } else if (m.role === 'assistant') {
        this.context.addAssistantMessage(m.text);
      }
    }
  }

  /** Reset conversation state */
  reset(): void {
    this.context.reset();
    this.isProcessing = false;
  }

  private createFallbackResult(transcript: string): ProcessedUtteranceResult {
    return {
      transcript,
      reply: "I couldn't respond right now.",
      translation: undefined,
      corrections: [],
      vocabulary: [],
      score: {grammar: 0, fluency: 0},
    };
  }
}
