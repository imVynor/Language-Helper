/**
 * Settings store — manages app settings.
 */

import {create} from 'zustand';
import {UserProfileRepository} from '../database/repositories/UserProfileRepository';

export type ThemeMode = 'system' | 'light' | 'dark';

interface SettingsState {
  ttsEnabled: boolean;
  ttsRate: number;
  showCorrections: boolean;
  darkMode: boolean;
  themeMode: ThemeMode;

  setTtsEnabled: (enabled: boolean) => void;
  setTtsRate: (rate: number) => void;
  setShowCorrections: (show: boolean) => void;
  setDarkMode: (enabled: boolean) => void;
  setThemeMode: (mode: ThemeMode) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  ttsEnabled: true,
  ttsRate: 1.0,
  showCorrections: true,
  darkMode: false,
  themeMode: 'system',

  setTtsEnabled: (enabled: boolean) => {
    set({ttsEnabled: enabled});
  },

  setTtsRate: (rate: number) => {
    set({ttsRate: rate});
  },

  setShowCorrections: (show: boolean) => {
    set({showCorrections: show});
  },

  setDarkMode: (enabled: boolean) => {
    set({darkMode: enabled, themeMode: enabled ? 'dark' : 'light'});
  },

  setThemeMode: (mode: ThemeMode) => {
    set({themeMode: mode, darkMode: mode === 'dark'});

    // Background SQLite persist if profile is already created
    const repo = new UserProfileRepository();
    repo.getLatest().then((latest) => {
      if (latest && latest.themeMode !== mode) {
        latest.themeMode = mode;
        repo.update(latest).catch((err) => {
          console.error('Failed to update persisted themeMode', err);
        });
      }
    }).catch((err) => {
      console.error('Failed to get latest user profile for themeMode update', err);
    });
  },
}));
