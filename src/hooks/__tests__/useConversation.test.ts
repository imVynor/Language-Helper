import {useConversation} from '../useConversation';
import {useConversationStore} from '../../stores/conversationStore';
import {useSettingsStore} from '../../stores/settingsStore';
import {useOnboardingStore} from '../../stores/onboardingStore';

// ─── Mocks ───────────────────────────────────────────────────

// Mock react's hook functions to test the hook as a controller
jest.mock('react', () => {
  return {
    useCallback: (fn: any) => fn,
    useRef: (initial: any) => ({ current: initial }),
    useSyncExternalStore: (subscribe: any, getSnapshot: any) => getSnapshot(),
    useEffect: (_fn: any) => {},
    useState: (initial: any) => [typeof initial === 'function' ? initial() : initial, jest.fn()],
    useDebugValue: () => {},
    useMemo: (fn: any) => fn(),
  };
});

// Mock Service Container
const mockSpeechRecognition = {
  initialize: jest.fn().mockResolvedValue(undefined),
  startListening: jest.fn().mockResolvedValue(undefined),
  stopListening: jest.fn().mockResolvedValue('hello world'),
  cancelListening: jest.fn(),
  destroy: jest.fn(),
  getState: jest.fn().mockReturnValue('ready'),
  setEventHandlers: jest.fn(),
};

const mockTts = {
  speak: jest.fn().mockResolvedValue(undefined),
  stop: jest.fn(),
  isSpeaking: jest.fn().mockReturnValue(false),
  initialize: jest.fn(),
};

jest.mock('../../services/ServiceContainer', () => {
  return {
    ServiceContainer: {
      getInstance: () => ({
        speechRecognition: mockSpeechRecognition,
        tts: mockTts,
        llm: {},
      }),
    },
  };
});

// Mock Conversation Manager
const mockProcessUtterance = jest.fn();
const mockGenerateOpening = jest.fn();
const mockReset = jest.fn();
const mockUpdateConfig = jest.fn();

jest.mock('../../database/repositories/MessageRepository', () => {
  return {
    MessageRepository: jest.fn().mockImplementation(() => {
      return {
        create: jest.fn().mockResolvedValue(undefined),
        getByConversationId: jest.fn().mockResolvedValue([]),
      };
    }),
  };
});

jest.mock('../../database/repositories/SessionRepository', () => {
  return {
    SessionRepository: jest.fn().mockImplementation(() => {
      return {
        createSession: jest.fn().mockResolvedValue(undefined),
        getAllSessions: jest.fn().mockResolvedValue([]),
        getSessionById: jest.fn().mockResolvedValue({
          id: 'conv-1',
          title: 'New conversation',
          targetLanguage: 'en',
          nativeLanguage: 'hi',
        }),
        updateSessionTitleAndTimestamp: jest.fn().mockResolvedValue(undefined),
        updateSessionTimestamp: jest.fn().mockResolvedValue(undefined),
        deleteSession: jest.fn().mockResolvedValue(undefined),
      };
    }),
  };
});

jest.mock('../../core/conversation/ConversationManager', () => {
  return {
    ConversationManager: jest.fn().mockImplementation(() => {
      return {
        processUtterance: mockProcessUtterance,
        generateOpening: mockGenerateOpening,
        reset: mockReset,
        updateConfig: mockUpdateConfig,
        loadHistory: jest.fn(),
      };
    }),
  };
});

