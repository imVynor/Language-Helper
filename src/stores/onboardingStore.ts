/**
 * Onboarding store — manages the onboarding flow state.
 */

import {create} from 'zustand';
import type {ProficiencyLevel} from '../types/language';
import {UserProfileRepository} from '../database/repositories/UserProfileRepository';

interface OnboardingState {
  step: number;
  nativeLanguage: string | null;
  targetLanguage: string | null;
  proficiency: ProficiencyLevel | null;
  hindiDisplayMode: 'romanized' | 'devanagari';
  isComplete: boolean;

  setNativeLanguage: (code: string) => void;
  setTargetLanguage: (code: string) => void;
  setProficiency: (level: ProficiencyLevel) => void;
  setHindiDisplayMode: (mode: 'romanized' | 'devanagari') => void;
  nextStep: () => void;
  previousStep: () => void;
  complete: () => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  step: 0,
  nativeLanguage: null,
  targetLanguage: null,
  proficiency: null,
  hindiDisplayMode: 'romanized',
  isComplete: false,

  setNativeLanguage: (code: string) => {
    set({nativeLanguage: code});
    
    // Background SQLite persist if profile is already created
    const repo = new UserProfileRepository();
    repo.getLatest().then((latest) => {
      if (latest && latest.nativeLanguage !== code) {
        latest.nativeLanguage = code;
        repo.update(latest).catch((err) => {
          console.error('Failed to update persisted native language', err);
        });
      }
    }).catch((err) => {
      console.error('Failed to get latest user profile for native language update', err);
    });
  },

  setTargetLanguage: (code: string) => {
    set({targetLanguage: code});
    
    // Background SQLite persist if profile is already created
    const repo = new UserProfileRepository();
    repo.getLatest().then((latest) => {
      if (latest && latest.targetLanguage !== code) {
        latest.targetLanguage = code;
        repo.update(latest).catch((err) => {
          console.error('Failed to update persisted target language', err);
        });
      }
    }).catch((err) => {
      console.error('Failed to get latest user profile for language update', err);
    });
  },

  setProficiency: (level: ProficiencyLevel) => {
    set({proficiency: level});
  },

  setHindiDisplayMode: (mode: 'romanized' | 'devanagari') => {
    set({hindiDisplayMode: mode});
    
    // Background SQLite persist if profile is already created
    const repo = new UserProfileRepository();
    repo.getLatest().then((latest) => {
      if (latest && latest.hindiDisplayMode !== mode) {
        latest.hindiDisplayMode = mode;
        repo.update(latest).catch((err) => {
          console.error('Failed to update persisted hindi display mode', err);
        });
      }
    }).catch((err) => {
      console.error('Failed to get latest user profile for display mode update', err);
    });
  },

  nextStep: () => {
    const state = get();
    set({step: Math.min(state.step + 1, 3)});
  },

  previousStep: () => {
    const state = get();
    set({step: Math.max(state.step - 1, 0)});
  },

  complete: () => {
    set({isComplete: true});
  },

  reset: () => {
    set({
      step: 0,
      nativeLanguage: null,
      targetLanguage: null,
      proficiency: null,
      hindiDisplayMode: 'romanized',
      isComplete: false,
    });
  },
}));
