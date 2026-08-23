/**
 * LanguageSelector — selectable card for choosing a language with theme integration.
 */

import React from 'react';
import {TouchableOpacity, Text, StyleSheet, View} from 'react-native';
import {SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS} from '../../constants';
import type {Language} from '../../types/language';
import {useTheme} from '../../context/ThemeContext';
import {Icon} from './Icon';

interface LanguageSelectorProps {
  language: Language;
  selected: boolean;
  onSelect: (code: string) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  language,
  selected,
  onSelect,
}) => {
  const {theme} = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: selected ? theme.accentLight : theme.surface,
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}
      onPress={() => onSelect(language.code)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Select ${language.name}`}>
      <View style={styles.textContainer}>
        <Text
          style={[
            styles.name,
            {color: selected ? theme.accentDark : theme.text},
          ]}>
          {language.name}
        </Text>
        <Text
          style={[
            styles.nativeName,
            {color: selected ? theme.accentDark : theme.textSecondary},
          ]}>
          {language.nativeName}
        </Text>
      </View>
      {selected ? (
        <View style={[styles.checkmark, {backgroundColor: theme.accent}]}>
          <Icon name="check" size={14} color="#FFFFFF" />
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1.5,
    marginBottom: SPACING.sm,
  },
  textContainer: {
    flex: 1,
  },
  name: {
    fontSize: FONT_SIZES.body,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  nativeName: {
    fontSize: FONT_SIZES.caption,
    marginTop: 2,
  },
  checkmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
