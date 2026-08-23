/**
 * LiveTranscript — displays partial transcript as the user speaks.
 */

import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../../constants';
import {useTheme} from '../../context/ThemeContext';

interface LiveTranscriptProps {
  text: string;
  isVisible: boolean;
}

export const LiveTranscript: React.FC<LiveTranscriptProps> = ({
  text,
  isVisible,
}) => {
  const {theme} = useTheme();

  if (!isVisible || !text) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderColor: theme.accent,
        },
      ]}>
      <Text style={[styles.label, {color: theme.accent}]}>Listening</Text>
      <Text style={[styles.text, {color: theme.text}]}>{text}</Text>
      <View style={[styles.cursor, {backgroundColor: theme.accent}]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    minHeight: 44,
  },
  label: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.bold,
    marginRight: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  text: {
    fontSize: FONT_SIZES.bodySmall,
    lineHeight: 20,
    flex: 1,
  },
  cursor: {
    width: 2,
    height: 16,
    marginLeft: 3,
    opacity: 0.8,
  },
});
