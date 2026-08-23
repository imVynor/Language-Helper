/**
 * SettingsScreen — Clean, professional settings interface.
 *
 * Configures:
 *   - Learning language (English + Indian languages)
 *   - Native language (English + Indian languages)
 *   - Script display format (Romanized / Native Script)
 *   - Appearance (System / Light / Dark)
 *   - Voice & Speech audio controls
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../constants';
import {Icon} from '../components/common/Icon';
import {useOnboardingStore} from '../stores/onboardingStore';
import {useSettingsStore, ThemeMode} from '../stores/settingsStore';
import {useTheme} from '../context/ThemeContext';
import {
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  type SupportedLanguage,
} from '../config/languages';
import {TransliterationService} from '../services/transliteration/TransliterationService';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Settings'>;
}

export const SettingsScreen: React.FC<Props> = ({navigation}) => {
  const {theme, themeMode, setThemeMode} = useTheme();
  const {
    targetLanguage,
    setTargetLanguage,
    nativeLanguage,
    setNativeLanguage,
    hindiDisplayMode,
    setHindiDisplayMode,
  } = useOnboardingStore();

  const {ttsEnabled, setTtsEnabled} = useSettingsStore();

  const currentTargetConfig = getLanguageConfig(targetLanguage || 'en');
  const supportsRomanization = TransliterationService.isRomanizationSupported(targetLanguage || 'en');

  const themeOptions: {label: string; value: ThemeMode; icon: string}[] = [
    {label: 'System', value: 'system', icon: 'smartphone'},
    {label: 'Light', value: 'light', icon: 'sun'},
    {label: 'Dark', value: 'dark', icon: 'moon'},
  ];

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Header */}
      <View style={[styles.header, {borderBottomColor: theme.border}]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <Icon name="arrow-left" size={20} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, {color: theme.text}]}>Settings</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Language Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
            Language
          </Text>

          <View
            style={[
              styles.card,
              {backgroundColor: theme.surface, borderColor: theme.border},
            ]}>
            {/* Target Language */}
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Icon name="globe" size={17} color={theme.accent} />
                <View>
                  <Text style={[styles.rowTitle, {color: theme.text}]}>
                    Learning Language
                  </Text>
                  <Text style={[styles.rowSubtitle, {color: theme.textSecondary}]}>
                    Target language for AI tutor conversations
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.pillRow}>
              {SUPPORTED_LANGUAGES.map(lang => {
                const isSelected = targetLanguage === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.pill,
                      {borderColor: theme.border, backgroundColor: theme.surfaceElevated},
                      isSelected && {
                        backgroundColor: theme.accentLight,
                        borderColor: theme.accent,
                      },
                    ]}
                    onPress={() => setTargetLanguage(lang.code as SupportedLanguage)}>
                    <Text
                      style={[
                        styles.pillText,
                        {color: isSelected ? theme.accent : theme.text},
                      ]}>
                      {lang.name} {lang.code !== 'en' ? `(${lang.nativeName})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.divider, {backgroundColor: theme.border}]} />

            {/* Native Language */}
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Icon name="user" size={17} color={theme.accent} />
                <View>
                  <Text style={[styles.rowTitle, {color: theme.text}]}>
                    Native Language
                  </Text>
                  <Text style={[styles.rowSubtitle, {color: theme.textSecondary}]}>
                    Language for grammar explanations & hints
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.pillRow}>
              {SUPPORTED_LANGUAGES.map(lang => {
                const isSelected = nativeLanguage === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.pill,
                      {borderColor: theme.border, backgroundColor: theme.surfaceElevated},
                      isSelected && {
                        backgroundColor: theme.accentLight,
                        borderColor: theme.accent,
                      },
                    ]}
                    onPress={() => setNativeLanguage(lang.code as SupportedLanguage)}>
                    <Text
                      style={[
                        styles.pillText,
                        {color: isSelected ? theme.accent : theme.text},
                      ]}>
                      {lang.name} {lang.code !== 'en' ? `(${lang.nativeName})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Script Display Format */}
            {supportsRomanization && (
              <>
                <View style={[styles.divider, {backgroundColor: theme.border}]} />
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Icon name="type" size={17} color={theme.accent} />
                    <View>
                      <Text style={[styles.rowTitle, {color: theme.text}]}>
                        Script Display Format
                      </Text>
                      <Text
                        style={[styles.rowSubtitle, {color: theme.textSecondary}]}>
                        Choose script format for {currentTargetConfig?.name || ''} assistant responses
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.pillRow}>
                  <TouchableOpacity
                    style={[
                      styles.pill,
                      {borderColor: theme.border, backgroundColor: theme.surfaceElevated},
                      hindiDisplayMode === 'romanized' && {
                        backgroundColor: theme.accentLight,
                        borderColor: theme.accent,
                      },
                    ]}
                    onPress={() => setHindiDisplayMode('romanized')}>
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color:
                            hindiDisplayMode === 'romanized'
                              ? theme.accent
                              : theme.text,
                        },
                      ]}>
                      Romanized
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.pill,
                      {borderColor: theme.border, backgroundColor: theme.surfaceElevated},
                      hindiDisplayMode === 'devanagari' && {
                        backgroundColor: theme.accentLight,
                        borderColor: theme.accent,
                      },
                    ]}
                    onPress={() => setHindiDisplayMode('devanagari')}>
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color:
                            hindiDisplayMode === 'devanagari'
                              ? theme.accent
                              : theme.text,
                        },
                      ]}>
                      {currentTargetConfig?.nativeName || 'Native Script'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Appearance Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
            Appearance
          </Text>

          <View
            style={[
              styles.card,
              {backgroundColor: theme.surface, borderColor: theme.border},
            ]}>
            <View style={styles.themeOptionsGrid}>
              {themeOptions.map((opt) => {
                const isSelected = themeMode === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.themeCard,
                      {
                        backgroundColor: isSelected
                          ? theme.accentLight
                          : theme.surfaceElevated,
                        borderColor: isSelected ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setThemeMode(opt.value)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`${opt.label} theme`}>
                    <Icon
                      name={opt.icon}
                      size={20}
                      color={isSelected ? theme.accent : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.themeCardText,
                        {color: isSelected ? theme.accent : theme.text},
                      ]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Audio Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
            Voice & Audio
          </Text>

          <View
            style={[
              styles.card,
              {backgroundColor: theme.surface, borderColor: theme.border},
            ]}>
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <Icon name="volume-2" size={17} color={theme.accent} />
                <View>
                  <Text style={[styles.rowTitle, {color: theme.text}]}>
                    Read AI Responses Aloud
                  </Text>
                  <Text style={[styles.rowSubtitle, {color: theme.textSecondary}]}>
                    Automatically speak tutor replies via TTS
                  </Text>
                </View>
              </View>
              <Switch
                value={ttsEnabled}
                onValueChange={setTtsEnabled}
                trackColor={{false: theme.border, true: theme.accentLight}}
                thumbColor={ttsEnabled ? theme.accent : theme.textTertiary}
              />
            </View>
          </View>
        </View>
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
  section: {
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: SPACING.xs + 2,
    paddingHorizontal: 2,
  },
  card: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
  },
  row: {
    paddingVertical: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm + 2,
    flex: 1,
  },
  rowTitle: {
    fontSize: FONT_SIZES.bodySmall,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  rowSubtitle: {
    fontSize: FONT_SIZES.caption,
    marginTop: 2,
    lineHeight: 16,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs + 2,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  pill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
  },
  pillText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACING.md,
  },
  themeOptionsGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  themeCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1.5,
    gap: SPACING.xs + 2,
  },
  themeCardText: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.semibold,
  },
});
