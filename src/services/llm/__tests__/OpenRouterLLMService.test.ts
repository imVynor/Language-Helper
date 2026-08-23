import {OpenRouterLLMService} from '../OpenRouterLLMService';
import Config from 'react-native-config';

describe('OpenRouterLLMService', () => {
  let service: OpenRouterLLMService;
  const originalFetch = global.fetch;

  beforeAll(() => {
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Config.OPENROUTER_API_KEY = 'test-openrouter-key';
    Config.OPENROUTER_MODEL = 'meta-llama/llama-3-70b-instruct';
    service = new OpenRouterLLMService();
    service.initialize();
  });

  it('sets ready status correctly', () => {
    expect(service.isReady()).toBe(true);
    service.destroy();
    expect(service.isReady()).toBe(false);
  });

  it('successfully returns OpenRouter response', async () => {
    const mockOutput = {
      reply: 'Hello from OpenRouter!',
      translation: '',
      corrections: [],
      newWords: [],
      score: {grammar: 95, fluency: 90},
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify(mockOutput),
            },
          },
        ],
      }),
    });

    const response = await service.generateCoachResponse({
      transcript: 'Testing',
      systemPrompt: 'System prompt',
      history: [],
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(options.headers.Authorization).toBe('Bearer test-openrouter-key');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('meta-llama/llama-3-70b-instruct');

    expect(JSON.parse(response.rawText)).toEqual(mockOutput);
  });

  it('throws error when OPENROUTER_API_KEY is missing', async () => {
    Config.OPENROUTER_API_KEY = '';

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('OpenRouter API key is missing');

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('throws error when OPENROUTER_MODEL is missing', async () => {
    Config.OPENROUTER_MODEL = '';

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('OpenRouter model is missing');

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('throws error on HTTP 429 rate limit', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => 'Quota exceeded',
    });

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('OpenRouter API error status=429');
  });

  it('throws error on network failure', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Connection lost'));

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('OpenRouter network/parse failure');
  });
});
