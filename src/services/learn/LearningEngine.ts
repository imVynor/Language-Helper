/**
 * Learning Engine Interface.
 *
 * Tracks user errors and mastery of language concepts over time.
 * Uses a simple deterministic scoring algorithm initially.
 *
 * masteryScore = correctUses / (correctUses + mistakeUses)
 */

import type {ConceptId, WeaknessSummary, ProgressStats} from '../../types/learning';
import type {ErrorCorrection} from '../../types/conversation';
import type {LearningConceptRecord} from '../../models/LearningConcept';

export interface ILearningEngine {
  /**
   * Record errors detected in a user utterance and return updated concept records.
   */
  recordErrors(
    userId: string,
    errors: ErrorCorrection[],
  ): Promise<LearningConceptRecord[]>;

  /**
   * Record correct usage for specific concepts.
   */
  recordCorrectUsage(
    userId: string,
    concepts: ConceptId[],
  ): Promise<LearningConceptRecord[]>;

  /**
   * Get the top weaknesses for a user, sorted by priority.
   */
  getWeaknesses(userId: string, limit?: number): Promise<WeaknessSummary[]>;

  /**
   * Get the strongest concepts for a user.
   */
  getStrengths(userId: string, limit?: number): Promise<string[]>;

  /**
   * Get overall progress statistics.
   */
  getProgressStats(userId: string): Promise<ProgressStats>;

  /**
   * Get a specific concept record.
   */
  getConcept(userId: string, concept: ConceptId): Promise<LearningConceptRecord | null>;

  /**
   * Get all concept records for a user.
   */
  getAllConcepts(userId: string): Promise<LearningConceptRecord[]>;
}
