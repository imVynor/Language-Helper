/**
 * MessageBubble — displays a single message in the conversation.
 *
 * Professional redesign:
 * - Clean distinct cards for User & Tutor
 * - Proper Feather icon for "Play again"
 * - Hindi text + optional English translation
 * - Full dark mode support
 */

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../../constants';
import type {MessageRole} from '../../types/conversation';
import {useTheme} from '../../context/ThemeContext';
import {Icon} from '../common/Icon';

interface MessageBubbleProps {
  role: MessageRole;
  text: string;
  correctedText?: string | null;
  translatedText?: string | null;
  targetLanguage?: string;
  onPlayPress?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  role,
  text,
  translatedText,
  targetLanguage,
  onPlayPress,
}) => {
  const {theme} = useTheme();
  const isUser = role === 'user';
  const showTranslation = !isUser && Boolean(translatedText) && targetLanguage !== 'en';

  return (
    <View
      style={[
        styles.container,
        isUser ? styles.userContainer : styles.aiContainer,
      ]}>
      <Text
        style={[
          styles.label,
          {color: isUser ? theme.accent : theme.textSecondary},
          isUser ? styles.userLabel : styles.aiLabel,
        ]}>
        {isUser ? 'You' : 'Tutor'}
      </Text>

      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? theme.userBubble : theme.aiBubble,
            borderColor: theme.border,
          },
          isUser ? styles.userBubble : styles.aiBubble,
        ]}>
        <Text style={[styles.text, {color: theme.text}]}>
          {text}
        </Text>

        {/* Translation for tutor response in non-English mode */}
        {showTranslation ? (
          <View
            style={[
              styles.translationSection,
              {borderTopColor: theme.border},
            ]}>
            <Text style={[styles.translationLabel, {color: theme.textMuted}]}>
              English
            </Text>
            <Text style={[styles.translationText, {color: theme.textSecondary}]}>
              {translatedText}
            </Text>
          </View>
        ) : null}

        {/* Play Again button for assistant messages */}
        {!isUser && onPlayPress ? (
          <TouchableOpacity
            style={[
              styles.playButton,
              {backgroundColor: theme.surfaceElevated, borderColor: theme.border},
            ]}
            onPress={onPlayPress}
            activeOpacity={0.7}
            accessibilityLabel="Play response audio again"
            accessibilityRole="button">
            <Icon name="volume-2" size={13} color={theme.accent} />
            <Text style={[styles.playButtonText, {color: theme.accent}]}>
              Play again
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
    maxWidth: '88%',
  },
  userContainer: {
    alignSelf: 'flex-end',
  },
  aiContainer: {
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
    marginBottom: SPACING.xs - 1,
    paddingHorizontal: 2,
    letterSpacing: 0.3,
  },
  userLabel: {
    textAlign: 'right',
  },
  aiLabel: {
    textAlign: 'left',
  },
  bubble: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  userBubble: {
    borderBottomRightRadius: BORDER_RADIUS.xs,
  },
  aiBubble: {
    borderBottomLeftRadius: BORDER_RADIUS.xs,
  },
  text: {
    fontSize: FONT_SIZES.body,
    lineHeight: 22,
    flexWrap: 'wrap',
  },
  translationSection: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.xs + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  translationLabel: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  translationText: {
    fontSize: FONT_SIZES.bodySmall,
    lineHeight: 19,
    flexWrap: 'wrap',
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
    gap: 5,
  },
  playButtonText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
  },
});
