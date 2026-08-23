/**
 * Core language definitions for the application.
 *
 * Centralized in src/config/languages.ts.
 * Re-exported here for backward compatibility.
 */

import {
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  isSupportedLanguage,
  PROFICIENCY_LABELS,
  type SupportedLanguage,
  type LanguageConfig,
  type ProficiencyLevel,
} from '../config/languages';

export type {SupportedLanguage, LanguageConfig, ProficiencyLevel};
export {SUPPORTED_LANGUAGES, getLanguageConfig, isSupportedLanguage, PROFICIENCY_LABELS};

// Legacy interface mapping for backward compatibility
export interface Language {
  code: string;
  name: string;
  nativeName: string;
  ttsCode: string;
  flag?: string;
}

export const LANGUAGES: Language[] = SUPPORTED_LANGUAGES.map(l => ({
  code: l.code,
  name: l.name,
  nativeName: l.nativeName,
  ttsCode: l.ttsLocale,
  flag: l.flag || '',
}));

export const getLanguageByCode = (code: string): Language | undefined => {
  const config = getLanguageConfig(code);
  if (!config) return undefined;
  return {
    code: config.code,
    name: config.name,
    nativeName: config.nativeName,
    ttsCode: config.ttsLocale,
    flag: config.flag || '',
  };
};

export const isLanguageCodeValid = (code: string): boolean => {
  return isSupportedLanguage(code);
};
