/**
 * Translation Service Interface.
 *
 * Designed to support IndicTrans2 or other translation models.
 * For now, mock implementations will be used.
 */

export interface ITranslationService {
  /**
   * Translate text from source language to target language.
   */
  translate(params: {
    text: string;
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<string>;

  /**
   * Check whether the service is available and ready.
   */
  isReady(): boolean;

  /**
   * Initialize the service.
   */
  initialize(): Promise<void>;
}
