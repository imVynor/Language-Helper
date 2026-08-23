/**
 * ConversationScreen — The voice conversation interface.
 *
 * Professional redesign:
 *   - Clean typography & hierarchy
 *   - No fake AI messages for thinking state
 *   - Sleek Feather icons for back, play, error, mic
 *   - Robust, deterministic session reopening logic
 *   - Dynamic theme integration
 */

import React, {useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  AppState,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RouteProp} from '@react-navigation/native';
import {useConversation} from '../hooks/useConversation';
import {useOnboardingStore} from '../stores/onboardingStore';
import {useMicPermission} from '../hooks/useMicPermission';
import {MessageBubble} from '../components/conversation/MessageBubble';
import {MicrophoneButton} from '../components/conversation/MicrophoneButton';
import {LiveTranscript} from '../components/conversation/LiveTranscript';
import {Icon} from '../components/common/Icon';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../constants';
import type {RootStackParamList} from '../navigation/types';
import type {Message} from '../types/conversation';
import type {StructuredCorrection, VocabularyWord, ConversationScore} from '../core/conversation/ConversationTypes';
import {getLanguageByCode} from '../types/language';
import {logger} from '../utils/logger';
import {getConversationMessageText} from '../utils/messageDisplay';
import {useTheme} from '../context/ThemeContext';

type ConversationScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Conversation'
>;

type ConversationScreenRouteProp = RouteProp<RootStackParamList, 'Conversation'>;

interface Props {
  navigation: ConversationScreenNavigationProp;
  route: ConversationScreenRouteProp;
}

// ─── Sub-Components ────────────────────────────────────────────

const ThinkingIndicator: React.FC = () => {
  const {theme} = useTheme();
  return (
    <View style={styles.thinkingContainer}>
      <Text style={[styles.thinkingLabel, {color: theme.textSecondary}]}>Tutor</Text>
      <View
        style={[
          styles.thinkingBubble,
          {backgroundColor: theme.surfaceElevated, borderColor: theme.border},
        ]}>
        <ActivityIndicator size="small" color={theme.accent} />
        <Text style={[styles.thinkingText, {color: theme.textSecondary}]}>
          Thinking...
        </Text>
      </View>
    </View>
  );
};

