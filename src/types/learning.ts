/**
 * Learning/education related type definitions.
 */

export type ConceptId =
  | 'past_tense'
  | 'present_tense'
  | 'future_tense'
  | 'articles'
  | 'prepositions'
  | 'subject_verb_agreement'
  | 'word_order'
  | 'vocabulary'
  | 'pluralization'
  | 'pronunciation'
  | 'fluency';

export interface LearningConcept {
  concept: ConceptId;
  mistakeCount: number;
  correctCount: number;
  masteryScore: number;
  lastSeen: number;
}

export interface WeaknessSummary {
  concept: ConceptId;
  masteryScore: number;
  priority: 'high' | 'medium' | 'low';
}

export interface ProgressStats {
  conversationTimeMinutes: number;
  sentencesSpoken: number;
  wordsSpoken: number;
  overallGrammar: number;
  overallVocabulary: number;
  overallFluency: number;
  overallPronunciation: number;
  strongestConcepts: string[];
  weakestConcepts: WeaknessSummary[];
}

export interface LearningRecord {
  concept: ConceptId;
  userId: string;
  mistakeCount: number;
  correctCount: number;
  masteryScore: number;
  lastSeen: number;
}
