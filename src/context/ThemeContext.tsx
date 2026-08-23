/**
 * ThemeContext — provides theme tokens, mode toggling, and system appearance synchronization.
 */

import React, {createContext, useContext} from 'react';
import {useColorScheme} from 'react-native';
import {LIGHT_THEME, DARK_THEME, AppTheme} from '../constants';
import {useSettingsStore, ThemeMode} from '../stores/settingsStore';

interface ThemeContextType {
  theme: AppTheme;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: LIGHT_THEME,
  themeMode: 'system',
  isDark: false,
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const systemColorScheme = useColorScheme();
  const {themeMode, setThemeMode} = useSettingsStore();

  const isDark =
    themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');

  const theme: AppTheme = isDark ? DARK_THEME : LIGHT_THEME;

  return (
    <ThemeContext.Provider value={{theme, themeMode, isDark, setThemeMode}}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  return useContext(ThemeContext);
};
