import {RealLLMService} from '../RealLLMService';
import Config from 'react-native-config';

describe('RealLLMService', () => {
  let service: RealLLMService;
  const originalFetch = global.fetch;

  beforeAll(() => {
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Config.GEMINI_API_KEY = 'test-api-key';
    service = new RealLLMService();
    service.initialize();
  });

  describe('isReady / initialize / destroy', () => {
    it('sets ready status correctly', () => {
      expect(service.isReady()).toBe(true);
      service.destroy();
      expect(service.isReady()).toBe(false);
    });
  });

  describe('generateCoachResponse', () => {
    it('sends correct API request structure and returns output', async () => {
      const mockResult = {
        reply: 'Hi! That is great to hear.',
        corrections: [],
        newWords: [],
        score: {grammar: 95, fluency: 90},
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify(mockResult),
                  },
                ],
              },
            },
          ],
        }),
      });

      const response = await service.generateCoachResponse({
        transcript: 'I feel good today',
        systemPrompt: 'You are a helpful tutor.',
        history: [
          {role: 'assistant', text: 'Hello!', timestamp: 1234},
          {role: 'user', text: 'Hi', timestamp: 1235},
        ],
      });

      // Verify fetch was called with the correct URL
      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=test-api-key',
      );

      // Verify request payload options
      expect(options.method).toBe('POST');
      expect(options.headers).toEqual({'Content-Type': 'application/json'});

      const body = JSON.parse(options.body);
      
      // Verify system instruction is set
      expect(body.systemInstruction.parts[0].text).toContain('You are a helpful tutor.');
      expect(body.systemInstruction.parts[0].text).toContain('ADDITIONAL GUIDANCE FOR CONVERSATIONAL FLOW');

      // Verify history formatting (user -> user, assistant -> model) and latest transcript appended
      expect(body.contents).toHaveLength(3);
      expect(body.contents[0]).toEqual({role: 'model', parts: [{text: 'Hello!'}]});
      expect(body.contents[1]).toEqual({role: 'user', parts: [{text: 'Hi'}]});
      expect(body.contents[2]).toEqual({role: 'user', parts: [{text: 'I feel good today'}]});

      // Verify generation config response schema
      expect(body.generationConfig.responseMimeType).toBe('application/json');
      expect(body.generationConfig.responseSchema).toBeDefined();
      expect(body.generationConfig.responseSchema.type).toBe('object');
      expect(body.generationConfig.responseSchema.required).toContain('reply');

      // Verify output
      expect(JSON.parse(response.rawText)).toEqual(mockResult);
    });

    it('throws error if API key is missing', async () => {
      Config.GEMINI_API_KEY = ''; // Clear key

      await expect(
        service.generateCoachResponse({
          transcript: 'test',
          systemPrompt: 'prompt',
          history: [],
        }),
      ).rejects.toThrow('Gemini API key is missing');

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('handles network error and throws failure error', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(
        service.generateCoachResponse({
          transcript: 'test',
          systemPrompt: 'prompt',
          history: [],
        }),
      ).rejects.toThrow('Gemini network/parse failure');

      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('handles HTTP error status codes and throws status error', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => 'Bad Request',
      });

      await expect(
        service.generateCoachResponse({
          transcript: 'test',
          systemPrompt: 'prompt',
          history: [],
        }),
      ).rejects.toThrow('Gemini API returned status 400');

      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('analyzeUtterance (legacy)', () => {
    it('adapts context and formats responses correctly', async () => {
      const mockResult = {
        reply: 'Hi!',
        corrections: [{original: 'go', corrected: 'went', reason: 'past tense'}],
        newWords: [],
        score: {grammar: 80, fluency: 80},
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify(mockResult),
                  },
                ],
              },
            },
          ],
        }),
      });

      const legacyContext: ConversationContextData = {
        topic: 'free',
        targetLanguage: 'en',
        nativeLanguage: 'hi',
        proficiency: 'beginner',
        history: [{role: 'assistant', text: 'Hello', id: '1', timestamp: 123}],
      };

      const result = await service.analyzeUtterance({
        transcript: 'Yesterday I go',
        targetLanguage: 'en',
        nativeLanguage: 'hi',
        proficiency: 'beginner',
        context: legacyContext,
      });

      expect(result.assistantReply).toBe('Hi!');
      expect(result.hasErrors).toBe(true);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toEqual({
        original: 'go',
        replacement: 'went',
        explanation: 'past tense',
        type: 'grammar',
      });
    });
  });

  describe('generateOpening', () => {
    it('returns correct opening for travel topic in en', async () => {
      const opening = await service.generateOpening({
        topic: 'travel',
        targetLanguage: 'en',
        nativeLanguage: 'hi',
        proficiency: 'beginner',
      });
      expect(opening).toBe("Let's talk about travel! Where did you go on your last trip?");
    });
  });
});
