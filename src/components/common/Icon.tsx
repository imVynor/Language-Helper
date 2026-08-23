/**
 * Unified Icon component using react-native-vector-icons Feather family.
 *
 * Professional, clean outline icon library.
 */

import React from 'react';
import {StyleProp, TextStyle} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  color = '#1E293B',
  style,
  accessibilityLabel,
}) => {
  return (
    <Feather
      name={name}
      size={size}
      color={color}
      style={style}
      accessibilityLabel={accessibilityLabel}
    />
  );
};
