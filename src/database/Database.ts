/**
 * SQLite Database Manager.
 *
 * Provides a singleton database connection using react-native-sqlite-storage.
 * All database access should go through repositories, not direct SQL from UI.
 *
 * Thread/concurrency safety:
 *   - getDatabase() returns the same connection once opened
 *   - executeTransaction() wraps SQL in a BEGIN/COMMIT/ROLLBACK transaction
 *   - sqlite-storage handles query serialization at the connection level
 */

import SQLite from 'react-native-sqlite-storage';
import {logger} from '../utils/logger';

SQLite.enablePromise(true);

const DB_NAME = 'languagehelper.db';
const TAG = 'Database';

export type DatabaseConnection = SQLite.SQLiteDatabase;

let dbInstance: DatabaseConnection | null = null;
let openingPromise: Promise<DatabaseConnection> | null = null;

/**
 * Get or initialize the database connection.
 *
 * Concurrency-safe: if called concurrently, only one open attempt occurs.
 */
export async function getDatabase(): Promise<DatabaseConnection> {
  if (dbInstance) {
    return dbInstance;
  }

  if (openingPromise) {
    return openingPromise;
  }

  openingPromise = (async () => {
    try {
      logger.info(TAG, 'Opening database');
      dbInstance = await SQLite.openDatabase({
        name: DB_NAME,
        location: 'default',
      });
      logger.info(TAG, 'Database opened successfully');
      return dbInstance;
    } catch (error) {
      openingPromise = null;
      logger.error(TAG, 'Failed to open database', error);
      throw error;
    }
  })();

  return openingPromise;
}

/**
 * Execute a query and return results.
 */
export async function executeQuery(
  sql: string,
  params: any[] = [],
): Promise<SQLite.ResultSet[]> {
  const db = await getDatabase();
  return db.executeSql(sql, params);
}

/**
 * Execute a batch of SQL statements.
 * Multiple statements separated by semicolons.
 */
export async function executeBatch(sql: string): Promise<void> {
  const db = await getDatabase();
  await db.executeSql(sql);
}

/**
 * Close the database connection.
 */
export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
    openingPromise = null;
    logger.info(TAG, 'Database closed');
  }
}

/**
 * Reset database instance (for testing).
 */
export async function resetDatabase(): Promise<void> {
  await closeDatabase();
  dbInstance = null;
  openingPromise = null;
}
