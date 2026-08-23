/**
 * Mock Learning Engine.
 *
 * Phase 1 implementation that tracks concepts in-memory.
 * Uses a simple deterministic scoring algorithm:
 *   masteryScore = correctUses / (correctUses + mistakeUses)
 *
 * Real implementation in later phases will use SQLite persistence.
 */

import type {ILearningEngine} from './LearningEngine';
import type {ConceptId, WeaknessSummary, ProgressStats} from '../../types/learning';
import type {ErrorCorrection} from '../../types/conversation';
import type {LearningConceptRecord} from '../../models/LearningConcept';

export class MockLearningEngine implements ILearningEngine {
  private concepts: Map<string, LearningConceptRecord> = new Map();

  private getKey(userId: string, concept: ConceptId): string {
    return `${userId}:${concept}`;
  }

  async recordErrors(
    userId: string,
    errors: ErrorCorrection[],
  ): Promise<LearningConceptRecord[]> {
    const results: LearningConceptRecord[] = [];

    for (const error of errors) {
      const concept = this.mapErrorToConcept(error);
      const key = this.getKey(userId, concept);
      const existing = this.concepts.get(key) || {
        concept,
        userId,
        mistakeCount: 0,
        correctCount: 0,
        masteryScore: 1.0,
        lastSeen: Date.now(),
      };

      existing.mistakeCount += 1;
      existing.masteryScore = this.calculateMastery(
        existing.correctCount,
        existing.mistakeCount,
      );
      existing.lastSeen = Date.now();

      this.concepts.set(key, existing);
      results.push({...existing});
    }

    return results;
  }

  async recordCorrectUsage(
    userId: string,
    concepts: ConceptId[],
  ): Promise<LearningConceptRecord[]> {
    const results: LearningConceptRecord[] = [];

    for (const concept of concepts) {
      const key = this.getKey(userId, concept);
      const existing = this.concepts.get(key) || {
        concept,
        userId,
        mistakeCount: 0,
        correctCount: 0,
        masteryScore: 0,
        lastSeen: Date.now(),
      };

      existing.correctCount += 1;
      existing.masteryScore = this.calculateMastery(
        existing.correctCount,
        existing.mistakeCount,
      );
      existing.lastSeen = Date.now();

      this.concepts.set(key, existing);
      results.push({...existing});
    }

    return results;
  }

  async getWeaknesses(
    userId: string,
    limit: number = 5,
  ): Promise<WeaknessSummary[]> {
    const records = await this.getAllConcepts(userId);
    const weak = records
      .filter(r => r.masteryScore < 0.7)
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, limit);

    return weak.map(r => ({
      concept: r.concept,
      masteryScore: r.masteryScore,
      priority: r.masteryScore < 0.3 ? 'high' : r.masteryScore < 0.5 ? 'medium' : 'low',
    }));
  }

  async getStrengths(
    userId: string,
    limit: number = 5,
  ): Promise<string[]> {
    const records = await this.getAllConcepts(userId);
    return records
      .filter(r => r.masteryScore >= 0.7)
      .sort((a, b) => b.masteryScore - a.masteryScore)
      .slice(0, limit)
      .map(r => r.concept);
  }

  async getProgressStats(userId: string): Promise<ProgressStats> {
    const records = await this.getAllConcepts(userId);
    const totalAttempts = records.reduce(
      (sum, r) => sum + r.mistakeCount + r.correctCount,
      0,
    );

    return {
      conversationTimeMinutes: 0,
      sentencesSpoken: totalAttempts,
      wordsSpoken: totalAttempts * 8,
      overallGrammar: this.getAverageForCategory(records, ['past_tense', 'present_tense', 'future_tense', 'articles', 'subject_verb_agreement', 'pluralization']),
      overallVocabulary: this.getAverageForCategory(records, ['vocabulary']),
      overallFluency: this.getAverageForCategory(records, ['fluency']),
      overallPronunciation: 0.7,
      strongestConcepts: await this.getStrengths(userId),
      weakestConcepts: await this.getWeaknesses(userId),
    };
  }

  async getConcept(
    userId: string,
    concept: ConceptId,
  ): Promise<LearningConceptRecord | null> {
    const key = this.getKey(userId, concept);
    return this.concepts.get(key) || null;
  }

  async getAllConcepts(userId: string): Promise<LearningConceptRecord[]> {
    return Array.from(this.concepts.values()).filter(
      r => r.userId === userId,
    );
  }

  private calculateMastery(correct: number, mistakes: number): number {
    const total = correct + mistakes;
    if (total === 0) return 0;
    return correct / total;
  }

  private getAverageForCategory(
    records: LearningConceptRecord[],
    concepts: ConceptId[],
  ): number {
    const filtered = records.filter(r => concepts.includes(r.concept));
    if (filtered.length === 0) return 0.7;
    const sum = filtered.reduce((s, r) => s + r.masteryScore, 0);
    return sum / filtered.length;
  }

  private mapErrorToConcept(error: ErrorCorrection): ConceptId {
    if (error.type === 'grammar') {
      const lower = error.explanation.toLowerCase();
      if (lower.includes('past tense') || lower.includes('past')) return 'past_tense';
      if (lower.includes('present tense') || lower.includes('present')) return 'present_tense';
      if (lower.includes('article')) return 'articles';
      if (lower.includes('subject') || lower.includes('verb agreement')) return 'subject_verb_agreement';
      if (lower.includes('plural')) return 'pluralization';
      if (lower.includes('preposition')) return 'prepositions';
      return 'past_tense';
    }
    if (error.type === 'vocabulary') return 'vocabulary';
    if (error.type === 'word_order') return 'word_order';
    if (error.type === 'naturalness') return 'fluency';
    return 'vocabulary';
  }
}
