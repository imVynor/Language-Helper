/**
 * Repository for conversation data access.
 */

import {executeQuery} from '../Database';
import type {Conversation} from '../../models/Conversation';
import {logger} from '../../utils/logger';

const TAG = 'ConversationRepository';

export class ConversationRepository {
  async create(conversation: Conversation): Promise<void> {
    try {
      await executeQuery(
        `INSERT INTO conversations (id, user_id, topic, started_at)
         VALUES (?, ?, ?, ?)`,
        [conversation.id, conversation.userId, conversation.topic, conversation.startedAt],
      );
      logger.info(TAG, `Conversation created: ${conversation.id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to create conversation', error);
      throw error;
    }
  }

  async getById(id: string): Promise<Conversation | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM conversations WHERE id = ?',
        [id],
      );

      if (results[0]?.rows?.length === 0) return null;
      return this.mapRowToConversation(results[0].rows.item(0));
    } catch (error) {
      logger.error(TAG, 'Failed to get conversation', error);
      return null;
    }
  }

  async getByUserId(userId: string, limit: number = 20): Promise<Conversation[]> {
    try {
      const results = await executeQuery(
        'SELECT * FROM conversations WHERE user_id = ? ORDER BY started_at DESC LIMIT ?',
        [userId, limit],
      );

      const conversations: Conversation[] = [];
      for (let i = 0; i < results[0].rows.length; i++) {
        conversations.push(this.mapRowToConversation(results[0].rows.item(i)));
      }
      return conversations;
    } catch (error) {
      logger.error(TAG, 'Failed to get conversations', error);
      return [];
    }
  }

  async getLatestByUserId(userId: string): Promise<Conversation | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM conversations WHERE user_id = ? ORDER BY started_at DESC LIMIT 1',
        [userId],
      );

      if (results[0]?.rows?.length === 0) return null;
      return this.mapRowToConversation(results[0].rows.item(0));
    } catch (error) {
      logger.error(TAG, 'Failed to get latest conversation', error);
      return null;
    }
  }

  async endConversation(id: string): Promise<void> {
    try {
      await executeQuery(
        'UPDATE conversations SET ended_at = ? WHERE id = ?',
        [Date.now(), id],
      );
      logger.info(TAG, `Conversation ended: ${id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to end conversation', error);
      throw error;
    }
  }

  private mapRowToConversation(row: any): Conversation {
    return {
      id: row.id,
      userId: row.user_id,
      topic: row.topic,
      startedAt: row.started_at,
      endedAt: row.ended_at ?? undefined,
    };
  }
}
