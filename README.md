# Language Helper

Language Helper is an open-source, AI-powered conversational language-learning application designed for spoken fluency practice in English and Indian languages.

The application pairs users with an empathetic, conversational tutor powered by **Google Gemini 2.5 Flash**, **Android SpeechRecognizer**, and **Android TextToSpeech (TTS)**. It offers real-time speech interaction, instant grammar corrections, contextual vocabulary feedback, native-script with optional Romanized presentation, and offline SQLite conversation history.

---

## Key Features

- **Conversational AI Tutor**: Natural, open-ended spoken conversations that ask relevant follow-up questions tailored to your proficiency level (Beginner, Intermediate, Advanced).
- **Multilingual Indian Language Support**: Practice in English and 8 major Indian languages: Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Gujarati, and Bengali.
- **Android Speech Recognition**: Platform-native, low-latency speech-to-text with auto-finalization, Android 14 language switching support, and locale fallback resilience.
- **Speech Synthesis (TTS)**: Native voice output in target language with interactive "Play again" replay capabilities.
- **Grammar & Vocabulary Feedback**: Structured corrections with concise explanations and contextual vocabulary recommendations.
- **Native & Romanized Script Display**: Clear native script rendering with clean Romanized transliteration support for Hindi learners.
- **Real-Time Natural Translation**: Translation blocks under assistant messages in the learner's native language.
- **Persistent Sessions & SQLite**: Offline-first session history with automatic SQLite migrations and transactional safety.
- **Dark & Light Mode**: Theme system supporting System, Light, and Dark appearance with persistent user preferences.
- **Professional Minimalist UI**: Clean, icon-based interface using Feather vector icons with zero emoji bloat.

---

## Supported Languages

| Language | Code | Native Name | ASR Locale | TTS Locale | Romanized Script | Translation Block |
|---|---|---|---|---|---|---|
| **English** | `en` | English | `en-IN` | `en-IN` | — | *(Omitted)* |
| **Hindi** | `hi` | हिन्दी | `hi-IN` | `hi-IN` | Supported (Devanagari / Romanized) | Supported |
| **Telugu** | `te` | తెలుగు | `te-IN` | `te-IN` | Native Script | Supported |
| **Tamil** | `ta` | தமிழ் | `ta-IN` | `ta-IN` | Native Script | Supported |
| **Kannada** | `kn` | ಕನ್ನಡ | `kn-IN` | `kn-IN` | Native Script | Supported |
| **Malayalam** | `ml` | മലയാളം | `ml-IN` | `ml-IN` | Native Script | Supported |
| **Marathi** | `mr` | मराठी | `mr-IN` | `mr-IN` | Native Script | Supported |
| **Gujarati** | `gu` | ગુજરાતી | `gu-IN` | `gu-IN` | Native Script | Supported |
| **Bengali** | `bn` | বাংলা | `bn-IN` | `bn-IN` | Native Script | Supported |

---

## Architecture Overview

```text
React Native UI (Screens, Components, ThemeContext)
       │
       ▼
useConversation Hook & State Store (Zustand)
       │
       ▼
ConversationManager (Orchestrator & History)
  ├── Android SpeechRecognizer (ASR Native Module)
  ├── Android TextToSpeech (TTS Native Module)
  ├── Google Gemini 2.5 Flash (Structured JSON output)
  └── ConversationValidator & TransliterationService
       │
       ▼
SQLite Database (Repositories & Migration Engine)
```

---

## Getting Started

### Prerequisites

- **Node.js**: `>= 18`
- **JDK**: Java 17
- **Android SDK**: Android 14+ (API 34) recommended, minimum API 24
- **Google Gemini API Key**: [Get an API key from Google AI Studio](https://aistudio.google.com/)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/LanguageHelper.git
   cd LanguageHelper
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Add your Gemini API key in `.env`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```

4. Run the app on an Android device or emulator:
   ```bash
   npm run android
   ```

---

## Development & Verification

Run the test and build verification suite:

```bash
# Type check TypeScript codebase (0 errors required)
npx tsc --noEmit

# Run Jest unit and integration tests
npx jest --no-cache

# Assemble Android Debug APK
cd android
./gradlew assembleDebug
```

---

## Security Notice

> [!IMPORTANT]
> The current client application reads the Gemini API key from the local `.env` configuration for development and evaluation. API keys embedded directly in a distributed mobile binary can potentially be extracted. For a production deployment, all LLM API requests should be proxied through a secure backend service with user authentication and rate limiting.

---

## License

This project is licensed under the [MIT License](LICENSE).
