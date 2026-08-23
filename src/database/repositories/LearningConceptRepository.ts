/**
 * Repository for learning concept data access.
 */

import {executeQuery} from '../Database';
import type {LearningConceptRecord} from '../../models/LearningConcept';
import type {ConceptId} from '../../types/learning';
import {logger} from '../../utils/logger';

const TAG = 'LearningConceptRepository';

export class LearningConceptRepository {
  async upsert(record: LearningConceptRecord): Promise<void> {
    try {
      await executeQuery(
        `INSERT OR REPLACE INTO learning_concepts
         (concept, user_id, mistake_count, correct_count, mastery_score, last_seen)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          record.concept,
          record.userId,
          record.mistakeCount,
          record.correctCount,
          record.masteryScore,
          record.lastSeen,
        ],
      );
    } catch (error) {
      logger.error(TAG, 'Failed to upsert learning concept', error);
      throw error;
    }
  }

  async getByUserAndConcept(
    userId: string,
    concept: ConceptId,
  ): Promise<LearningConceptRecord | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM learning_concepts WHERE user_id = ? AND concept = ?',
        [userId, concept],
      );

      if (results[0]?.rows?.length === 0) return null;
      return this.mapRowToRecord(results[0].rows.item(0));
    } catch (error) {
      logger.error(TAG, 'Failed to get learning concept', error);
      return null;
    }
  }

  async getByUserId(userId: string): Promise<LearningConceptRecord[]> {
    try {
      const results = await executeQuery(
        'SELECT * FROM learning_concepts WHERE user_id = ? ORDER BY last_seen DESC',
        [userId],
      );

      const records: LearningConceptRecord[] = [];
      for (let i = 0; i < results[0].rows.length; i++) {
        records.push(this.mapRowToRecord(results[0].rows.item(i)));
      }
      return records;
    } catch (error) {
      logger.error(TAG, 'Failed to get learning concepts', error);
      return [];
    }
  }

  private mapRowToRecord(row: any): LearningConceptRecord {
    return {
      concept: row.concept,
      userId: row.user_id,
      mistakeCount: row.mistake_count,
      correctCount: row.correct_count,
      masteryScore: row.mastery_score,
      lastSeen: row.last_seen,
    };
  }
}
