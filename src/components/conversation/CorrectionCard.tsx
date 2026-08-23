/**
 * CorrectionCard — clean, professional language correction display.
 *
 * Displays:
 *   - Original phrase (struck through)
 *   - Better recommendation
 *   - Clear concise grammar/usage explanation
 */

import React, {useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../../constants';
import type {ErrorCorrection} from '../../types/conversation';
import {useTheme} from '../../context/ThemeContext';
import {Icon} from '../common/Icon';

interface CorrectionCardProps {
  originalText?: string;
  correctedText: string;
  errors: ErrorCorrection[];
  showNativeExplanation?: boolean;
}

export const CorrectionCard: React.FC<CorrectionCardProps> = ({
  correctedText,
  errors,
  showNativeExplanation = false,
}) => {
  const {theme} = useTheme();
  const [expanded, setExpanded] = useState(false);

  if (errors.length === 0) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.correctionHighlight,
          borderLeftColor: theme.correctionBorder,
          borderColor: theme.border,
        },
      ]}>
      {/* Better section */}
      <View style={styles.betterSection}>
        <View style={styles.headerRow}>
          <Icon name="check-circle" size={14} color={theme.accent} />
          <Text style={[styles.betterLabel, {color: theme.accent}]}>Better phrasing</Text>
        </View>
        <Text style={[styles.betterText, {color: theme.text}]}>{correctedText}</Text>
      </View>

      {/* Expand / Why toggle */}
      <TouchableOpacity
        style={styles.toggle}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={expanded ? 'Hide correction details' : 'Show correction explanation'}>
        <Text style={[styles.toggleText, {color: theme.textSecondary}]}>
          {expanded
            ? 'Hide explanation'
            : `Why? (${errors.length} ${errors.length === 1 ? 'correction' : 'corrections'})`}
        </Text>
        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={14}
          color={theme.textSecondary}
        />
      </TouchableOpacity>

      {/* Expanded details */}
      {expanded ? (
        <View style={[styles.detailsSection, {borderTopColor: theme.border}]}>
          {errors.map((error, index) => (
            <View key={index} style={styles.errorRow}>
              <View style={styles.errorHeader}>
                <View
                  style={[
                    styles.badge,
                    {backgroundColor: theme.surfaceElevated, borderColor: theme.border},
                  ]}>
                  <Text style={[styles.badgeText, {color: theme.warning}]}>
                    {error.type}
                  </Text>
                </View>
              </View>

              <View style={styles.replacementRow}>
                <Text style={[styles.originalText, {color: theme.error}]}>
                  {error.original}
                </Text>
                <Icon name="arrow-right" size={12} color={theme.textMuted} style={styles.arrow} />
                <Text style={[styles.replacementText, {color: theme.accent}]}>
                  {error.replacement}
                </Text>
              </View>

              <Text style={[styles.explanation, {color: theme.textSecondary}]}>
                {error.explanation}
              </Text>

              {showNativeExplanation && error.nativeLanguageExplanation ? (
                <Text style={[styles.nativeExplanation, {color: theme.textMuted}]}>
                  {error.nativeLanguageExplanation}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginVertical: SPACING.xs,
    borderLeftWidth: 3,
    borderWidth: 1,
  },
  betterSection: {
    marginBottom: SPACING.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.xs,
  },
  betterLabel: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  betterText: {
    fontSize: FONT_SIZES.body,
    fontWeight: FONT_WEIGHTS.medium,
    lineHeight: 22,
    flexWrap: 'wrap',
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    gap: 4,
  },
  toggleText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.medium,
  },
  detailsSection: {
    marginTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.sm,
  },
  errorRow: {
    marginBottom: SPACING.sm,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: SPACING.xs + 2,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.xs,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  replacementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  originalText: {
    fontSize: FONT_SIZES.bodySmall,
    textDecorationLine: 'line-through',
    fontWeight: FONT_WEIGHTS.medium,
  },
  arrow: {
    marginHorizontal: SPACING.xs,
  },
  replacementText: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  explanation: {
    fontSize: FONT_SIZES.caption,
    lineHeight: 18,
    flexWrap: 'wrap',
  },
  nativeExplanation: {
    fontSize: FONT_SIZES.caption,
    lineHeight: 18,
    marginTop: 2,
    fontStyle: 'italic',
    flexWrap: 'wrap',
  },
});
