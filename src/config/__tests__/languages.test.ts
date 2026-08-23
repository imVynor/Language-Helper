import {
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  isSupportedLanguage,
  getAllLanguages,
} from '../languages';
import {TransliterationService} from '../../services/transliteration/TransliterationService';

describe('Central Language Registry (languages.ts)', () => {
  const expectedCodes = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'mr', 'gu', 'bn'];

  it('contains all 9 expected languages', () => {
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    expect(codes).toEqual(expectedCodes);
    expect(getAllLanguages().length).toBe(9);
  });

  it.each(expectedCodes)('has valid configuration for language code "%s"', (code) => {
    const config = getLanguageConfig(code);
    expect(config).toBeDefined();
    expect(config?.code).toBe(code);
    expect(config?.name.length).toBeGreaterThan(0);
    expect(config?.nativeName.length).toBeGreaterThan(0);
    expect(config?.asrLocale).toMatch(/^[a-z]{2}-IN$/);
    expect(config?.asrFallbacks.length).toBeGreaterThan(0);
    expect(config?.ttsLocale).toMatch(/^[a-z]{2}-IN$/);
    expect(config?.script.length).toBeGreaterThan(0);
    expect(config?.openings).toBeDefined();
    expect(config?.openings.free).toBeDefined();
    expect(config?.openings['my-day']).toBeDefined();
  });

  it('correctly identifies supported vs unsupported language codes', () => {
    expect(isSupportedLanguage('te')).toBe(true);
    expect(isSupportedLanguage('ta')).toBe(true);
    expect(isSupportedLanguage('kn')).toBe(true);
    expect(isSupportedLanguage('ml')).toBe(true);
    expect(isSupportedLanguage('mr')).toBe(true);
    expect(isSupportedLanguage('gu')).toBe(true);
    expect(isSupportedLanguage('bn')).toBe(true);
    expect(isSupportedLanguage('hi')).toBe(true);
    expect(isSupportedLanguage('en')).toBe(true);

    expect(isSupportedLanguage('fr')).toBe(false);
    expect(isSupportedLanguage('es')).toBe(false);
    expect(isSupportedLanguage('')).toBe(false);
  });

  it('configures romanization support correctly (Hindi only for now)', () => {
    expect(TransliterationService.isRomanizationSupported('hi')).toBe(true);
    expect(TransliterationService.isRomanizationSupported('te')).toBe(false);
    expect(TransliterationService.isRomanizationSupported('ta')).toBe(false);
    expect(TransliterationService.isRomanizationSupported('en')).toBe(false);
  });

  it('configures translation support correctly (non-English target languages)', () => {
    expect(getLanguageConfig('en')?.supportsTranslation).toBe(false);
    expect(getLanguageConfig('hi')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('te')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('ta')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('kn')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('ml')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('mr')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('gu')?.supportsTranslation).toBe(true);
    expect(getLanguageConfig('bn')?.supportsTranslation).toBe(true);
  });
});
