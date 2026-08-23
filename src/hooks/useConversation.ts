/**
 * useConversation — primary hook for managing the conversation flow.
 *
 * Encapsulates the entire interaction pipeline:
 *   Start listening → capture transcript → ConversationManager → LLM → corrections → AI reply → TTS
 *
 * Uses ConversationManager as the central orchestrator.
 * The UI never talks to the LLM directly.
 *
 * IMPORTANT: Screens should never access ServiceContainer directly.
 * Use the methods exposed here to maintain the service abstraction.
 */

import {useCallback, useRef} from 'react';
import {useConversationStore} from '../stores/conversationStore';
import {useSettingsStore} from '../stores/settingsStore';
import {useOnboardingStore} from '../stores/onboardingStore';
import {ServiceContainer} from '../services/ServiceContainer';
import {ConversationManager} from '../core/conversation/ConversationManager';
import {MessageRepository} from '../database/repositories/MessageRepository';
import {SessionRepository} from '../database/repositories/SessionRepository';
import type {Message} from '../types/conversation';
import {generateId} from '../utils/generateId';
import {logger} from '../utils/logger';

// Singleton ConversationManager shared across renders
let conversationManager: ConversationManager | null = null;

function getManager(): ConversationManager {
  if (!conversationManager) {
    const services = ServiceContainer.getInstance();
    conversationManager = new ConversationManager(services.llm, {
      proficiency: 'beginner',
      targetLanguage: 'en',
      nativeLanguage: 'en',
      topic: 'free',
    });
  }
  return conversationManager;
}

