/**
 * Repository for language error data access.
 */

import {executeQuery} from '../Database';
import type {LanguageError} from '../../models/LanguageError';
import {logger} from '../../utils/logger';

const TAG = 'LanguageErrorRepository';

export class LanguageErrorRepository {
  async create(error: LanguageError): Promise<void> {
    try {
      await executeQuery(
        `INSERT INTO language_errors (id, message_id, original, replacement, error_type, concept, explanation)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          error.id,
          error.messageId,
          error.original,
          error.replacement,
          error.errorType,
          error.concept,
          error.explanation,
        ],
      );
      logger.info(TAG, `Language error recorded: ${error.id}`);
    } catch (err) {
      logger.error(TAG, 'Failed to create language error', err);
      throw err;
    }
  }

  async getByMessageId(messageId: string): Promise<LanguageError[]> {
    try {
      const results = await executeQuery(
        'SELECT * FROM language_errors WHERE message_id = ?',
        [messageId],
      );

      const errors: LanguageError[] = [];
      for (let i = 0; i < results[0].rows.length; i++) {
        errors.push(this.mapRowToError(results[0].rows.item(i)));
      }
      return errors;
    } catch (error) {
      logger.error(TAG, 'Failed to get errors', error);
      return [];
    }
  }

  async getByConversationId(conversationId: string): Promise<LanguageError[]> {
    try {
      const results = await executeQuery(
        `SELECT e.* FROM language_errors e
         INNER JOIN messages m ON e.message_id = m.id
         WHERE m.conversation_id = ?
         ORDER BY m.timestamp ASC`,
        [conversationId],
      );

      const errors: LanguageError[] = [];
      for (let i = 0; i < results[0].rows.length; i++) {
        errors.push(this.mapRowToError(results[0].rows.item(i)));
      }
      return errors;
    } catch (error) {
      logger.error(TAG, 'Failed to get errors by conversation', error);
      return [];
    }
  }

  private mapRowToError(row: any): LanguageError {
    return {
      id: row.id,
      messageId: row.message_id,
      original: row.original,
      replacement: row.replacement,
      errorType: row.error_type,
      concept: row.concept,
      explanation: row.explanation,
    };
  }
}
