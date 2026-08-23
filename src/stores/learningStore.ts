/**
 * Learning store — manages learning state and progress.
 */

import {create} from 'zustand';
import type {ProgressStats, WeaknessSummary} from '../types/learning';
import type {LearningConceptRecord} from '../models/LearningConcept';

interface LearningState {
  progressStats: ProgressStats | null;
  weaknesses: WeaknessSummary[];
  strengths: string[];
  concepts: LearningConceptRecord[];
  isLoading: boolean;

  setProgressStats: (stats: ProgressStats) => void;
  setWeaknesses: (weaknesses: WeaknessSummary[]) => void;
  setStrengths: (strengths: string[]) => void;
  setConcepts: (concepts: LearningConceptRecord[]) => void;
  setIsLoading: (loading: boolean) => void;
  reset: () => void;
}

const DEFAULT_CONCEPTS: WeaknessSummary[] = [
  {concept: 'past_tense', masteryScore: 0, priority: 'medium'},
  {concept: 'articles', masteryScore: 0, priority: 'medium'},
  {concept: 'prepositions', masteryScore: 0, priority: 'low'},
];

export const useLearningStore = create<LearningState>((set) => ({
  progressStats: null,
  weaknesses: DEFAULT_CONCEPTS,
  strengths: [],
  concepts: [],
  isLoading: false,

  setProgressStats: (stats: ProgressStats) => {
    set({progressStats: stats});
  },

  setWeaknesses: (weaknesses: WeaknessSummary[]) => {
    set({weaknesses});
  },

  setStrengths: (strengths: string[]) => {
    set({strengths});
  },

  setConcepts: (concepts: LearningConceptRecord[]) => {
    set({concepts});
  },

  setIsLoading: (loading: boolean) => {
    set({isLoading: loading});
  },

  reset: () => {
    set({
      progressStats: null,
      weaknesses: DEFAULT_CONCEPTS,
      strengths: [],
      concepts: [],
      isLoading: false,
    });
  },
}));
