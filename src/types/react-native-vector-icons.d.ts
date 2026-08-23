declare module 'react-native-vector-icons/Feather' {
  import {Component} from 'react';
  import {StyleProp, TextStyle} from 'react-native';

  export interface IconProps {
    name: string;
    size?: number;
    color?: string;
    style?: StyleProp<TextStyle>;
    accessibilityLabel?: string;
  }

  export default class Feather extends Component<IconProps> {}
}
