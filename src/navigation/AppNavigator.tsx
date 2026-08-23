/**
 * AppNavigator — Root navigator.
 *
 * All screens wrapped in NavigationContainer and native stack with theme styling.
 */

import React, {useState, useEffect} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {HomeScreen} from '../screens/HomeScreen';
import {ConversationScreen} from '../screens/ConversationScreen';
import {ProgressScreen} from '../screens/ProgressScreen';
import {SettingsScreen} from '../screens/SettingsScreen';
import {useOnboardingStore} from '../stores/onboardingStore';
import {ServiceContainer} from '../services/ServiceContainer';
import type {RootStackParamList} from './types';
import {useTheme} from '../context/ThemeContext';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const {targetLanguage} = useOnboardingStore();
  const {theme, isDark} = useTheme();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const services = ServiceContainer.getInstance();
        await services.initializeAll();
      } catch (error) {
        console.error('Failed to initialize services:', error);
      } finally {
        setIsReady(true);
      }
    };
    init();
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <NavigationContainer
      theme={{
        dark: isDark,
        colors: {
          primary: theme.accent,
          background: theme.background,
          card: theme.surface,
          text: theme.text,
          border: theme.border,
          notification: theme.accent,
        },
        fonts: {
          regular: {fontFamily: 'sans-serif', fontWeight: 'normal'},
          medium: {fontFamily: 'sans-serif-medium', fontWeight: '500'},
          bold: {fontFamily: 'sans-serif', fontWeight: 'bold'},
          heavy: {fontFamily: 'sans-serif', fontWeight: '900'},
        },
      }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: {backgroundColor: theme.background},
        }}>
        <Stack.Screen name="Home">
          {(props) => (
            <HomeScreen
              {...props}
              targetLanguage={targetLanguage || 'en'}
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="Conversation"
          component={ConversationScreen}
        />
        <Stack.Screen
          name="Progress"
          component={ProgressScreen}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
