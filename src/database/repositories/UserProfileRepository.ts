/**
 * Repository for user profile data access.
 * All SQL is contained within repositories — UI never executes raw SQL.
 */

import {executeQuery} from '../Database';
import type {UserProfile} from '../../models/UserProfile';
import {logger} from '../../utils/logger';

const TAG = 'UserProfileRepository';

export class UserProfileRepository {
  async create(profile: UserProfile): Promise<void> {
    try {
      await executeQuery(
        `INSERT INTO user_profiles (id, name, native_language, target_language, proficiency, hindi_display_mode, theme_mode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          profile.id,
          profile.name,
          profile.nativeLanguage,
          profile.targetLanguage,
          profile.proficiency,
          profile.hindiDisplayMode || 'romanized',
          profile.themeMode || 'system',
          profile.createdAt,
        ],
      );
      logger.info(TAG, `Profile created: ${profile.id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to create profile', error);
      throw error;
    }
  }

  async getById(id: string): Promise<UserProfile | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM user_profiles WHERE id = ?',
        [id],
      );

      if (results[0]?.rows?.length === 0) {
        return null;
      }

      const row = results[0].rows.item(0);
      return this.mapRowToProfile(row);
    } catch (error) {
      logger.error(TAG, 'Failed to get profile', error);
      return null;
    }
  }

  async getLatest(): Promise<UserProfile | null> {
    try {
      const results = await executeQuery(
        'SELECT * FROM user_profiles ORDER BY created_at DESC LIMIT 1',
      );

      if (results[0]?.rows?.length === 0) {
        return null;
      }

      return this.mapRowToProfile(results[0].rows.item(0));
    } catch (error) {
      logger.error(TAG, 'Failed to get latest profile', error);
      return null;
    }
  }

  async update(profile: UserProfile): Promise<void> {
    try {
      await executeQuery(
        `UPDATE user_profiles
         SET name = ?, native_language = ?, target_language = ?, proficiency = ?, hindi_display_mode = ?, theme_mode = ?
         WHERE id = ?`,
        [
          profile.name,
          profile.nativeLanguage,
          profile.targetLanguage,
          profile.proficiency,
          profile.hindiDisplayMode || 'romanized',
          profile.themeMode || 'system',
          profile.id,
        ],
      );
      logger.info(TAG, `Profile updated: ${profile.id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to update profile', error);
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await executeQuery('DELETE FROM user_profiles WHERE id = ?', [id]);
      logger.info(TAG, `Profile deleted: ${id}`);
    } catch (error) {
      logger.error(TAG, 'Failed to delete profile', error);
      throw error;
    }
  }

  async exists(): Promise<boolean> {
    try {
      const results = await executeQuery(
        'SELECT COUNT(*) as count FROM user_profiles',
      );
      return results[0]?.rows?.item(0)?.count > 0;
    } catch {
      return false;
    }
  }

  private mapRowToProfile(row: any): UserProfile {
    return {
      id: row.id,
      name: row.name || '',
      nativeLanguage: row.native_language,
      targetLanguage: row.target_language,
      proficiency: row.proficiency,
      hindiDisplayMode: row.hindi_display_mode || 'romanized',
      themeMode: row.theme_mode || 'system',
      createdAt: row.created_at,
    };
  }
}
