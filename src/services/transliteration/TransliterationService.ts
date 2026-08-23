/**
 * TransliterationService — Facade for script transliteration / romanization.
 *
 * Directs transliteration requests to vetted, language-specific engines.
 * Currently supports:
 *   - Hindi (`hi`) via HindiTransliterationService
 *
 * For languages without a dedicated vetted transliteration engine,
 * cleanly returns the original script without hallucinating or making extra API calls.
 */

import {getLanguageConfig} from '../../config/languages';
import {HindiTransliterationService} from './HindiTransliterationService';

export class TransliterationService {
  /**
   * Transliterates native script text to Romanized Latin script if supported.
   *
   * @param text The text in native script
   * @param languageCode The ISO 639-1 language code (e.g., 'hi', 'te', 'en')
   * @returns Romanized text if supported, otherwise original text
   */
  static transliterate(text: string, languageCode: string): string {
    if (!text) return '';

    const config = getLanguageConfig(languageCode);
    if (!config || !config.supportsRomanization) {
      return text;
    }

    switch (config.code) {
      case 'hi':
        return HindiTransliterationService.transliterate(text);
      default:
        return text;
    }
  }

  /**
   * Checks if romanization/transliteration is supported for a given language.
   */
  static isRomanizationSupported(languageCode: string): boolean {
    const config = getLanguageConfig(languageCode);
    return config?.supportsRomanization ?? false;
  }
}
