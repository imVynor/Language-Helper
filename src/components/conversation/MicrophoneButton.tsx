/**
 * MicrophoneButton — the primary voice control element.
 *
 * Professional redesign:
 *   - Sleek product control styling
 *   - Feather icons for all states (no emojis)
 *   - Preserves strict Fabric transform stability: scale, rotate, translateX
 */

import React, {useEffect, useRef} from 'react';
import {
  TouchableOpacity,
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import {SPACING, FONT_SIZES, FONT_WEIGHTS} from '../../constants';
import type {MicState} from '../../types/conversation';
import {useTheme} from '../../context/ThemeContext';
import {Icon} from '../common/Icon';

interface MicrophoneButtonProps {
  state: MicState;
  onPress: () => void;
  disabled?: boolean;
}

export const MicrophoneButton: React.FC<MicrophoneButtonProps> = ({
  state,
  onPress,
  disabled = false,
}) => {
  const {theme} = useTheme();

  // Always-present animated values to avoid Fabric assertion in SurfaceMountingManager
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const translateXAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    switch (state) {
      case 'listening': {
        const pulse = Animated.loop(
          Animated.sequence([
            Animated.timing(scaleAnim, {
              toValue: 1.08,
              duration: 700,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
              toValue: 1,
              duration: 700,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
        );
        pulse.start();
        return () => pulse.stop();
      }
      case 'processing': {
        const spin = Animated.loop(
          Animated.timing(rotateAnim, {
            toValue: 1,
            duration: 1000,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        );
        spin.start();
        return () => spin.stop();
      }
      case 'error': {
        const shake = Animated.sequence([
          Animated.timing(translateXAnim, {
            toValue: 8,
            duration: 50,
            useNativeDriver: true,
          }),
          Animated.timing(translateXAnim, {
            toValue: -8,
            duration: 50,
            useNativeDriver: true,
          }),
          Animated.timing(translateXAnim, {
            toValue: 4,
            duration: 50,
            useNativeDriver: true,
          }),
          Animated.timing(translateXAnim, {
            toValue: 0,
            duration: 50,
            useNativeDriver: true,
          }),
        ]);
        shake.start();
        return () => translateXAnim.setValue(0);
      }
      default: {
        scaleAnim.setValue(1);
        rotateAnim.setValue(0);
        translateXAnim.setValue(0);
      }
    }
  }, [rotateAnim, scaleAnim, state, translateXAnim]);

  const getButtonBgColor = () => {
    switch (state) {
      case 'idle':
        return theme.surfaceElevated;
      case 'loading':
        return theme.surfaceElevated;
      case 'listening':
        return theme.accent;
      case 'processing':
        return theme.warning;
      case 'ai_speaking':
        return theme.accentLight;
      case 'error':
        return theme.error;
    }
  };

  const getIconColor = () => {
    switch (state) {
      case 'idle':
        return theme.text;
      case 'loading':
        return theme.textSecondary;
      case 'listening':
        return '#FFFFFF';
      case 'processing':
        return '#FFFFFF';
      case 'ai_speaking':
        return theme.accent;
      case 'error':
        return '#FFFFFF';
    }
  };

  const getLabel = () => {
    switch (state) {
      case 'idle':
        return 'Tap to speak';
      case 'loading':
        return 'Connecting...';
      case 'listening':
        return 'Listening... tap to finish';
      case 'processing':
        return 'Analyzing...';
      case 'ai_speaking':
        return 'Tutor speaking... tap to interrupt';
      case 'error':
        return 'Tap to retry';
    }
  };

  const getIconName = () => {
    switch (state) {
      case 'idle':
        return 'mic';
      case 'loading':
        return 'loader';
      case 'listening':
        return 'square';
      case 'processing':
        return 'loader';
      case 'ai_speaking':
        return 'volume-2';
      case 'error':
        return 'alert-circle';
    }
  };

  const spinInterpolation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const isDisabled = disabled || state === 'loading';

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.label,
          {color: state === 'error' ? theme.error : theme.textSecondary},
        ]}>
        {getLabel()}
      </Text>

      <Animated.View
        style={[
          styles.buttonOuter,
          {
            shadowColor: theme.cardShadow,
            transform: [
              {scale: scaleAnim},
              {translateX: translateXAnim},
            ],
          },
        ]}>
        <TouchableOpacity
          style={[
            styles.button,
            {
              backgroundColor: getButtonBgColor(),
              borderColor: state === 'idle' ? theme.border : 'transparent',
            },
          ]}
          onPress={onPress}
          disabled={isDisabled}
          activeOpacity={0.85}
          accessibilityLabel={getLabel()}
          accessibilityRole="button"
          accessibilityHint="Voice interaction button">
          <Animated.View style={{transform: [{rotate: spinInterpolation}]}}>
            <Icon name={getIconName()} size={28} color={getIconColor()} />
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZES.caption,
    fontWeight: FONT_WEIGHTS.medium,
    marginBottom: SPACING.sm,
    letterSpacing: 0.2,
  },
  buttonOuter: {
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  button: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
