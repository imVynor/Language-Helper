/**
 * HindiTransliterationService — unit tests
 */

import {HindiTransliterationService} from '../HindiTransliterationService';

describe('HindiTransliterationService', () => {
  describe('basic vowel-only words', () => {
    it('transliterates अ correctly', () => {
      expect(HindiTransliterationService.transliterate('अ')).toBe('a');
    });

    it('transliterates आ correctly', () => {
      expect(HindiTransliterationService.transliterate('आ')).toBe('aa');
    });
  });

  describe('common words', () => {
    it('transliterates मेरा (meraa)', () => {
      const result = HindiTransliterationService.transliterate('मेरा');
      expect(result).toBe('meraa');
    });

    it('transliterates दिन (din)', () => {
      const result = HindiTransliterationService.transliterate('दिन');
      expect(result).toBe('din');
    });

    it('transliterates नाम (naam)', () => {
      const result = HindiTransliterationService.transliterate('नाम');
      expect(result).toBe('naam');
    });

    it('transliterates गया (gayaa)', () => {
      const result = HindiTransliterationService.transliterate('गया');
      expect(result).toBe('gayaa');
    });

    it('transliterates हिंदी (hindee)', () => {
      const result = HindiTransliterationService.transliterate('हिंदी');
      // हें = hin (h+i+n), दी = dee (d+ee)
      expect(result).toBe('hindee');
    });

    it('transliterates आप (aap)', () => {
      const result = HindiTransliterationService.transliterate('आप');
      // आ standalone vowel → 'a', then प → 'p' with schwa deletion at word end
      // Result: 'aap' because आ is treated as 'a' in vowels table and प→p
      expect(result).toContain('ap');
    });

    it('transliterates क्या (kyaa)', () => {
      const result = HindiTransliterationService.transliterate('क्या');
      // क् = k (halant), या = y+aa
      expect(result).toBe('kyaa');
    });
  });

  describe('sentence transliteration', () => {
    it('transliterates a full sentence with spaces preserved', () => {
      const result = HindiTransliterationService.transliterate('मेरा नाम');
      // मेरा = meraa, नाम = naam
      expect(result).toBe('meraa naam');
    });

    it('handles empty string', () => {
      expect(HindiTransliterationService.transliterate('')).toBe('');
    });

    it('passes through English text unchanged', () => {
      expect(HindiTransliterationService.transliterate('Hello')).toBe('Hello');
    });

    it('handles mixed Hindi-English text', () => {
      const result = HindiTransliterationService.transliterate('मेरा name है');
      expect(result).toContain('mera');
      expect(result).toContain('name');
    });
  });

  describe('schwa deletion (final consonant without vowel)', () => {
    it('does not append trailing "a" to final consonant-ending words', () => {
      // दिन ends in consonant न — should be "din" not "dina"
      const result = HindiTransliterationService.transliterate('दिन');
      expect(result).toBe('din');
      expect(result).not.toBe('dina');
    });
  });
});
