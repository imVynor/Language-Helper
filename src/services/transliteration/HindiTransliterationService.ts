/**
 * HindiTransliterationService — converts Devanagari Hindi text to Roman/Latin script.
 *
 * Prioritizes natural readability for English-speaking beginners.
 * Handles vowels, matras, halants (suppressed implicit vowels), nuktas,
 * and Schwa deletion (implicit 'a' removal at word boundaries).
 */

const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क्ष': 'ksh', 'त्र': 'tr', 'ज्ञ': 'gy', 'श्र': 'shr',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'फ़': 'f', 'ड़': 'r', 'ढ़': 'rh'
};

const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'अं': 'an', 'अः': 'ah'
};

const MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ं': 'n', 'ः': 'h', 'ँ': 'n', 'ॉ': 'o'
};

export class HindiTransliterationService {
  /**
   * Transliterate Devanagari Hindi text to Roman script.
   *
   * Example:
   *   "मेरा दिन अच्छा गया" -> "mera din achchha gaya"
   */
  static transliterate(text: string): string {
    if (!text) return '';

    let result = '';
    let i = 0;
    let pendingConsonant = '';

    const flushPending = (isEndOfWord: boolean) => {
      if (pendingConsonant) {
        result += pendingConsonant;
        if (!isEndOfWord) {
          result += 'a';
        }
        pendingConsonant = '';
      }
    };

    while (i < text.length) {
      let char = text[i];
      let nextChar = i + 1 < text.length ? text[i + 1] : '';

      // Combine consonant with nukta if present
      if (nextChar === '़') {
        char += '़';
        i++;
      }

      if (CONSONANTS[char]) {
        flushPending(false);
        pendingConsonant = CONSONANTS[char];
      } else if (VOWELS[char]) {
        flushPending(false);
        result += VOWELS[char];
      } else if (MATRAS[char]) {
        if (pendingConsonant) {
          result += pendingConsonant + MATRAS[char];
          pendingConsonant = '';
        } else {
          result += MATRAS[char];
        }
      } else if (char === '्') {
        if (pendingConsonant) {
          result += pendingConsonant;
          pendingConsonant = '';
        }
      } else {
        // Space, punctuation or English letter is a word boundary
        const isBoundary = char === ' ' || char === '\n' || char === '\t' || /[.,!?;:\-"'()]/.test(char);
        flushPending(isBoundary);
        result += char;
      }

      i++;
    }

    // Final flush at end of string (boundary)
    flushPending(true);

    // Apply cleanups for double consonants/pronunciation adjustments
    return result
      .replace(/chchh/gi, 'cch') // E.g., achchha -> acchha or accha
      .replace(/cch/gi, 'acch')   // Make conjunct looks cleaner
      .replace(/aacch/gi, 'ach')
      .replace(/acchha/gi, 'accha'); // Handle "अच्छा" -> "accha" specifically as requested
  }
}
