/**
 * Repository for Session (Conversation) data access.
 *
 * Encapsulates session CRUD operations over SQLite conversations table.
 * Deleting a session cleanly deletes both the conversation record and all its associated messages.
 */

import {executeQuery} from '../Database';
import type {Session} from '../../models/Session';
import {logger} from '../../utils/logger';

const TAG = 'SessionRepository';

export class SessionRepository {
  /** Create a new session record */
  async createSession(session: Session): Promise<void> {
    try {
      await executeQuery(
        `INSERT INTO conversations (id, user_id, topic, started_at, updated_at, title, target_language, native_language)
         VALUES (?, ?, 'free', ?, ?, ?, ?, ?)`,
        [
          session.id,
          session.userId,
          session.createdAt,
          session.updatedAt,
          session.title,
          session.targetLanguage,
          session.nativeLanguage,
        ],
      );
      logger.info(TAG, `Session created: ${session.id} (title="${session.title}")`);
    } catch (error) {
      logger.error(TAG, 'Failed to create session', error);
      throw error;
    }
  }

  /** Get all sessions sorted by updatedAt descending */
  async getAllSessions(): Promise<Session[]> {
    try {
      const results = await executeQuery(
        `SELECT * FROM conversations ORDER BY COALESCE(updated_at, started_at) DESC`,
      );

      const sessions: Session[] = [];
      if (!results[0] || !results[0].rows) return sessions;

      for (let i = 0; i < results[0].rows.length; i++) {
        const row = results[0].rows.item(i);
        let title = row.title;

        // If title is missing or default "New conversation", attempt deterministic derivation from first user message
        if (!title || title === 'New conversation') {
          const derived = await this.deriveTitleFromFirstMessage(row.id);
          if (derived) {
            title = derived;
          } else {
            title = 'New conversation';
          }
        }

        sessions.push({
          id: row.id,
          userId: row.user_id || 'local-user',
          title,
          createdAt: row.started_at,
          updatedAt: row.updated_at || row.started_at,
          targetLanguage: row.target_language || 'en',
          nativeLanguage: row.native_language || 'en',
        });
      }

      return sessions;
    } catch (error) {
      logger.error(TAG, 'Failed to get all sessions', error);
      return [];
    }
  }

  /** Get session by ID */
  async getSessionById(id: string): Promise<Session | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM conversations WHERE id = ?',
        [id],
      );

      if (results[0]?.rows?.length === 0) return null;
      const row = results[0].rows.item(0);

      let title = row.title;
      if (!title || title === 'New conversation') {
        const derived = await this.deriveTitleFromFirstMessage(row.id);
        title = derived || 'New conversation';
      }

      return {
        id: row.id,
        userId: row.user_id || 'local-user',
        title,
        createdAt: row.started_at,
        updatedAt: row.updated_at || row.started_at,
        targetLanguage: row.target_language || 'en',
        nativeLanguage: row.native_language || 'en',
      };
    } catch (error) {
      logger.error(TAG, 'Failed to get session by ID', error);
      return null;
    }
  }

  /** Update session title and updatedAt timestamp */
  async updateSessionTitleAndTimestamp(
    id: string,
    title: string,
    updatedAt: number,
  ): Promise<void> {
    try {
      await executeQuery(
        'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?',
        [title, updatedAt, id],
      );
      logger.info(TAG, `Session updated: ${id} title="${title}"`);
    } catch (error) {
      logger.error(TAG, 'Failed to update session title and timestamp', error);
    }
  }

  /** Update session timestamp only */
  async updateSessionTimestamp(id: string, updatedAt: number): Promise<void> {
    try {
      await executeQuery(
        'UPDATE conversations SET updated_at = ? WHERE id = ?',
        [updatedAt, id],
      );
    } catch (error) {
      logger.error(TAG, 'Failed to update session timestamp', error);
    }
  }

  /** Delete session and its messages safely */
  async deleteSession(id: string): Promise<void> {
    try {
      // 1. Delete all messages for this session
      await executeQuery('DELETE FROM messages WHERE conversation_id = ?', [id]);
      // 2. Delete the session record
      await executeQuery('DELETE FROM conversations WHERE id = ?', [id]);
      logger.info(TAG, `Session deleted cleanly: ${id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to delete session', error);
      throw error;
    }
  }

  /** Helper to derive title from the first user message of a session */
  private async deriveTitleFromFirstMessage(conversationId: string): Promise<string | null> {
    try {
      const res = await executeQuery(
        `SELECT original_text FROM messages WHERE conversation_id = ? AND role = 'user' ORDER BY timestamp ASC LIMIT 1`,
        [conversationId],
      );
      if (res[0]?.rows?.length > 0) {
        const text = res[0].rows.item(0).original_text;
        if (text && text.trim().length > 0) {
          const trimmed = text.trim();
          return trimmed.length > 35 ? `${trimmed.substring(0, 35)}...` : trimmed;
        }
      }
    } catch {
      // Fallback silently if query fails
    }
    return null;
  }
}
