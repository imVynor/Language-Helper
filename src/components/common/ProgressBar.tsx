/**
 * ProgressBar — simple horizontal progress bar with theme integration.
 */

import React from 'react';
import {View, StyleSheet} from 'react-native';
import {BORDER_RADIUS} from '../../constants';
import {useTheme} from '../../context/ThemeContext';

interface ProgressBarProps {
  progress: number; // 0.0 to 1.0
  height?: number;
  color?: string;
  backgroundColor?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  height = 5,
  color,
  backgroundColor,
}) => {
  const {theme} = useTheme();
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const activeColor = color || theme.accent;
  const bgColor = backgroundColor || theme.border;

  return (
    <View style={[styles.container, {height, backgroundColor: bgColor}]}>
      <View
        style={[
          styles.fill,
          {
            width: `${clampedProgress * 100}%`,
            height,
            backgroundColor: activeColor,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: BORDER_RADIUS.full,
  },
});
