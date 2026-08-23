import {TransliterationService} from '../services/transliteration/TransliterationService';

export function getConversationMessageText(
  originalText: string,
  targetLanguage: string,
  hindiDisplayMode: 'romanized' | 'devanagari',
): string {
  if (hindiDisplayMode === 'romanized' && TransliterationService.isRomanizationSupported(targetLanguage)) {
    return TransliterationService.transliterate(originalText, targetLanguage);
  }

  return originalText;
}