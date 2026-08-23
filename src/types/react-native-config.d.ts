declare module 'react-native-config' {
  export interface NativeConfig {
    LLM_PROVIDER?: string;
    GROQ_API_KEY?: string;
    GROQ_MODEL?: string;
    OPENROUTER_API_KEY?: string;
    OPENROUTER_MODEL?: string;
    GEMINI_API_KEY?: string;
    GEMINI_MODEL?: string;
  }
  export const Config: NativeConfig;
  export default Config;
}
