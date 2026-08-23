import {FallbackLLMService} from '../FallbackLLMService';
import type {ILLMService} from '../ILLMService';
import {ConversationManager} from '../../../core/conversation/ConversationManager';

describe('FallbackLLMService', () => {
  let groqMock: jest.Mocked<ILLMService>;
  let openRouterMock: jest.Mocked<ILLMService>;
  let geminiMock: jest.Mocked<ILLMService>;
  let fallbackService: FallbackLLMService;

  const validResponseText = JSON.stringify({
    reply: 'That is great to hear! What did you do next?',
    translation: '',
    corrections: [],
    newWords: [],
    score: {grammar: 90, fluency: 85},
  });

  beforeEach(() => {
    groqMock = {
      initialize: jest.fn().mockResolvedValue(undefined),
      isReady: jest.fn().mockReturnValue(true),
      destroy: jest.fn(),
      generateCoachResponse: jest.fn(),
      analyzeUtterance: jest.fn(),
      generateOpening: jest.fn(),
    };

    openRouterMock = {
      initialize: jest.fn().mockResolvedValue(undefined),
      isReady: jest.fn().mockReturnValue(true),
      destroy: jest.fn(),
      generateCoachResponse: jest.fn(),
      analyzeUtterance: jest.fn(),
      generateOpening: jest.fn(),
    };

    geminiMock = {
      initialize: jest.fn().mockResolvedValue(undefined),
      isReady: jest.fn().mockReturnValue(true),
      destroy: jest.fn(),
      generateCoachResponse: jest.fn(),
      analyzeUtterance: jest.fn(),
      generateOpening: jest.fn(),
    };

    fallbackService = new FallbackLLMService([
      {name: 'groq', service: groqMock},
      {name: 'openrouter', service: openRouterMock},
      {name: 'gemini', service: geminiMock},
    ]);
  });

  it('calls only Groq if Groq succeeds', async () => {
    groqMock.generateCoachResponse.mockResolvedValue({rawText: validResponseText});

    const result = await fallbackService.generateCoachResponse({
      transcript: 'I went to the store',
      systemPrompt: 'prompt',
      history: [],
    });

    expect(result.rawText).toBe(validResponseText);
    expect(groqMock.generateCoachResponse).toHaveBeenCalledTimes(1);
    expect(openRouterMock.generateCoachResponse).not.toHaveBeenCalled();
    expect(geminiMock.generateCoachResponse).not.toHaveBeenCalled();
  });

  it('falls back to OpenRouter when Groq fails with HTTP 429', async () => {
    groqMock.generateCoachResponse.mockRejectedValue(new Error('Groq API error status=429: Rate limit'));
    openRouterMock.generateCoachResponse.mockResolvedValue({rawText: validResponseText});

    const result = await fallbackService.generateCoachResponse({
      transcript: 'I went to the store',
      systemPrompt: 'prompt',
      history: [],
    });

    expect(result.rawText).toBe(validResponseText);
    expect(groqMock.generateCoachResponse).toHaveBeenCalledTimes(1);
    expect(openRouterMock.generateCoachResponse).toHaveBeenCalledTimes(1);
    expect(geminiMock.generateCoachResponse).not.toHaveBeenCalled();
  });

  it('falls back to Gemini when both Groq and OpenRouter fail', async () => {
    groqMock.generateCoachResponse.mockRejectedValue(new Error('Groq API key missing'));
    openRouterMock.generateCoachResponse.mockRejectedValue(new Error('OpenRouter API error status=500'));
    geminiMock.generateCoachResponse.mockResolvedValue({rawText: validResponseText});

    const result = await fallbackService.generateCoachResponse({
      transcript: 'I went to the store',
      systemPrompt: 'prompt',
      history: [],
    });

    expect(result.rawText).toBe(validResponseText);
    expect(groqMock.generateCoachResponse).toHaveBeenCalledTimes(1);
    expect(openRouterMock.generateCoachResponse).toHaveBeenCalledTimes(1);
    expect(geminiMock.generateCoachResponse).toHaveBeenCalledTimes(1);
  });

  it('throws final error if all providers fail', async () => {
    groqMock.generateCoachResponse.mockRejectedValue(new Error('Groq failed'));
    openRouterMock.generateCoachResponse.mockRejectedValue(new Error('OpenRouter failed'));
    geminiMock.generateCoachResponse.mockRejectedValue(new Error('Gemini failed'));

    await expect(
      fallbackService.generateCoachResponse({
        transcript: 'I went to the store',
        systemPrompt: 'prompt',
        history: [],
      }),
    ).rejects.toThrow('All LLM providers failed');
  });

  describe('Critical Regression Test: History duplicate prevention during fallback', () => {
    it('produces exactly 1 user message and 1 assistant message when Groq fails and OpenRouter succeeds', async () => {
      groqMock.generateCoachResponse.mockRejectedValue(new Error('Groq API error status=429'));
      openRouterMock.generateCoachResponse.mockResolvedValue({rawText: validResponseText});

      const manager = new ConversationManager(fallbackService, {
        proficiency: 'beginner',
        targetLanguage: 'en',
        nativeLanguage: 'hi',
        topic: 'free',
      });

      const result = await manager.processUtterance('I love coding');

      expect(result.reply).toBe('That is great to hear! What did you do next?');

      const history = manager.getHistory();
      expect(history).toHaveLength(2);
      expect(history[0].role).toBe('user');
      expect(history[0].text).toBe('I love coding');
      expect(history[1].role).toBe('assistant');
      expect(history[1].text).toBe('That is great to hear! What did you do next?');
    });

    it('produces 0 additional history messages if all providers fail', async () => {
      groqMock.generateCoachResponse.mockRejectedValue(new Error('Groq failed'));
      openRouterMock.generateCoachResponse.mockRejectedValue(new Error('OpenRouter failed'));
      geminiMock.generateCoachResponse.mockRejectedValue(new Error('Gemini failed'));

      const manager = new ConversationManager(fallbackService, {
        proficiency: 'beginner',
        targetLanguage: 'en',
        nativeLanguage: 'hi',
        topic: 'free',
      });

      const result = await manager.processUtterance('I love coding');

      expect(result.reply).toBe("I couldn't respond right now.");

      const history = manager.getHistory();
      expect(history).toHaveLength(0);
    });
  });
});
