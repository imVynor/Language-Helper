/**
 * Mock Translation Service.
 *
 * Simulates translation for Phase 1.
 * In later phases, this will connect to IndicTrans2 or another translation model.
 */

import type {ITranslationService} from './ITranslationService';

const MOCK_TRANSLATIONS: Record<string, Record<string, string>> = {
  'en|hi': {
    'Hello': 'नमस्ते',
    'How are you?': 'आप कैसे हैं?',
    'Thank you': 'धन्यवाद',
    'Good morning': 'सुप्रभात',
    'Good night': 'शुभ रात्रि',
  },
  'hi|en': {
    'नमस्ते': 'Hello',
    'आप कैसे हैं?': 'How are you?',
    'धन्यवाद': 'Thank you',
    'सुप्रभात': 'Good morning',
    'शुभ रात्रि': 'Good night',
  },
};

export class MockTranslationService implements ITranslationService {
  private ready = true;

  async translate(params: {
    text: string;
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<string> {
    const key = `${params.sourceLanguage}|${params.targetLanguage}`;
    const dictionary = MOCK_TRANSLATIONS[key];

    if (dictionary && dictionary[params.text]) {
      await new Promise(resolve => setTimeout(resolve, 200));
      return dictionary[params.text];
    }

    // Fallback: return original text
    return params.text;
  }

  isReady(): boolean {
    return this.ready;
  }

  async initialize(): Promise<void> {
    this.ready = true;
  }
}