describe('useConversation Hook', () => {
  let hook: ReturnType<typeof useConversation>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Reset Zustand stores to default values
    useConversationStore.getState().reset();
    useSettingsStore.setState({
      ttsEnabled: true,
      ttsRate: 1.0,
      showCorrections: true,
      darkMode: false,
    });
    useOnboardingStore.setState({
      targetLanguage: 'en',
      nativeLanguage: 'hi',
      proficiency: 'beginner',
    });

    mockSpeechRecognition.getState.mockReturnValue('ready');

    // Instantiate hook
    hook = useConversation();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('startConversation', () => {
    it('sets conversation ID and topic, generates opening, and speaks it', async () => {
      mockGenerateOpening.mockResolvedValue('Hello and welcome!');
      
      await hook.startConversation('free', 'user-1', 'en');

      const store = useConversationStore.getState();
      expect(store.conversationId).toBeDefined();
      expect(store.currentTopic).toBe('free');
      expect(mockReset).toHaveBeenCalled();
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        topic: 'free',
        targetLanguage: 'en',
      });
      expect(mockGenerateOpening).toHaveBeenCalledWith('free');
      expect(store.messages).toHaveLength(1);
      expect(store.messages[0].originalText).toBe('Hello and welcome!');
      expect(store.messages[0].role).toBe('assistant');
      expect(mockTts.speak).toHaveBeenCalledWith('Hello and welcome!', 'en');
    });

    it('generates opening but does not speak if TTS is disabled', async () => {
      useSettingsStore.setState({ttsEnabled: false});
      mockGenerateOpening.mockResolvedValue('Hello and welcome!');
      
      await hook.startConversation('free', 'user-1', 'en');

      expect(mockTts.speak).not.toHaveBeenCalled();
      expect(useConversationStore.getState().messages).toHaveLength(1);
    });
  });

  describe('startListening', () => {
    it('stops active TTS, sets state to loading, initializes ASR, and starts listening', async () => {
      mockTts.isSpeaking.mockReturnValue(true);
      
      await hook.startListening();

      expect(mockTts.stop).toHaveBeenCalled();
      expect(useConversationStore.getState().micState).toBe('loading');
      expect(mockSpeechRecognition.initialize).toHaveBeenCalledWith('en');
      expect(mockSpeechRecognition.setEventHandlers).toHaveBeenCalled();
      expect(mockSpeechRecognition.startListening).toHaveBeenCalled();
    });

    it('sets up ASR callbacks and registers partial transcripts for current session', async () => {
      await hook.startListening();

      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];
      expect(handlers.onPartialTranscript).toBeDefined();
      expect(handlers.onFinalTranscript).toBeDefined();
      expect(handlers.onStateChange).toBeDefined();
      expect(handlers.onError).toBeDefined();

      // Trigger partial transcript
      handlers.onPartialTranscript('hello');
      expect(useConversationStore.getState().partialTranscript).toBe('hello');
    });

    it('onPartialTranscript ignores events from stale sessions', async () => {
      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      // Stop/Cancel the first session so we can start a new one
      hook.cancelListening();

      // Start a second listening session
      await hook.startListening();

      // Trigger callback from first session (stale session closure)
      handlers.onPartialTranscript('stale partial');
      
      // Should not update store
      expect(useConversationStore.getState().partialTranscript).toBe('');
    });
  });

  describe('onFinalTranscript (auto-finalize)', () => {
    it('appends user message, calls LLM, appends assistant message, and speaks it via TTS', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockProcessUtterance.mockResolvedValue({
        reply: 'I am doing great!',
        translation: 'I am doing great!',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      await handlers.onFinalTranscript('hello how are you');

      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(2);
      expect(store.messages[0].role).toBe('user');
      expect(store.messages[0].originalText).toBe('hello how are you');
      
      expect(mockProcessUtterance).toHaveBeenCalledWith('hello how are you');
      expect(store.messages[1].role).toBe('assistant');
      expect(store.messages[1].originalText).toBe('I am doing great!');
      expect(store.messages[1].translatedText).toBe('I am doing great!');
      expect(mockTts.speak).toHaveBeenCalledWith('I am doing great!', 'en');
      expect(store.micState).toBe('idle');
    });

    it('stores translatedText on assistant messages when the LLM returns a Hindi translation', async () => {
      useOnboardingStore.setState({
        targetLanguage: 'hi',
        nativeLanguage: 'en',
        proficiency: 'beginner',
      });
      useConversationStore.setState({conversationId: 'conv-1'});
      mockProcessUtterance.mockResolvedValue({
        reply: 'बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?',
        translation: 'Very good! How was your day?',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      await handlers.onFinalTranscript('नमस्ते');

      const store = useConversationStore.getState();
      expect(store.messages[1].translatedText).toBe('Very good! How was your day?');
      expect(mockTts.speak).toHaveBeenCalledWith('बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?', 'hi');
    });

    it('ignores empty transcripts and goes back to idle', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});

      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      await handlers.onFinalTranscript('  ');

      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(0);
      expect(mockProcessUtterance).not.toHaveBeenCalled();
      expect(store.micState).toBe('idle');
    });

    it('appends fallback AI message on LLM failure', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockProcessUtterance.mockRejectedValue(new Error('LLM connection error'));

      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      await handlers.onFinalTranscript('hello');

      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(2);
      expect(store.messages[0].role).toBe('user');
      expect(store.messages[0].originalText).toBe('hello');
      
      expect(store.messages[1].role).toBe('assistant');
      expect(store.messages[1].originalText).toBe("Sorry, I couldn't process that right now.");
      expect(store.micState).toBe('idle');
    });

    it('ignores auto-finalize if session has already been processed', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockProcessUtterance.mockResolvedValue({
        reply: 'reply',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      const handlers = mockSpeechRecognition.setEventHandlers.mock.calls[0][0];

      // First call processes
      await handlers.onFinalTranscript('hello');
      
      // Clear mocks to count calls in second trigger
      mockProcessUtterance.mockClear();

      // Second call (duplicate) should be ignored
      await handlers.onFinalTranscript('hello');

      expect(mockProcessUtterance).not.toHaveBeenCalled();
    });
  });

  describe('stopListening', () => {
    it('resolves stopListening and processes returned transcript', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockSpeechRecognition.getState.mockReturnValue('listening');
      mockSpeechRecognition.stopListening.mockResolvedValue('manual transcript');
      mockProcessUtterance.mockResolvedValue({
        reply: 'manual reply',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      await hook.stopListening('user-1', 'hi', 'en', 'beginner');

      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(2);
      expect(store.messages[0].originalText).toBe('manual transcript');
      expect(store.messages[1].originalText).toBe('manual reply');
    });

    it('triggers fallback processing timeout after 2 seconds if final event does not arrive', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockSpeechRecognition.getState.mockReturnValue('listening');
      
      // stopListening native promise hangs/takes too long
      let resolveStop: any;
      mockSpeechRecognition.stopListening.mockImplementation(() => {
        return new Promise<string>((resolve) => {
          resolveStop = resolve;
        });
      });

      mockProcessUtterance.mockResolvedValue({
        reply: 'fallback reply',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      
      // Set partial transcript after startListening (since startListening resets it)
      useConversationStore.setState({partialTranscript: 'partial transcript'});

      // Call stopListening (which hangs)
      const stopPromise = hook.stopListening('user-1', 'hi', 'en', 'beginner');

      // Fast forward time by 2 seconds and flush async promises
      await jest.advanceTimersByTimeAsync(2000);

      // Verify fallback processed the partial transcript
      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(2);
      expect(store.messages[0].originalText).toBe('partial transcript');
      expect(store.messages[1].originalText).toBe('fallback reply');

      // Resolve the original stop Listening call
      resolveStop('resolved text');
      await stopPromise;

      // Verify no duplicate processing occurred (still only 2 messages total)
      expect(useConversationStore.getState().messages).toHaveLength(2);
    });

    it('prevents duplicate processing if stopListening resolves before timeout', async () => {
      useConversationStore.setState({conversationId: 'conv-1'});
      mockSpeechRecognition.getState.mockReturnValue('listening');
      mockSpeechRecognition.stopListening.mockResolvedValue('resolved transcript');
      
      mockProcessUtterance.mockResolvedValue({
        reply: 'resolved reply',
        corrections: [],
        vocabulary: [],
        score: {grammar: 0, fluency: 0},
      });

      await hook.startListening();
      await hook.stopListening('user-1', 'hi', 'en', 'beginner');

      // Verify it processed the resolved transcript
      const store = useConversationStore.getState();
      expect(store.messages).toHaveLength(2);
      expect(store.messages[0].originalText).toBe('resolved transcript');

      // Fast forward 2 seconds
      jest.advanceTimersByTime(2000);

      // Verify no duplicate processing from timeout (still only 2 messages)
      expect(useConversationStore.getState().messages).toHaveLength(2);
    });
  });

  describe('cancelListening', () => {
    it('cancels listening and resets store fields', () => {
      useConversationStore.setState({
        micState: 'listening',
        partialTranscript: 'partial',
        vocabulary: [{word: 'test', meaning: 'test'}],
      });

      hook.cancelListening();

      expect(mockSpeechRecognition.cancelListening).toHaveBeenCalled();
      const store = useConversationStore.getState();
      expect(store.micState).toBe('idle');
      expect(store.partialTranscript).toBe('');
      expect(store.vocabulary).toHaveLength(0);
    });
  });

  describe('destroy', () => {
    it('stops TTS, cancels listening, and destroys speech recognition service', () => {
      hook.destroy();

      expect(mockTts.stop).toHaveBeenCalled();
      expect(mockSpeechRecognition.cancelListening).toHaveBeenCalled();
      expect(mockSpeechRecognition.destroy).toHaveBeenCalled();
    });
  });
});
