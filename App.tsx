/**
 * Language Helper — AI-Powered Spoken Language Learning App
 *
 * Entry point for the application.
 * Initializes services, runs database migrations, hydrates Zustand from SQLite,
 * and renders the navigator inside ThemeProvider.
 */

import React, {useState, useEffect} from 'react';
import {StatusBar, LogBox, StyleSheet} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppNavigator} from './src/navigation/AppNavigator';
import {runMigrations} from './src/database/migrations';
import {UserProfileRepository} from './src/database/repositories/UserProfileRepository';
import {useOnboardingStore} from './src/stores/onboardingStore';
import {useSettingsStore} from './src/stores/settingsStore';
import {ThemeProvider, useTheme} from './src/context/ThemeContext';
import {logger} from './src/utils/logger';
import {generateId} from './src/utils/generateId';

const TAG = 'App';

// Suppress known warnings in development
LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
]);

const AppContent: React.FC = () => {
  const {theme, isDark} = useTheme();
  return (
    <>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />
      <AppNavigator />
    </>
  );
};

const App: React.FC = () => {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        // 1. Run database migrations
        await runMigrations();

        // 2. Load existing user profile from SQLite
        const repo = new UserProfileRepository();
        let profile = await repo.getLatest();

        if (!profile) {
          // Fresh install: create a default profile
          const defaultNative = 'hi';
          const defaultTarget = 'en';
          const defaultProficiency = 'beginner' as const;
          const defaultHindiDisplay = 'romanized' as const;
          const defaultTheme = 'system' as const;

          logger.info(TAG, 'No user profile found. Creating default profile for fresh install...');

          const defaultProfile = {
            id: generateId(),
            name: '',
            nativeLanguage: defaultNative,
            targetLanguage: defaultTarget,
            proficiency: defaultProficiency,
            hindiDisplayMode: defaultHindiDisplay,
            themeMode: defaultTheme,
            createdAt: Date.now(),
          };

          await repo.create(defaultProfile);
          profile = defaultProfile;
        }

        // Hydrate Zustand store from SQLite
        const p = profile!;
        const onboardingStore = useOnboardingStore.getState();
        onboardingStore.setNativeLanguage(p.nativeLanguage);
        onboardingStore.setTargetLanguage(p.targetLanguage);
        onboardingStore.setProficiency(p.proficiency);
        useOnboardingStore.setState({
          hindiDisplayMode: p.hindiDisplayMode || 'romanized',
          isComplete: true,
        });

        // Hydrate theme mode
        const settingsStore = useSettingsStore.getState();
        if (p.themeMode) {
          settingsStore.setThemeMode(p.themeMode);
        }

        logger.info(
          TAG,
          `Profile loaded: ${p.nativeLanguage} → ${p.targetLanguage} (display=${p.hindiDisplayMode}, theme=${p.themeMode})`,
        );
      } catch (err) {
        logger.error(TAG, 'Failed to initialize app', err);
        setError('Failed to initialize. Please restart the app.');
      } finally {
        setIsReady(true);
      }
    };

    bootstrap();
  }, []);

  if (!isReady) {
    return null;
  }

  if (error) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.rootContainer}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
  },
});

export default App;
