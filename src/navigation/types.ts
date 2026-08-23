/**
 * Navigation type definitions.
 * All route params are typed for full type safety.
 */

export type RootStackParamList = {
  Onboarding: undefined;
  Home: undefined;
  Conversation: {
    conversationId?: string;
    isNewSession?: boolean;
    topic?: string;
  };
  Progress: undefined;
  Settings: undefined;
};

export type OnboardingStackParamList = {
  OnboardingScreen1: undefined;
  OnboardingScreen2: undefined;
  OnboardingScreen3: undefined;
};

// Prevent TypeScript errors about missing navigation declarations
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