const CorrectionBlock: React.FC<{corrections: StructuredCorrection[]}> = ({corrections}) => {
  const {theme} = useTheme();
  if (corrections.length === 0) return null;
  const displayCorrections = corrections.slice(0, 3);

  return (
    <View
      style={[
        styles.correctionBlock,
        {
          backgroundColor: theme.correctionHighlight,
          borderLeftColor: theme.correctionBorder,
          borderColor: theme.border,
        },
      ]}>
      <View style={styles.blockHeaderRow}>
        <Icon name="check-circle" size={13} color={theme.warning} />
        <Text style={[styles.correctionHeaderLabel, {color: theme.warning}]}>
          CORRECTION FEEDBACK
        </Text>
      </View>
      {displayCorrections.map((c, i) => (
        <View key={i} style={styles.correctionRow}>
          <Text style={[styles.correctionSubLabel, {color: theme.textSecondary}]}>
            You said
          </Text>
          <Text style={[styles.correctionOriginal, {color: theme.error}]}>
            "{c.original}"
          </Text>

          <Text style={[styles.correctionSubLabel, styles.betterSubLabel, {color: theme.accent}]}>
            Better
          </Text>
          <Text style={[styles.correctionCorrected, {color: theme.accent}]}>
            "{c.corrected}"
          </Text>

          {c.reason ? (
            <View style={styles.correctionReasonContainer}>
              <Text style={[styles.correctionSubLabel, {color: theme.textSecondary}]}>
                Why
              </Text>
              <Text style={[styles.correctionReason, {color: theme.textSecondary}]}>
                {c.reason}
              </Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
};

const VocabularyBlock: React.FC<{words: VocabularyWord[]}> = ({words}) => {
  const {theme} = useTheme();
  if (words.length === 0) return null;

  return (
    <View
      style={[
        styles.vocabBlock,
        {
          backgroundColor: theme.vocabHighlight,
          borderLeftColor: theme.vocabBorder,
          borderColor: theme.border,
        },
      ]}>
      <View style={styles.blockHeaderRow}>
        <Icon name="book" size={13} color={theme.vocabBorder} />
        <Text style={[styles.vocabLabel, {color: theme.vocabBorder}]}>
          KEY VOCABULARY
        </Text>
      </View>
      {words.map((w, i) => (
        <View key={i} style={styles.vocabRow}>
          <Text style={[styles.vocabWord, {color: theme.text}]}>{w.word}</Text>
          <Text style={[styles.vocabMeaning, {color: theme.textSecondary}]}>
            {w.meaning}
          </Text>
        </View>
      ))}
    </View>
  );
};

const ScorePill: React.FC<{score: ConversationScore}> = ({score}) => {
  const {theme} = useTheme();
  return (
    <View style={styles.scoreRow}>
      <View style={[styles.scoreItem, {backgroundColor: theme.surfaceElevated}]}>
        <View
          style={[
            styles.scoreBar,
            {backgroundColor: theme.accent, width: `${Math.max(4, score.grammar)}%`},
          ]}
        />
        <Text style={[styles.scoreText, {color: theme.textSecondary}]}>
          Grammar {score.grammar}%
        </Text>
      </View>
      <View style={[styles.scoreItem, styles.scoreItemRight, {backgroundColor: theme.surfaceElevated}]}>
        <View
          style={[
            styles.scoreBar,
            styles.scoreBarFluency,
            {backgroundColor: '#6366F1', width: `${Math.max(4, score.fluency)}%`},
          ]}
        />
        <Text style={[styles.scoreText, {color: theme.textSecondary}]}>
          Fluency {score.fluency}%
        </Text>
      </View>
    </View>
  );
};

// ─── Main Screen ───────────────────────────────────────────────

export const ConversationScreen: React.FC<Props> = ({navigation, route}) => {
  const {theme} = useTheme();
  const {conversationId, isNewSession} = route.params || {};
  const flatListRef = useRef<FlatList>(null);
  const isNearBottomRef = useRef(true);
  const initializedRef = useRef(false);

  const {
    messages,
    micState,
    partialTranscript,
    structuredCorrections,
    vocabulary,
    conversationScore,
    currentTopic,
    createNewSession,
    loadExistingSession,
    startListening,
    stopListening,
    cancelListening,
    playMessage,
    destroy,
    resetErrors,
  } = useConversation();

  const {nativeLanguage, targetLanguage, proficiency, hindiDisplayMode} = useOnboardingStore();
  const {requestPermission} = useMicPermission();

  const targetLang = getLanguageByCode(targetLanguage || 'en');

  // Start new session or load existing session deterministically on mount
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (isNewSession || !conversationId) {
      logger.info('ConversationScreen', 'Initializing genuinely new session');
      createNewSession(targetLanguage || 'en', nativeLanguage || 'en');
    } else {
      logger.info('ConversationScreen', `Reopening existing session: ${conversationId}`);
      loadExistingSession(conversationId);
    }
  }, [conversationId, isNewSession, targetLanguage, nativeLanguage, createNewSession, loadExistingSession]);

  // Cleanup on unmount — stop mic if active, release ASR resources
  useEffect(() => {
    return () => {
      destroy();
    };
  }, [destroy]);

  // Handle app backgrounding — stop mic to avoid leaking AudioRecord
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState.match(/inactive|background/) && micState === 'listening') {
        cancelListening();
      }
    });
    return () => subscription.remove();
  }, [micState, cancelListening]);

  const handleMicPress = useCallback(async () => {
    switch (micState) {
      case 'idle':
      case 'error':
        resetErrors();
        const permResult = await requestPermission();
        if (permResult.status !== 'granted') {
          return;
        }
        await startListening();
        break;

      case 'loading':
        break;

      case 'listening':
        await stopListening(
          'local-user',
          nativeLanguage || 'en',
          targetLanguage || 'en',
          proficiency || 'beginner',
        );
        break;

      case 'processing':
        cancelListening();
        break;

      case 'ai_speaking':
        cancelListening();
        const retryResult = await requestPermission();
        if (retryResult.status === 'granted') {
          await startListening();
        }
        break;
    }
  }, [
    micState,
    nativeLanguage,
    targetLanguage,
    proficiency,
    startListening,
    stopListening,
    cancelListening,
    requestPermission,
    resetErrors,
  ]);

  const scrollToBottom = useCallback((force = false) => {
    if (force || isNearBottomRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({animated: true});
      }, 100);
    }
  }, []);

  const handleScroll = (event: any) => {
    const {layoutMeasurement, contentOffset, contentSize} = event.nativeEvent;
    const paddingToBottom = 80;
    const isBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;
    isNearBottomRef.current = isBottom;
  };

  // Auto-scroll on new messages
  useEffect(() => {
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      const isUserMsg = lastMsg.role === 'user';
      scrollToBottom(isUserMsg);
    }
  }, [messages, scrollToBottom]);

  // Auto-scroll when thinking indicator appears
  useEffect(() => {
    if (micState === 'processing') {
      scrollToBottom(true);
    }
  }, [micState, scrollToBottom]);

  // Auto-scroll when corrections/vocabulary arrive
  useEffect(() => {
    if (structuredCorrections.length > 0 || vocabulary.length > 0) {
      scrollToBottom(false);
    }
  }, [structuredCorrections.length, vocabulary.length, scrollToBottom]);

  const renderHeader = () => (
    <View style={[styles.header, {borderBottomColor: theme.border}]}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        accessibilityLabel="Go back to sessions"
        accessibilityRole="button">
        <Icon name="arrow-left" size={20} color={theme.text} />
      </TouchableOpacity>
      <View style={styles.headerCenter}>
        <Text style={[styles.headerTitle, {color: theme.text}]}>
          {targetLang?.name || 'English'}
        </Text>
        <Text style={[styles.headerSubtitle, {color: theme.textSecondary}]}>
          {currentTopic === 'free' ? 'Free Conversation' : currentTopic}
        </Text>
      </View>
      <View style={styles.backButton} />
    </View>
  );

  const renderEmptyState = () => {
    if (!isNewSession && conversationId) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="small" color={theme.accent} />
          <Text style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
            Loading session...
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Icon name="message-circle" size={36} color={theme.textMuted} />
        <Text style={[styles.emptyTitle, {color: theme.text}]}>Starting session...</Text>
        <Text style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
          Tap the microphone when you are ready to speak.
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (micState === 'processing') {
      return <ThinkingIndicator />;
    }
    return null;
  };

  const renderMessage = ({item}: {item: Message}) => {
    const displayText = getConversationMessageText(
      item.originalText,
      targetLanguage || 'en',
      hindiDisplayMode,
    );

    return (
      <View style={styles.messageWrapper}>
        <MessageBubble
          role={item.role}
          text={displayText}
          correctedText={item.correctedText}
          translatedText={item.translatedText}
          targetLanguage={targetLanguage || 'en'}
          onPlayPress={
            item.role === 'assistant'
              ? () => playMessage(item.originalText, targetLanguage || 'en')
              : undefined
          }
        />
        {item.role === 'user' &&
          structuredCorrections.length > 0 &&
          messages.indexOf(item) === messages.length - 2 ? (
            <CorrectionBlock corrections={structuredCorrections} />
          ) : null}
        {item.role === 'assistant' &&
          messages.indexOf(item) === messages.length - 1 ? (
            <>
              {vocabulary.length > 0 ? <VocabularyBlock words={vocabulary} /> : null}
              {conversationScore ? <ScorePill score={conversationScore} /> : null}
            </>
          ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      {renderHeader()}

      {/* Conversation messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        style={styles.messageList}
        contentContainerStyle={[
          styles.messageListContent,
          messages.length === 0 && styles.messageListEmpty,
        ]}
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={renderFooter}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      />

      {/* Error message banner */}
      {micState === 'error' && (
        <View
          style={[
            styles.errorBanner,
            {backgroundColor: theme.errorLight, borderColor: theme.error},
          ]}>
          <Icon name="alert-circle" size={16} color={theme.error} />
          <Text style={[styles.errorText, {color: theme.error}]}>
            Could not access microphone. Please check permissions and tap to retry.
          </Text>
        </View>
      )}

      {/* Live transcript + microphone */}
      <View style={[styles.bottomSection, {backgroundColor: theme.background}]}>
        <LiveTranscript
          text={partialTranscript}
          isVisible={micState === 'listening' || micState === 'processing'}
        />
        <MicrophoneButton state={micState} onPress={handleMicPress} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FONT_SIZES.body,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.caption - 1,
    marginTop: 1,
    textTransform: 'capitalize',
  },
  messageList: {
    flex: 1,
  },
  messageListContent: {
    padding: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  messageListEmpty: {
    flex: 1,
    justifyContent: 'center',
  },
  messageWrapper: {
    marginBottom: SPACING.xs,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    gap: SPACING.xs + 2,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.bodyLarge,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: SPACING.xs,
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.bodySmall,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.xl,
  },
  thinkingContainer: {
    alignSelf: 'flex-start',
    marginBottom: SPACING.sm,
    maxWidth: '85%',
  },
  thinkingLabel: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderRadius: BORDER_RADIUS.md,
    borderBottomLeftRadius: BORDER_RADIUS.xs,
    borderWidth: 1,
  },
  thinkingText: {
    fontSize: FONT_SIZES.caption,
  },
  blockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: SPACING.xs,
  },
  correctionBlock: {
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm,
    borderLeftWidth: 3,
    borderWidth: 1,
  },
  correctionHeaderLabel: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.bold,
    letterSpacing: 0.6,
  },
  correctionRow: {
    marginBottom: SPACING.xs,
  },
  correctionSubLabel: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 3,
    marginBottom: 1,
  },
  betterSubLabel: {},
  correctionOriginal: {
    fontSize: FONT_SIZES.bodySmall,
    textDecorationLine: 'line-through',
    flexWrap: 'wrap',
  },
  correctionCorrected: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.semibold,
    flexWrap: 'wrap',
  },
  correctionReasonContainer: {
    marginTop: 2,
  },
  correctionReason: {
    fontSize: FONT_SIZES.caption,
    lineHeight: 17,
    flexWrap: 'wrap',
  },
  vocabBlock: {
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm,
    borderLeftWidth: 3,
    borderWidth: 1,
  },
  vocabLabel: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.bold,
    letterSpacing: 0.6,
  },
  vocabRow: {
    marginBottom: SPACING.xs,
  },
  vocabWord: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.bold,
    flexWrap: 'wrap',
  },
  vocabMeaning: {
    fontSize: FONT_SIZES.caption,
    lineHeight: 17,
    flexWrap: 'wrap',
  },
  scoreRow: {
    flexDirection: 'row',
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  scoreItem: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  scoreItemRight: {},
  scoreBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 3,
  },
  scoreBarFluency: {},
  scoreText: {
    position: 'absolute',
    top: -14,
    left: 0,
    fontSize: FONT_SIZES.tiny,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.xs,
    padding: SPACING.sm + 2,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    gap: SPACING.xs + 2,
  },
  errorText: {
    flex: 1,
    fontSize: FONT_SIZES.caption,
    lineHeight: 16,
  },
  bottomSection: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xs,
  },
});
