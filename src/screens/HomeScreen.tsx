/**
 * HomeScreen — Primary app landing page.
 *
 * Professional redesign:
 *   - Clean minimalist header with settings and theme toggle
 *   - Multilingual learning language selector supporting all Indian languages + English
 *   - Refined "+ New Session" primary action
 *   - Clean grouped Sessions list (Today, Yesterday, Older)
 *   - Proper Feather icons with dark mode support
 */

import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useIsFocused} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../constants';
import {Button} from '../components/common/Button';
import {Icon} from '../components/common/Icon';
import {useOnboardingStore} from '../stores/onboardingStore';
import {SessionRepository} from '../database/repositories/SessionRepository';
import type {Session} from '../models/Session';
import {logger} from '../utils/logger';
import {useTheme} from '../context/ThemeContext';
import {
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  type SupportedLanguage,
} from '../config/languages';
import {TransliterationService} from '../services/transliteration/TransliterationService';

const TAG = 'HomeScreen';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
  targetLanguage: string;
}

export const HomeScreen: React.FC<Props> = ({
  navigation,
  targetLanguage,
}) => {
  const {theme} = useTheme();
  const isFocused = useIsFocused();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLangPicker, setShowLangPicker] = useState(false);

  const {setTargetLanguage, hindiDisplayMode, setHindiDisplayMode} = useOnboardingStore();

  const currentLangConfig = getLanguageConfig(targetLanguage);
  const supportsRomanization = TransliterationService.isRomanizationSupported(targetLanguage);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      const repo = new SessionRepository();
      const allSessions = await repo.getAllSessions();
      setSessions(allSessions);
    } catch (error) {
      logger.error(TAG, 'Failed to fetch sessions', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) {
      fetchSessions();
    }
  }, [isFocused, fetchSessions]);

  const handleNewSession = () => {
    navigation.navigate('Conversation', {isNewSession: true});
  };

  const handleOpenSession = (session: Session) => {
    navigation.navigate('Conversation', {
      conversationId: session.id,
      isNewSession: false,
    });
  };

  const handleDeleteSession = (session: Session) => {
    Alert.alert(
      'Delete session',
      `Are you sure you want to delete "${session.title}"? This conversation will be removed.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const repo = new SessionRepository();
              await repo.deleteSession(session.id);
              fetchSessions();
            } catch (error) {
              logger.error(TAG, 'Failed to delete session', error);
            }
          },
        },
      ],
    );
  };

  // Group sessions into Today, Yesterday, and Older
  const groupSessions = (items: Session[]) => {
    const today: Session[] = [];
    const yesterday: Session[] = [];
    const older: Session[] = [];

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400000;

    for (const session of items) {
      const time = session.updatedAt || session.createdAt;
      if (time >= todayStart) {
        today.push(session);
      } else if (time >= yesterdayStart) {
        yesterday.push(session);
      } else {
        older.push(session);
      }
    }

    return {today, yesterday, older};
  };

  const {today, yesterday, older} = groupSessions(sessions);

  const formatSessionTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const formattedMinutes = minutes < 10 ? `0${minutes}` : minutes;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const formattedHours = hours % 12 || 12;
    return `${formattedHours}:${formattedMinutes} ${ampm}`;
  };

  const renderSessionItem = (session: Session) => {
    const sessionLangConfig = getLanguageConfig(session.targetLanguage || 'en');
    const langBadge = sessionLangConfig?.name || 'English';
    const timeLabel = formatSessionTime(session.updatedAt || session.createdAt);

    return (
      <View
        key={session.id}
        style={[
          styles.sessionCard,
          {backgroundColor: theme.surface, borderColor: theme.border},
        ]}>
        <TouchableOpacity
          style={styles.sessionMainContent}
          onPress={() => handleOpenSession(session)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Open session ${session.title}`}>
          <Text
            style={[styles.sessionTitle, {color: theme.text}]}
            numberOfLines={1}>
            {session.title}
          </Text>
          <View style={styles.sessionMetaRow}>
            <View
              style={[
                styles.badge,
                {backgroundColor: theme.surfaceElevated, borderColor: theme.border},
              ]}>
              <Text style={[styles.badgeText, {color: theme.accent}]}>
                {langBadge}
              </Text>
            </View>
            <Text style={[styles.sessionTime, {color: theme.textSecondary}]}>
              {timeLabel}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteSession(session)}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          accessibilityLabel="Delete conversation">
          <Icon name="trash-2" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderSessionGroup = (groupTitle: string, groupItems: Session[]) => {
    if (groupItems.length === 0) return null;
    return (
      <View key={groupTitle} style={styles.groupContainer}>
        <Text style={[styles.groupHeader, {color: theme.textSecondary}]}>
          {groupTitle}
        </Text>
        {groupItems.map(renderSessionItem)}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.appName, {color: theme.text}]}>
              Language Helper
            </Text>

            {/* Language and mode selectors */}
            <View style={styles.controlsRow}>
              <TouchableOpacity
                style={[
                  styles.languagePickerButton,
                  {backgroundColor: theme.surface, borderColor: theme.border},
                ]}
                onPress={() => setShowLangPicker(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Change learning language">
                <Icon name="globe" size={13} color={theme.accent} />
                <Text style={[styles.languagePickerText, {color: theme.text}]}>
                  {currentLangConfig ? `${currentLangConfig.name} (${currentLangConfig.nativeName})` : 'English'}
                </Text>
                <Icon name="chevron-down" size={12} color={theme.textSecondary} />
              </TouchableOpacity>

              {/* Script display mode toggle (visible when Romanization is supported) */}
              {supportsRomanization && (
                <View
                  style={[
                    styles.toggleRow,
                    {backgroundColor: theme.surface, borderColor: theme.border},
                  ]}>
                  <TouchableOpacity
                    style={[
                      styles.toggleOption,
                      hindiDisplayMode === 'romanized' && {
                        backgroundColor: theme.accent,
                      },
                    ]}
                    onPress={() => setHindiDisplayMode('romanized')}
                    activeOpacity={0.8}>
                    <Text
                      style={[
                        styles.toggleOptionText,
                        {
                          color:
                            hindiDisplayMode === 'romanized'
                              ? '#FFFFFF'
                              : theme.textSecondary,
                        },
                      ]}>
                      Romanized
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleOption,
                      hindiDisplayMode === 'devanagari' && {
                        backgroundColor: theme.accent,
                      },
                    ]}
                    onPress={() => setHindiDisplayMode('devanagari')}
                    activeOpacity={0.8}>
                    <Text
                      style={[
                        styles.toggleOptionText,
                        {
                          color:
                            hindiDisplayMode === 'devanagari'
                              ? '#FFFFFF'
                              : theme.textSecondary,
                        },
                      ]}>
                      {currentLangConfig?.nativeName || 'Native Script'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={[
                styles.iconButton,
                {backgroundColor: theme.surface, borderColor: theme.border},
              ]}
              onPress={() => navigation.navigate('Progress')}
              accessibilityRole="button"
              accessibilityLabel="View learning progress">
              <Icon name="bar-chart-2" size={17} color={theme.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.iconButton,
                {backgroundColor: theme.surface, borderColor: theme.border},
              ]}
              onPress={() => navigation.navigate('Settings')}
              accessibilityRole="button"
              accessibilityLabel="Open settings">
              <Icon name="settings" size={17} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Primary Action — New Session */}
        <View style={styles.ctaSection}>
          <Button
            title="New Session"
            icon={<Icon name="plus" size={17} color="#FFFFFF" />}
            onPress={handleNewSession}
            size="large"
            style={styles.ctaButton}
            accessibilityLabel="Start a new conversation session"
          />
        </View>

        {/* Sessions Section */}
        <View style={styles.sessionsSection}>
          <Text style={[styles.sectionTitle, {color: theme.text}]}>
            Recent Sessions
          </Text>

          {loading ? (
            <ActivityIndicator size="small" color={theme.accent} style={styles.loader} />
          ) : sessions.length === 0 ? (
            <View
              style={[
                styles.emptyStateContainer,
                {backgroundColor: theme.surface, borderColor: theme.border},
              ]}>
              <Icon name="message-square" size={32} color={theme.textMuted} />
              <Text style={[styles.emptyTitle, {color: theme.text}]}>
                No conversations yet
              </Text>
              <Text style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
                Start a new session to practice speaking and receive instant feedback.
              </Text>
            </View>
          ) : (
            <View style={styles.sessionsList}>
              {renderSessionGroup('Today', today)}
              {renderSessionGroup('Yesterday', yesterday)}
              {renderSessionGroup('Older', older)}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Learning Language Modal */}
      <Modal
        visible={showLangPicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowLangPicker(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowLangPicker(false)}>
          <View
            style={[
              styles.modalContent,
              {backgroundColor: theme.surface, borderColor: theme.border},
            ]}>
            <Text style={[styles.modalTitle, {color: theme.text}]}>
              Select Learning Language
            </Text>

            <ScrollView style={styles.modalScrollView} showsVerticalScrollIndicator={false}>
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = targetLanguage === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.modalOption,
                      isSelected && {backgroundColor: theme.accentLight},
                      {borderBottomColor: theme.border},
                    ]}
                    onPress={() => {
                      setTargetLanguage(lang.code as SupportedLanguage);
                      setShowLangPicker(false);
                    }}>
                    <View style={styles.modalOptionLeft}>
                      <Text style={[styles.modalOptionText, {color: theme.text}]}>
                        {lang.name}
                      </Text>
                      {lang.code !== 'en' && (
                        <Text style={[styles.modalOptionSubText, {color: theme.textSecondary}]}>
                          {lang.nativeName}
                        </Text>
                      )}
                    </View>
                    {isSelected ? (
                      <Icon name="check" size={16} color={theme.accent} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    gap: SPACING.xs + 2,
    marginTop: 2,
  },
  appName: {
    fontSize: FONT_SIZES.heading,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.xs + 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.xs + 2,
  },
  languagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 5,
    gap: 6,
  },
  languagePickerText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  toggleRow: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  toggleOption: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.sm,
  },
  toggleOptionText: {
    fontSize: FONT_SIZES.caption - 1,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  ctaSection: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  ctaButton: {
    width: '100%',
  },
  sessionsSection: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.bodyLarge,
    fontWeight: FONT_WEIGHTS.semibold,
    marginBottom: SPACING.sm + 2,
  },
  loader: {
    marginVertical: SPACING.xl,
  },
  sessionsList: {
    gap: SPACING.sm,
  },
  groupContainer: {
    marginBottom: SPACING.sm,
  },
  groupHeader: {
    fontSize: FONT_SIZES.caption - 1,
    fontWeight: FONT_WEIGHTS.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: SPACING.xs,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    marginBottom: SPACING.xs + 2,
    borderWidth: 1,
  },
  sessionMainContent: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  sessionTitle: {
    fontSize: FONT_SIZES.body,
    fontWeight: FONT_WEIGHTS.medium,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
    marginTop: 4,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: BORDER_RADIUS.xs,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: FONT_SIZES.tiny,
    fontWeight: FONT_WEIGHTS.semibold,
    textTransform: 'uppercase',
  },
  sessionTime: {
    fontSize: FONT_SIZES.caption,
  },
  deleteButton: {
    padding: SPACING.xs,
  },
  emptyStateContainer: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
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
    maxWidth: 280,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    width: '86%',
    maxWidth: 360,
    maxHeight: '75%',
    borderWidth: 1,
    elevation: 8,
  },
  modalScrollView: {
    maxHeight: 380,
  },
  modalTitle: {
    fontSize: FONT_SIZES.bodyLarge,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.md,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm + 4,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.sm,
    marginBottom: 4,
  },
  modalOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  modalOptionText: {
    fontSize: FONT_SIZES.body,
    fontWeight: FONT_WEIGHTS.medium,
  },
  modalOptionSubText: {
    fontSize: FONT_SIZES.caption,
  },
});
