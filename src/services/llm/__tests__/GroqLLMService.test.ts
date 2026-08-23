import {GroqLLMService} from '../GroqLLMService';
import Config from 'react-native-config';

describe('GroqLLMService', () => {
  let service: GroqLLMService;
  const originalFetch = global.fetch;

  beforeAll(() => {
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Config.GROQ_API_KEY = 'test-groq-key';
    Config.GROQ_MODEL = 'llama-3.3-70b-versatile';
    service = new GroqLLMService();
    service.initialize();
  });

  it('sets ready status correctly', () => {
    expect(service.isReady()).toBe(true);
    service.destroy();
    expect(service.isReady()).toBe(false);
  });

  it('successfully returns Groq response', async () => {
    const mockOutput = {
      reply: 'Great job!',
      translation: '',
      corrections: [],
      newWords: [],
      score: {grammar: 90, fluency: 85},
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
      transcript: 'Hello',
      systemPrompt: 'System instruction',
      history: [{role: 'user', text: 'Hi', timestamp: 123}],
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(options.headers.Authorization).toBe('Bearer test-groq-key');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('llama-3.3-70b-versatile');
    expect(body.messages).toHaveLength(3);
    expect(body.messages[0]).toEqual({role: 'system', content: 'System instruction'});
    expect(body.messages[1]).toEqual({role: 'user', content: 'Hi'});
    expect(body.messages[2]).toEqual({role: 'user', content: 'Hello'});

    expect(JSON.parse(response.rawText)).toEqual(mockOutput);
  });

  it('throws error when GROQ_API_KEY is missing', async () => {
    Config.GROQ_API_KEY = '';

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('Groq API key is missing');

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('throws error on HTTP 429 rate limit', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => 'Rate limit exceeded',
    });

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('Groq API error status=429');
  });

  it('throws error on HTTP 500 server error', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    });

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('Groq API error status=500');
  });

  it('throws error on network failure', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network connection timeout'));

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('Groq network/parse failure');
  });

  it('throws error on malformed response structure', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({choices: []}),
    });

    await expect(
      service.generateCoachResponse({
        transcript: 'Hello',
        systemPrompt: 'System',
        history: [],
      }),
    ).rejects.toThrow('Malformed response structure from Groq');
  });
});
