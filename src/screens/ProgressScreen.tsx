/**
 * ProgressScreen — Learning dashboard.
 *
 * Real metrics, clean typography, theme integration.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useLearning} from '../hooks/useLearning';
import {ProgressBar} from '../components/common/ProgressBar';
import {Icon} from '../components/common/Icon';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../constants';
import type {RootStackParamList} from '../navigation/types';
import {useTheme} from '../context/ThemeContext';

type ProgressScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Progress'
>;

interface Props {
  navigation: ProgressScreenNavigationProp;
}

export const ProgressScreen: React.FC<Props> = ({navigation}) => {
  const {theme} = useTheme();
  const {progressStats, weaknesses, strengths} = useLearning();

  const hasData = progressStats && progressStats.sentencesSpoken > 0;

  const formatScore = (score: number): string => {
    return `${Math.round(score * 100)}%`;
  };

  const getScoreColor = (score: number): string => {
    if (score >= 0.7) return theme.success;
    if (score >= 0.4) return theme.warning;
    return theme.error;
  };

  const renderHeader = () => (
    <View style={[styles.header, {borderBottomColor: theme.border}]}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel="Go back">
        <Icon name="arrow-left" size={20} color={theme.text} />
      </TouchableOpacity>
      <Text style={[styles.headerTitle, {color: theme.text}]}>Learning Progress</Text>
      <View style={styles.backButton} />
    </View>
  );

  const renderMetrics = () => (
    <View style={styles.metricsRow}>
      <View
        style={[
          styles.metricCard,
          {backgroundColor: theme.surface, borderColor: theme.border},
        ]}>
        <Text style={[styles.metricValue, {color: theme.text}]}>
          {progressStats?.conversationTimeMinutes || 0}
        </Text>
        <Text style={[styles.metricLabel, {color: theme.textSecondary}]}>Minutes</Text>
      </View>
      <View
        style={[
          styles.metricCard,
          {backgroundColor: theme.surface, borderColor: theme.border},
        ]}>
        <Text style={[styles.metricValue, {color: theme.text}]}>
          {progressStats?.sentencesSpoken || 0}
        </Text>
        <Text style={[styles.metricLabel, {color: theme.textSecondary}]}>Sentences</Text>
      </View>
      <View
        style={[
          styles.metricCard,
          {backgroundColor: theme.surface, borderColor: theme.border},
        ]}>
        <Text style={[styles.metricValue, {color: theme.text}]}>
          {progressStats?.wordsSpoken || 0}
        </Text>
        <Text style={[styles.metricLabel, {color: theme.textSecondary}]}>Words</Text>
      </View>
    </View>
  );

  const renderArea = (
    label: string,
    score: number,
    iconName: string,
  ) => (
    <View style={styles.areaRow}>
      <Icon name={iconName} size={16} color={theme.accent} style={styles.areaIcon} />
      <View style={styles.areaInfo}>
        <Text style={[styles.areaLabel, {color: theme.text}]}>{label}</Text>
        <ProgressBar
          progress={score}
          color={getScoreColor(score)}
        />
      </View>
      <Text style={[styles.areaScore, {color: getScoreColor(score)}]}>
        {formatScore(score)}
      </Text>
    </View>
  );

  const renderEmptyState = () => (
    <View
      style={[
        styles.emptyState,
        {backgroundColor: theme.surface, borderColor: theme.border},
      ]}>
      <Icon name="activity" size={36} color={theme.textMuted} />
      <Text style={[styles.emptyTitle, {color: theme.text}]}>No learning data yet</Text>
      <Text style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
        Complete conversation sessions to track your spoken fluency, grammar accuracy, and vocabulary metrics.
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      {renderHeader()}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {!hasData ? (
          renderEmptyState()
        ) : (
          <>
            {/* Key metrics */}
            {renderMetrics()}

            {/* Learning areas */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
                Proficiency Breakdown
              </Text>
              <View
                style={[
                  styles.areasContainer,
                  {backgroundColor: theme.surface, borderColor: theme.border},
                ]}>
                {renderArea('Grammar Accuracy', progressStats?.overallGrammar || 0, 'check-square')}
                {renderArea('Vocabulary Variety', progressStats?.overallVocabulary || 0, 'book-open')}
                {renderArea('Fluency & Flow', progressStats?.overallFluency || 0, 'trending-up')}
                {renderArea('Pronunciation & Clarity', progressStats?.overallPronunciation || 0, 'mic')}
              </View>
            </View>

            {/* Strengths */}
            {strengths.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
                  Mastered Concepts
                </Text>
                <View style={styles.conceptList}>
                  {strengths.map((concept, index) => (
                    <View
                      key={index}
                      style={[
                        styles.conceptTag,
                        {
                          backgroundColor: theme.accentLight,
                          borderColor: theme.accent,
                        },
                      ]}>
                      <Icon name="check" size={12} color={theme.accentDark} />
                      <Text
                        style={[styles.conceptTagText, {color: theme.accentDark}]}>
                        {concept.replace(/_/g, ' ')}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Weaknesses */}
            {weaknesses.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
                  Focus Areas for Practice
                </Text>
                <View style={styles.conceptList}>
                  {weaknesses.map((w, index) => (
                    <View
                      key={index}
                      style={[
                        styles.conceptTag,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: w.priority === 'high' ? theme.error : theme.warning,
                        },
                      ]}>
                      <Icon
                        name="alert-circle"
                        size={12}
                        color={w.priority === 'high' ? theme.error : theme.warning}
                      />
                      <Text
                        style={[
                          styles.conceptTagText,
                          {
                            color:
                              w.priority === 'high'
                                ? theme.error
                                : theme.text,
                          },
                        ]}>
                        {w.concept.replace(/_/g, ' ')}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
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
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: FONT_SIZES.bodyLarge,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  metricCard: {
    flex: 1,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  metricValue: {
    fontSize: FONT_SIZES.title,
    fontWeight: FONT_WEIGHTS.bold,
  },
  metricLabel: {
    fontSize: FONT_SIZES.caption,
    marginTop: 2,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: SPACING.sm,
    paddingHorizontal: 2,
  },
  areasContainer: {
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  areaIcon: {
    marginRight: SPACING.md,
  },
  areaInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  areaLabel: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.medium,
    marginBottom: SPACING.xs,
  },
  areaScore: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.bold,
    minWidth: 40,
    textAlign: 'right',
  },
  conceptList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs + 2,
  },
  conceptTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 5,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    gap: 5,
  },
  conceptTagText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.medium,
    textTransform: 'capitalize',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    paddingHorizontal: SPACING.xl,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    gap: SPACING.sm,
    marginTop: SPACING.md,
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
  },
});
