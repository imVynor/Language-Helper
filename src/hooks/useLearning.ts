/**
 * useLearning — hook for accessing learning engine data.
 */

import {useCallback} from 'react';
import {useLearningStore} from '../stores/learningStore';
import {ServiceContainer} from '../services/ServiceContainer';

export function useLearning() {
  const store = useLearningStore();
  const services = ServiceContainer.getInstance();

  const loadProgress = useCallback(
    async (userId: string) => {
      store.setIsLoading(true);
      try {
        const [stats, weaknesses, strengths, concepts] = await Promise.all([
          services.learningEngine.getProgressStats(userId),
          services.learningEngine.getWeaknesses(userId),
          services.learningEngine.getStrengths(userId),
          services.learningEngine.getAllConcepts(userId),
        ]);

        store.setProgressStats(stats);
        store.setWeaknesses(weaknesses);
        store.setStrengths(strengths);
        store.setConcepts(concepts);
      } finally {
        store.setIsLoading(false);
      }
    },
    [services, store],
  );

  return {
    progressStats: store.progressStats,
    weaknesses: store.weaknesses,
    strengths: store.strengths,
    concepts: store.concepts,
    isLoading: store.isLoading,
    loadProgress,
  };
}
