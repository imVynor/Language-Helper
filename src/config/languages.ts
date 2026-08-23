/**
 * Central Language Registry.
 *
 * Single source of truth for all supported languages in Language Helper.
 * Adding a new language here automatically enables it across:
 *   - ASR locale selection & fallbacks
 *   - TTS speech synthesis
 *   - Gemini prompt instructions & structured translation
 *   - Script format & transliteration
 *   - UI language selectors & badges
 */

export type SupportedLanguage =
  | 'en'
  | 'hi'
  | 'te'
  | 'ta'
  | 'kn'
  | 'ml'
  | 'mr'
  | 'gu'
  | 'bn';

export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface LanguageConfig {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  asrLocale: string;
  asrFallbacks: string[];
  ttsLocale: string;
  script: string;
  supportsRomanization: boolean;
  supportsTranslation: boolean;
  flag?: string;
  openings: Record<string, string>;
}

export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    asrLocale: 'en-IN',
    asrFallbacks: ['en-IN', 'en-US', 'en-GB'],
    ttsLocale: 'en-IN',
    script: 'Latin',
    supportsRomanization: false,
    supportsTranslation: false,
    openings: {
      'my-day': "Hi there! Let's talk about your day. What did you do today?",
      family: "Great! Let's talk about your family. Do you have siblings?",
      food: "I love talking about food! What's your favorite dish?",
      travel: "Let's talk about travel! Where did you go on your last trip?",
      work: "Let's talk about work. What do you do for a living?",
      shopping: "Shopping is fun! What did you buy recently?",
      movies: "Let's talk about movies! Have you watched anything good lately?",
      free: "Hi! I'm your language practice partner. What would you like to talk about today?",
    },
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    asrLocale: 'hi-IN',
    asrFallbacks: ['hi-IN', 'hi'],
    ttsLocale: 'hi-IN',
    script: 'Devanagari',
    supportsRomanization: true,
    supportsTranslation: true,
    openings: {
      'my-day': 'नमस्ते! आज आपने क्या किया?',
      family: 'चलिए आपके परिवार के बारे में बात करते हैं।',
      food: 'खाने के बारे में बात करना अच्छा लगता है! आपकी पसंदीदा डिश क्या है?',
      travel: 'यात्रा के बारे में बात करते हैं! आखिरी बार आप कहाँ घूमने गए थे?',
      work: 'काम के बारे में बात करते हैं। आप क्या करते हैं?',
      shopping: 'खरीदारी मज़ेदार है! हाल ही में आपने क्या खरीदा?',
      movies: 'फ़िल्मों के बारे में बात करते हैं! हाल ही में कोई अच्छी फ़िल्म देखी?',
      free: 'नमस्ते! मैं आपकी भाषा सीखने की साथी हूँ। आज आप किस बारे में बात करना चाहेंगे?',
    },
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    asrLocale: 'te-IN',
    asrFallbacks: ['te-IN', 'te'],
    ttsLocale: 'te-IN',
    script: 'Telugu',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'నమస్కారం! ఈరోజు మీ రోజు ఎలా గడిచింది? మీరు ఏమి చేశారు?',
      family: 'మంచిది! మీ కుటుంబం గురించి మాట్లాడుకుందాం. మీకు తోబుట్టువులు ఉన్నారా?',
      food: 'ఆహారం గురించి మాట్లాడటం నాకు చాలా ఇష్టం! మీకు ఇష్టమైన వంటకం ఏమిటి?',
      travel: 'ప్రయాణాల గురించి మాట్లాడదాం! మీరు చివరిసారి ఎక్కడికి వెళ్లారు?',
      work: 'మీ పని గురించి చెప్పండి. మీరు ఏమి చేస్తుంటారు?',
      shopping: 'షాపింగ్ చేయడం సరదాగా ఉంటుంది! ఇటీవల మీరు ఏమి కొన్నారు?',
      movies: 'సినిమాల గురించి మాట్లాడదాం! ఇటీవల మీరు చూసిన మంచి సినిమా ఏది?',
      free: 'నమస్కారం! నేను మీ తెలుగు భాషా భాగస్వామిని. ఈరోజు దేని గురించి మాట్లాడుకుందాం?',
    },
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    asrLocale: 'ta-IN',
    asrFallbacks: ['ta-IN', 'ta'],
    ttsLocale: 'ta-IN',
    script: 'Tamil',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'வணக்கம்! இன்று உங்கள் நாள் எப்படி இருந்தது? என்ன செய்தீர்கள்?',
      family: 'நன்று! உங்கள் குடும்பத்தைப் பற்றி பேசுவோம். உங்களுக்கு உடன் பிறந்தவர்கள் இருக்கிறார்களா?',
      food: 'உணவு பற்றி பேசுவது எனக்கு மிகவும் பிடிக்கும்! உங்களுக்கு பிடித்த உணவு எது?',
      travel: 'பயணம் பற்றி பேசுவோமா! கடைசியாக எங்கு சுற்றுலா சென்றீர்கள்?',
      work: 'உங்கள் வேலையைப் பற்றி சொல்லுங்கள். நீங்கள் என்ன செய்கிறீர்கள்?',
      shopping: 'ஷாப்பிங் செய்வது மகிழ்ச்சியானது! சமீபத்தில் என்ன வாங்கினீர்கள்?',
      movies: 'திரைப்படங்கள் பற்றி பேசலாம்! சமீபத்தில் ஏதேனும் நல்ல படம் பார்த்தீர்களா?',
      free: 'வணக்கம்! நான் உங்கள் மொழிப் பயிற்சி தோழர். இன்று எதைப் பற்றி பேசலாம்?',
    },
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    asrLocale: 'kn-IN',
    asrFallbacks: ['kn-IN', 'kn'],
    ttsLocale: 'kn-IN',
    script: 'Kannada',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'ನಮಸ್ಕಾರ! ಇವತ್ತು ನಿಮ್ಮ ದಿನ ಹೇಗಿತ್ತು? ಏನೆಲ್ಲಾ ಮಾಡಿದಿರಿ?',
      family: 'ಉತ್ತಮ! ನಿಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ. ನಿಮಗೆ ಸಹೋದರ ಸಹೋದರಿಯರಿದ್ದಾರಾ?',
      food: 'ಊಟದ ಬಗ್ಗೆ ಮಾತನಾಡಲು ನನಗೆ ಇಷ್ಟ! ನಿಮ್ಮ ನೆಚ್ಚಿನ ಅಡುಗೆ ಯಾವುದು?',
      travel: 'ಪ್ರವಾಸದ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ! ಕೊನೆಯದಾಗಿ ನೀವು ಎಲ್ಲಿಗೆ ಹೋಗಿದ್ದಿರಿ?',
      work: 'ನಿಮ್ಮ ಕೆಲಸದ ಬಗ್ಗೆ ಹೇಳಿ. ನೀವು ಏನು ಮಾಡುತ್ತೀರಿ?',
      shopping: 'ಶಾಪಿಂಗ್ ಮಾಡುವುದು ಮಜವಾಗಿರುತ್ತದೆ! ಇತ್ತೀಚೆಗೆ ನೀವು ಏನನ್ನು ಖರೀದಿಸಿದಿರಿ?',
      movies: 'ಸಿನಿಮಾಗಳ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ! ಇತ್ತೀಚೆಗೆ ಯಾವುದಾದರೂ ಒಳ್ಳೆಯ ಸಿನಿಮಾ ನೋಡಿದಿರಾ?',
      free: 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಕನ್ನಡ ಅಭ್ಯಾಸದ ಸಂಗಾತಿ. ಇಂದು ಯಾವ ವಿಷಯದ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?',
    },
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    asrLocale: 'ml-IN',
    asrFallbacks: ['ml-IN', 'ml'],
    ttsLocale: 'ml-IN',
    script: 'Malayalam',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'നമസ്കാരം! ഇന്ന് നിങ്ങളുടെ ദിവസം എങ്ങനെ ഉണ്ടായിരുന്നു? എന്തൊക്കെ ചെയ്തു?',
      family: 'നല്ലത്! നിങ്ങളുടെ കുടുംബത്തെക്കുറിച്ച് സംസാരിക്കാം. സഹോദരങ്ങളുണ്ടോ?',
      food: 'ഭക്ഷണത്തെക്കുറിച്ച് സംസാരിക്കുന്നത് എനിക്ക് ഇഷ്ടമാണ്! പ്രിയപ്പെട്ട ഭക്ഷണം ഏതാണ്?',
      travel: 'യാത്രകളെക്കുറിച്ച് സംസാരിക്കാം! അവസാനമായി എവിടെയാണ് പോയത്?',
      work: 'ജോലിയെക്കുറിച്ച് പറയാമോ. എന്താണ് ചെയ്യുന്നത്?',
      shopping: 'ഷോപ്പിംഗ് രസകരമാണ്! ഈയടുത്ത് എന്തെങ്കിലും വാങ്ങിയോ?',
      movies: 'സിനിമകളെക്കുറിച്ച് സംസാരിക്കാം! ഈയടുത്ത് നല്ല സിനിമ വല്ലതും കണ്ടോ?',
      free: 'നമസ്കാരം! ഞാൻ നിങ്ങളുടെ മലയാളം പരിശീലന സഹായിയാണ്. ഇന്ന് എന്തിനെക്കുറിച്ച് സംസാരിക്കാം?',
    },
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    asrLocale: 'mr-IN',
    asrFallbacks: ['mr-IN', 'mr'],
    ttsLocale: 'mr-IN',
    script: 'Devanagari',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'नमस्कार! आजचा दिवस कसा गेला? आज काय काय केले?',
      family: 'छान! तुमच्या कुटुंबाबद्दल बोलूया. तुम्हाला भावंडे आहेत का?',
      food: 'खाण्याबद्दल बोलायला मला खूप आवडते! तुमचा आवडता पदार्थ कोणता आहे?',
      travel: 'प्रवासाबद्दल बोलूया! शेवटी तुम्ही कुठे फिरायला गेला होता?',
      work: 'तुमच्या कामाबद्दल सांगा. तुम्ही काय काम करता?',
      shopping: 'खरेदी करायला मजा येते! अलीकडे तुम्ही काय खरेदी केले?',
      movies: 'चित्रपटांबद्दल बोलूया! अलीकडे कोणताही चांगला चित्रपट पाहिला का?',
      free: 'नमस्कार! मी तुमचा भाषा सराव मित्र आहे. आज आपण कोणत्या विषयावर बोलूया?',
    },
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    asrLocale: 'gu-IN',
    asrFallbacks: ['gu-IN', 'gu'],
    ttsLocale: 'gu-IN',
    script: 'Gujarati',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'નમસ્તે! આજનો દિવસ કેવો રહ્યો? આજે તમે શું કર્યું?',
      family: 'સરસ! તમારા પરિવાર વિશે વાત કરીએ. તમને ભાઈ-બહેન છે?',
      food: 'ખાવા વિશે વાત કરવી મને બહુ ગમે છે! તમારી મનપસંદ વાનગી કઈ છે?',
      travel: 'પ્રવાસ વિશે વાત કરીએ! છેલ્લે તમે ક્યાં ફરવા ગયા હતા?',
      work: 'તમારા કામ વિશે જણાવો. તમે શું કામ કરો છો?',
      shopping: 'ખરીદી કરવી મજેદાર છે! તાજેતરમાં તમે શું ખરીદ્યું?',
      movies: 'ફિલ્મો વિશે વાત કરીએ! તાજેતરમાં કોઈ સારી ફિલ્મ જોઈ?',
      free: 'નમસ્તે! હું તમારો ભાષા અભ્યાસ સાથી છું. આજે તમે કયા વિષય પર વાત કરવા માંગો છો?',
    },
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    asrLocale: 'bn-IN',
    asrFallbacks: ['bn-IN', 'bn'],
    ttsLocale: 'bn-IN',
    script: 'Bengali',
    supportsRomanization: false,
    supportsTranslation: true,
    openings: {
      'my-day': 'নমস্কার! আজকের দিনটি কেমন কাটল? আজ কি কি করলেন?',
      family: 'চমৎকার! আপনার পরিবার সম্পর্কে কথা বলি। আপনার কি ভাইবোন আছে?',
      food: 'খাবার নিয়ে কথা বলতে আমার দারুণ লাগে! আপনার প্রিয় খাবার কি?',
      travel: 'ভ্রমণ নিয়ে কথা বলি! শেষবার আপনি কোথায় ঘুরতে গিয়েছিলেন?',
      work: 'আপনার কাজ সম্পর্কে বলুন। আপনি কি কাজ করেন?',
      shopping: 'কেনাকাটা করা মজার! সম্প্রতি আপনি কি কিনেছেন?',
      movies: 'সিনেমা নিয়ে কথা বলি! সম্প্রতি কি কোনো ভালো সিনেমা দেখেছেন?',
      free: 'নমস্কার! আমি আপনার ভাষা শেখার সঙ্গী। আজ আপনি কোন বিষয়ে কথা বলতে চান?',
    },
  },
];

/** Lookup map for O(1) language code resolution */
const LANGUAGE_MAP = new Map<string, LanguageConfig>(
  SUPPORTED_LANGUAGES.map(lang => [lang.code, lang]),
);

export function getLanguageConfig(code: string): LanguageConfig | undefined {
  return LANGUAGE_MAP.get(code.toLowerCase());
}

export function isSupportedLanguage(code: string): code is SupportedLanguage {
  return LANGUAGE_MAP.has(code.toLowerCase());
}

export function getAllLanguages(): LanguageConfig[] {
  return SUPPORTED_LANGUAGES;
}

export const PROFICIENCY_LABELS: Record<ProficiencyLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};