export function useConversation() {
  const store = useConversationStore();
  const services = ServiceContainer.getInstance();

  // Session refs to guarantee safety across render boundaries and native events
  const currentSessionIdRef = useRef<string | null>(null);
  const sessionProcessedRef = useRef<string | null>(null);
  const isRecordingRef = useRef<boolean>(false);
  const fallbackTimerRef = useRef<NodeJS.Timeout | null>(null);
  const startedKeyRef = useRef<string | null>(null);

  const playMessage = useCallback(
    async (text: string, language: string) => {
      if (!text) return;
      try {
        if (services.tts.isSpeaking()) {
          services.tts.stop();
        }
        await services.tts.speak(text, language);
      } catch (error) {
        logger.error('LanguageHelperPipeline', 'TTS replay failed (non-fatal)', error);
      }
    },
    [services],
  );

  const createNewSession = useCallback(
    async (targetLang: string, nativeLang: string): Promise<string> => {
      const currentStore = useConversationStore.getState();
      currentStore.reset();

      const conversationId = generateId();
      currentStore.setConversationId(conversationId);
      currentStore.setCurrentTopic('free');

      const now = Date.now();
      const sessionRepo = new SessionRepository();
      await sessionRepo.createSession({
        id: conversationId,
        userId: 'local-user',
        title: 'New conversation',
        createdAt: now,
        updatedAt: now,
        targetLanguage: targetLang,
        nativeLanguage: nativeLang,
      });

      const mgr = getManager();
      mgr.reset();
      mgr.updateConfig({
        topic: 'free',
        targetLanguage: targetLang,
        nativeLanguage: nativeLang,
      });

      const opening = await mgr.generateOpening('free');

      const openingMessage: Message = {
        id: generateId(),
        conversationId,
        role: 'assistant',
        originalText: opening,
        timestamp: Date.now(),
      };

      currentStore.addMessage(openingMessage);

      const msgRepo = new MessageRepository();
      await msgRepo.create({
        id: openingMessage.id,
        conversationId: openingMessage.conversationId,
        role: 'assistant',
        originalText: openingMessage.originalText,
        correctedText: null,
        translatedText: null,
        timestamp: openingMessage.timestamp,
      });

      const currentSettings = useSettingsStore.getState();
      if (currentSettings.ttsEnabled) {
        currentStore.setMicState('ai_speaking');
        try {
          await services.tts.speak(opening, targetLang);
        } catch (error) {
          logger.error('LanguageHelperPipeline', 'TTS opening speech failed (non-fatal)', error);
        }
        currentStore.setMicState('idle');
      }

      return conversationId;
    },
    [services],
  );

  const loadExistingSession = useCallback(async (sessionId: string) => {
    const currentStore = useConversationStore.getState();
    if (currentStore.conversationId === sessionId && currentStore.messages.length > 0) {
      return;
    }

    currentStore.reset();
    currentStore.setConversationId(sessionId);
    currentStore.setCurrentTopic('free');

    const sessionRepo = new SessionRepository();
    const session = await sessionRepo.getSessionById(sessionId);

    const msgRepo = new MessageRepository();
    const dbMessages = await msgRepo.getByConversationId(sessionId);

    const formattedMessages: Message[] = dbMessages.map(m => ({
      id: m.id,
      conversationId: m.conversationId,
      role: m.role as 'user' | 'assistant',
      originalText: m.originalText,
      correctedText: m.correctedText ?? undefined,
      translatedText: m.translatedText ?? undefined,
      timestamp: m.timestamp,
    }));

    useConversationStore.setState({
      messages: formattedMessages,
      micState: 'idle',
      partialTranscript: '',
      latestCorrection: null,
      structuredCorrections: [],
      vocabulary: [],
      conversationScore: null,
    });

    const mgr = getManager();
    mgr.reset();
    mgr.updateConfig({
      topic: 'free',
      targetLanguage: session?.targetLanguage || 'en',
      nativeLanguage: session?.nativeLanguage || 'en',
    });

    mgr.loadHistory(
      formattedMessages.map(m => ({
        role: m.role,
        text: m.originalText,
      })),
    );
  }, []);

  const startConversation = useCallback(
    async (topic: string, _userId: string, language: string) => {
      const key = `${topic}-${language}`;
      const currentStore = useConversationStore.getState();
      if (startedKeyRef.current === key && currentStore.messages.length > 0) {
        logger.info('LanguageHelperPipeline', `[Pipeline] Conversation already started for key ${key}, skipping duplicate opening.`);
        return;
      }
      startedKeyRef.current = key;

      logger.info('LanguageHelperPipeline', `[Pipeline] startConversation: topic=${topic}, language=${language}`);
      
      currentStore.reset();

      const conversationId = generateId();
      currentStore.setConversationId(conversationId);
      currentStore.setCurrentTopic(topic);

      const mgr = getManager();
      mgr.reset();
      mgr.updateConfig({
        topic,
        targetLanguage: language,
      });

      const opening = await mgr.generateOpening(topic);

      const openingMessage: Message = {
        id: generateId(),
        conversationId,
        role: 'assistant',
        originalText: opening,
        timestamp: Date.now(),
      };

      currentStore.addMessage(openingMessage);

      const currentSettings = useSettingsStore.getState();
      if (currentSettings.ttsEnabled) {
        currentStore.setMicState('ai_speaking');
        try {
          await services.tts.speak(opening, language);
        } catch (error) {
          logger.error('LanguageHelperPipeline', 'TTS opening speech failed (non-fatal)', error);
        }
        currentStore.setMicState('idle');
      }
    },
    [services],
  );

  /**
   * Process a finalized transcript through the ConversationManager pipeline.
   *
   * Shared by both stopListening (manual stop) and onFinalTranscript
   * handler in startListening (auto-finalize).
   */
  const processTranscript = useCallback(
    async (
      transcript: string,
      conversationId: string,
      targetLanguage: string,
      nativeLanguage: string,
      proficiency: string,
      sessionId: string,
    ): Promise<void> => {
      logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] processTranscript entered. text="${transcript}"`);

      const mgr = getManager();
      mgr.updateConfig({
        targetLanguage,
        nativeLanguage,
        proficiency,
      });

      // ── 1. Add user message IMMEDIATELY (before LLM) ─────────
      // The user message must appear even if the LLM fails.
      logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] Adding user message to store`);
      const userMessage: Message = {
        id: generateId(),
        conversationId,
        role: 'user',
        originalText: transcript,
        correctedText: undefined,
        timestamp: Date.now(),
      };
      
      // Get the latest store to avoid stale closures
      const currentStore = useConversationStore.getState();
      currentStore.addMessage(userMessage);

      // Persist user message to SQLite & update Session title/timestamp
      try {
        const msgRepo = new MessageRepository();
        await msgRepo.create({
          id: userMessage.id,
          conversationId: userMessage.conversationId,
          role: 'user',
          originalText: userMessage.originalText,
          correctedText: null,
          translatedText: null,
          timestamp: userMessage.timestamp,
        });

        const sessionRepo = new SessionRepository();
        const currentSession = await sessionRepo.getSessionById(conversationId);
        let title = currentSession?.title;
        if (!title || title === 'New conversation') {
          const trimmed = transcript.trim();
          title = trimmed.length > 35 ? `${trimmed.substring(0, 35)}...` : trimmed;
        }
        await sessionRepo.updateSessionTitleAndTimestamp(conversationId, title, Date.now());
      } catch (dbErr) {
        logger.error('LanguageHelperPipeline', 'Failed to save user message to SQLite', dbErr);
      }

      // ── 2. Call LLM via ConversationManager ─────────────────
      currentStore.setMicState('processing');
      logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] Calling LLM processUtterance`);
      
      let result;
      try {
        result = await mgr.processUtterance(transcript);
        logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] LLM response received successfully`);
      } catch (llmError) {
        logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] LLM processing failed`, llmError);
        
        // Add fallback AI message so user message remains visible
        const fallbackMessage: Message = {
          id: generateId(),
          conversationId,
          role: 'assistant',
          originalText: "Sorry, I couldn't process that right now.",
          timestamp: Date.now(),
        };
        const latestStore = useConversationStore.getState();
        latestStore.addMessage(fallbackMessage);
        latestStore.setMicState('idle');

        try {
          const msgRepo = new MessageRepository();
          await msgRepo.create({
            id: fallbackMessage.id,
            conversationId: fallbackMessage.conversationId,
            role: 'assistant',
            originalText: fallbackMessage.originalText,
            correctedText: null,
            translatedText: null,
            timestamp: fallbackMessage.timestamp,
          });
        } catch {}
        return;
      }

      // Read latest store state again
      const latestStore = useConversationStore.getState();

      // Show corrections inline
      if (result.corrections.length > 0) {
        latestStore.setStructuredCorrections(result.corrections);
      }

      // Show vocabulary
      if (result.vocabulary.length > 0) {
        latestStore.setVocabulary(result.vocabulary);
      }

      // Show scores
      if (result.score.grammar > 0 || result.score.fluency > 0) {
        latestStore.setConversationScore(result.score);
      }

      // ── 3. Add AI response message ──────────────────────────
      logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] Adding assistant message to store`);
      logger.info('LanguageHelperPipeline', `[Translation] targetLanguage=${targetLanguage} translation="${result.translation || ''}"`);
      const assistantMessage: Message = {
        id: generateId(),
        conversationId,
        role: 'assistant',
        originalText: result.reply,
        translatedText: result.translation || undefined,
        timestamp: Date.now(),
      };
      latestStore.addMessage(assistantMessage);

      // Persist AI response message to SQLite
      try {
        const msgRepo = new MessageRepository();
        await msgRepo.create({
          id: assistantMessage.id,
          conversationId: assistantMessage.conversationId,
          role: 'assistant',
          originalText: assistantMessage.originalText,
          correctedText: null,
          translatedText: assistantMessage.translatedText ?? null,
          timestamp: assistantMessage.timestamp,
        });
        const sessionRepo = new SessionRepository();
        await sessionRepo.updateSessionTimestamp(conversationId, Date.now());
      } catch (dbErr) {
        logger.error('LanguageHelperPipeline', 'Failed to save assistant message to SQLite', dbErr);
      }

      // ── 4. Speak the AI reply via TTS ───────────────────────
      const currentSettings = useSettingsStore.getState();
      if (currentSettings.ttsEnabled && result.reply) {
        latestStore.setMicState('ai_speaking');
        try {
          await services.tts.speak(result.reply, targetLanguage);
        } catch (ttsError) {
          logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] TTS failed (non-fatal)`, ttsError);
        }
      }

      latestStore.setMicState('idle');
      latestStore.setPartialTranscript('');
    },
    [services],
  );

  const startListening = useCallback(async () => {
    logger.info('LanguageHelperPipeline', '[Pipeline] startListening entered');

    // If already recording or processing, ignore
    const currentStore = useConversationStore.getState();
    if (isRecordingRef.current || currentStore.micState === 'loading' || currentStore.micState === 'processing') {
      logger.warn('LanguageHelperPipeline', '[Pipeline] Already recording or processing. Ignoring startListening.');
      return;
    }

    // Generate unique sessionId for this recording session
    const sessionId = generateId();
    currentSessionIdRef.current = sessionId;
    isRecordingRef.current = true;

    try {
      // Stop TTS if speaking to prevent feedback
      if (services.tts.isSpeaking()) {
        services.tts.stop();
      }

      currentStore.setMicState('loading');
      currentStore.setPartialTranscript('');
      currentStore.setLatestCorrection(null);
      currentStore.setStructuredCorrections([]);
      currentStore.setVocabulary([]);
      currentStore.setConversationScore(null);

      // Retrieve targetLanguage dynamically for this session
      const onboardingState = useOnboardingStore.getState();
      const currentLang = onboardingState.targetLanguage || 'en';

      logger.info('LanguageHelperPipeline', `[Pipeline] Ensuring ASR engine initialized for language: ${currentLang}`);
      await services.speechRecognition.initialize(currentLang);

      // Register event handlers for this specific session ID
      services.speechRecognition.setEventHandlers({
        onPartialTranscript: (text: string) => {
          // Guard: reject events from stale sessions
          if (currentSessionIdRef.current !== sessionId) {
            logger.warn('LanguageHelperPipeline', `[Pipeline] Stale partial event rejected. Expected: ${sessionId}, Actual: ${currentSessionIdRef.current}`);
            return;
          }
          const latestStore = useConversationStore.getState();
          latestStore.setPartialTranscript(text);
        },
        onFinalTranscript: async (text: string) => {
          logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] onFinalTranscript callback received. text="${text}"`);
          
          // Guard: reject events from stale sessions
          if (currentSessionIdRef.current !== sessionId) {
            logger.warn('LanguageHelperPipeline', `[Pipeline] Stale final event rejected. Expected: ${sessionId}, Actual: ${currentSessionIdRef.current}`);
            return;
          }

          // Guard: reject if this session was already processed (e.g. by stopListening fallback)
          if (sessionProcessedRef.current === sessionId) {
            logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] already processed, ignoring duplicate auto-finalize`);
            return;
          }

          // Mark session as processed immediately
          sessionProcessedRef.current = sessionId;
          isRecordingRef.current = false;

          // Clear any fallback timers running for this session
          if (fallbackTimerRef.current) {
            clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }

          const latestStore = useConversationStore.getState();
          const conversationId = latestStore.conversationId;
          if (!conversationId) {
            logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] No active conversationId found in store`);
            latestStore.setMicState('idle');
            return;
          }

          if (!text || text.trim().length === 0) {
            logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] Empty final transcript. Returning to idle.`);
            latestStore.setMicState('idle');
            return;
          }

          try {
            const currentOnboarding = useOnboardingStore.getState();
            await processTranscript(
              text,
              conversationId,
              currentOnboarding.targetLanguage || 'en',
              currentOnboarding.nativeLanguage || 'en',
              currentOnboarding.proficiency || 'beginner',
              sessionId,
            );
          } catch (err) {
            logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] processTranscript failed`, err);
            latestStore.setMicState('error');
          }
        },
        onStateChange: (state) => {
          if (currentSessionIdRef.current !== sessionId) return;
          const latestStore = useConversationStore.getState();
          if (state === 'listening') latestStore.setMicState('listening');
          else if (state === 'processing') latestStore.setMicState('processing');
          else if (state === 'ready' && latestStore.micState !== 'ai_speaking') latestStore.setMicState('idle');
          else if (state === 'error') latestStore.setMicState('error');
          else if (state === 'loading') latestStore.setMicState('loading');
        },
        onError: (error) => {
          if (currentSessionIdRef.current !== sessionId) return;
          logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${sessionId}] ASR error: ${error.code} — ${error.message}`);
          const latestStore = useConversationStore.getState();
          latestStore.setMicState('error');
          isRecordingRef.current = false;
        },
      });

      await services.speechRecognition.startListening();
    } catch (error) {
      const err = error as Error;
      logger.error('LanguageHelperPipeline', '[Pipeline] startListening failed', err);
      const latestStore = useConversationStore.getState();
      latestStore.setMicState('error');
      isRecordingRef.current = false;
    }
  }, [processTranscript, services]);

  const stopListening = useCallback(
    async (
      _userId: string,
      nativeLanguage: string,
      targetLanguage: string,
      proficiency: string,
    ) => {
      const activeSessionId = currentSessionIdRef.current;
      logger.info('LanguageHelperPipeline', `[Pipeline] stopListening entered. activeSessionId=${activeSessionId}`);

      if (!activeSessionId) {
        logger.warn('LanguageHelperPipeline', '[Pipeline] No active session ID found. Ignoring stopListening.');
        return;
      }

      if (!isRecordingRef.current) {
        logger.warn('LanguageHelperPipeline', '[Pipeline] Not currently recording. Ignoring stopListening.');
        return;
      }

      // Mark recording as stopped
      isRecordingRef.current = false;

      const storeState = useConversationStore.getState();
      storeState.setMicState('processing');

      // Set up the 2-second fallback timeout
      fallbackTimerRef.current = setTimeout(async () => {
        if (sessionProcessedRef.current !== activeSessionId) {
          logger.warn('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Fallback timeout triggered after 2 seconds without final event`);
          
          sessionProcessedRef.current = activeSessionId;
          const fallbackStore = useConversationStore.getState();
          const conversationId = fallbackStore.conversationId;
          const transcript = fallbackStore.partialTranscript || '';

          if (!conversationId) {
            fallbackStore.setMicState('idle');
            return;
          }

          if (transcript.trim().length > 0) {
            try {
              await processTranscript(
                transcript,
                conversationId,
                targetLanguage,
                nativeLanguage,
                proficiency,
                activeSessionId,
              );
            } catch (err) {
              logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Fallback processing failed`, err);
              fallbackStore.setMicState('error');
            }
          } else {
            logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Empty transcript on fallback. Returning to idle.`);
            fallbackStore.setMicState('idle');
          }
        }
      }, 2000);

      try {
        // Stop native listening and await final text
        const transcript = await services.speechRecognition.stopListening();
        logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Native stopListening resolved with text: "${transcript}"`);

        // Clear fallback timer
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }

        // If not already processed, process it now
        if (sessionProcessedRef.current !== activeSessionId) {
          sessionProcessedRef.current = activeSessionId;
          
          const latestStore = useConversationStore.getState();
          const conversationId = latestStore.conversationId;
          const finalTranscript = transcript || latestStore.partialTranscript || '';

          if (!conversationId) {
            latestStore.setMicState('idle');
            return;
          }

          if (finalTranscript.trim().length > 0) {
            await processTranscript(
              finalTranscript,
              conversationId,
              targetLanguage,
              nativeLanguage,
              proficiency,
              activeSessionId,
            );
          } else {
            logger.info('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Empty transcript on manual stop. Returning to idle.`);
            latestStore.setMicState('idle');
          }
        }
      } catch (error) {
        // Clear fallback timer
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }

        const err = error as Error;
        logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] stopListening failed`, err);
        const latestStore = useConversationStore.getState();
        
        // Fallback processing if error occurs but we have partial transcript
        if (sessionProcessedRef.current !== activeSessionId) {
          sessionProcessedRef.current = activeSessionId;
          const conversationId = latestStore.conversationId;
          const transcript = latestStore.partialTranscript || '';
          
          if (conversationId && transcript.trim().length > 0) {
            try {
              await processTranscript(
                transcript,
                conversationId,
                targetLanguage,
                nativeLanguage,
                proficiency,
                activeSessionId,
              );
              return;
            } catch (pErr) {
              logger.error('LanguageHelperPipeline', `[Pipeline] [Session: ${activeSessionId}] Fallback transcript process failed after native stop error`, pErr);
            }
          }
        }

        latestStore.setMicState('error');
      }
    },
    [processTranscript, services],
  );

  const cancelListening = useCallback(() => {
    logger.info('LanguageHelperPipeline', '[Pipeline] cancelListening entered');
    
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    currentSessionIdRef.current = null;
    isRecordingRef.current = false;

    services.speechRecognition.cancelListening();
    
    const latestStore = useConversationStore.getState();
    latestStore.setMicState('idle');
    latestStore.setPartialTranscript('');
    latestStore.setLatestCorrection(null);
    latestStore.setStructuredCorrections([]);
    latestStore.setVocabulary([]);
    latestStore.setConversationScore(null);
  }, [services]);

  const destroy = useCallback(() => {
    logger.info('LanguageHelperPipeline', '[Pipeline] destroy called');
    services.tts.stop();
    cancelListening();
    services.speechRecognition.destroy();
  }, [cancelListening, services]);

  const resetErrors = useCallback(() => {
    const latestStore = useConversationStore.getState();
    latestStore.setMicState('idle');
  }, []);

  return {
    messages: store.messages,
    micState: store.micState,
    partialTranscript: store.partialTranscript,
    latestCorrection: store.latestCorrection,
    structuredCorrections: store.structuredCorrections,
    vocabulary: store.vocabulary,
    conversationScore: store.conversationScore,
    conversationId: store.conversationId,
    currentTopic: store.currentTopic,
    isProcessing: store.isProcessing,

    startConversation,
    createNewSession,
    loadExistingSession,
    startListening,
    stopListening,
    cancelListening,
    playMessage,
    destroy,
    resetErrors,
    reset: store.reset,
  };
}
