/**
 * Application-wide constants.
 */

import {Dimensions} from 'react-native';

const {width, height} = Dimensions.get('window');

export const SCREEN_WIDTH = width;
export const SCREEN_HEIGHT = height;

export interface AppTheme {
  readonly background: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly primary: string;
  readonly primaryLight: string;
  readonly accent: string;
  readonly accentLight: string;
  readonly accentDark: string;
  readonly text: string;
  readonly textSecondary: string;
  readonly textTertiary: string;
  readonly textMuted: string;
  readonly border: string;
  readonly borderSubtle: string;
  readonly userBubble: string;
  readonly aiBubble: string;
  readonly correctionHighlight: string;
  readonly correctionBorder: string;
  readonly vocabHighlight: string;
  readonly vocabBorder: string;
  readonly success: string;
  readonly warning: string;
  readonly error: string;
  readonly errorLight: string;
  readonly micIdle: string;
  readonly micListening: string;
  readonly micProcessing: string;
  readonly micSpeaking: string;
  readonly cardShadow: string;
}

export const LIGHT_THEME: AppTheme = {
  background: '#F8F9FA',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F3F5',
  primary: '#1E293B',
  primaryLight: '#475569',
  accent: '#0D9488', // Calm Teal / Emerald
  accentLight: '#CCFBF1',
  accentDark: '#115E59',
  text: '#0F172A',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  userBubble: '#F0FDFA',
  aiBubble: '#FFFFFF',
  correctionHighlight: '#FFFBEB',
  correctionBorder: '#F59E0B',
  vocabHighlight: '#EEF2FF',
  vocabBorder: '#6366F1',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  errorLight: '#FEE2E2',
  micIdle: '#E2E8F0',
  micListening: '#0D9488',
  micProcessing: '#F59E0B',
  micSpeaking: '#3B82F6',
  cardShadow: 'rgba(0, 0, 0, 0.04)',
};

export const DARK_THEME: AppTheme = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#334155',
  primary: '#F8FAFC',
  primaryLight: '#CBD5E1',
  accent: '#14B8A6',
  accentLight: '#134E4A',
  accentDark: '#2DD4BF',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textTertiary: '#64748B',
  textMuted: '#64748B',
  border: '#334155',
  borderSubtle: '#1E293B',
  userBubble: '#134E4A',
  aiBubble: '#1E293B',
  correctionHighlight: '#292524',
  correctionBorder: '#F59E0B',
  vocabHighlight: '#1E1B4B',
  vocabBorder: '#818CF8',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
  errorLight: '#450A0A',
  micIdle: '#334155',
  micListening: '#14B8A6',
  micProcessing: '#FBBF24',
  micSpeaking: '#60A5FA',
  cardShadow: 'rgba(0, 0, 0, 0.25)',
};

// Backward-compatible default COLORS pointing to LIGHT_THEME
export const COLORS = LIGHT_THEME;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const FONT_SIZES = {
  tiny: 10,
  caption: 12,
  bodySmall: 14,
  body: 15,
  bodyLarge: 17,
  subtitle: 19,
  title: 22,
  heading: 26,
  largeHeading: 32,
  display: 40,
} as const;

export const FONT_WEIGHTS = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

export const BORDER_RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const ANIMATION = {
  fast: 150,
  medium: 300,
  slow: 500,
} as const;
