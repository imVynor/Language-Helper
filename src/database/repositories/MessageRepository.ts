/**
 * Repository for message data access.
 */

import {executeQuery} from '../Database';
import type {Message} from '../../models/Message';
import {logger} from '../../utils/logger';

const TAG = 'MessageRepository';

export class MessageRepository {
  async create(message: Message): Promise<void> {
    try {
      await executeQuery(
        `INSERT INTO messages (id, conversation_id, role, original_text, corrected_text, translated_text, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          message.id,
          message.conversationId,
          message.role,
          message.originalText,
          message.correctedText,
          message.translatedText ?? null,
          message.timestamp,
        ],
      );
      logger.info(TAG, `Message created: ${message.id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to create message', error);
      throw error;
    }
  }

  async getByConversationId(
    conversationId: string,
    limit: number = 100,
  ): Promise<Message[]> {
    try {
      const results = await executeQuery(
        'SELECT * FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC LIMIT ?',
        [conversationId, limit],
      );

      const messages: Message[] = [];
      for (let i = 0; i < results[0].rows.length; i++) {
        messages.push(this.mapRowToMessage(results[0].rows.item(i)));
      }
      return messages;
    } catch (error) {
      logger.error(TAG, 'Failed to get messages', error);
      return [];
    }
  }

  async getById(id: string): Promise<Message | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM messages WHERE id = ?',
        [id],
      );

      if (results[0]?.rows?.length === 0) return null;
      return this.mapRowToMessage(results[0].rows.item(0));
    } catch (error) {
      logger.error(TAG, 'Failed to get message', error);
      return null;
    }
  }

  async deleteByConversationId(conversationId: string): Promise<void> {
    try {
      await executeQuery(
        'DELETE FROM messages WHERE conversation_id = ?',
        [conversationId],
      );
    } catch (error) {
      logger.error(TAG, 'Failed to delete messages', error);
      throw error;
    }
  }

  private mapRowToMessage(row: any): Message {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role,
      originalText: row.original_text,
      correctedText: row.corrected_text ?? null,
      translatedText: row.translated_text ?? null,
      timestamp: row.timestamp,
    };
  }
}
