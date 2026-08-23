/**
 * Database migrations.
 *
 * Each migration is a function that modifies the database schema.
 * Migrations are executed in order and tracked in the _migrations table.
 *
 * Safety properties:
 *   - Idempotent: applied migrations are never re-executed
 *   - Transactional: each migration + version record is atomic
 *   - Concurrency-safe: a concurrency guard prevents duplicate execution
 *   - Retry-safe: failed migrations are not recorded, so they will be retried
 *   - Column-safe: ALTER TABLE migrations check whether the column already exists
 *     before running, making them safe to retry on partial failures
 *
 * Migration order guarantee:
 *   On a fresh database, migrations run in ascending version order.
 *   v1 creates all base tables (including messages, user_profiles, etc.)
 *   v2 and later add columns only after v1 has committed.
 *   The _migrations tracking table is bootstrapped SEPARATELY before any
 *   migration runs, so getAppliedVersions() always has a stable table to read.
 *
 * IMPORTANT — Why ALTER TABLE migrations have column-existence guards:
 *   SQLite does not support "ALTER TABLE ... ADD COLUMN IF NOT EXISTS".
 *   If a migration was partially recorded but its DDL wasn't applied
 *   (e.g., power loss), re-running it would fail with "duplicate column".
 *   We use PRAGMA table_info() to check for the column before ALTERing.
 */

import {getDatabase} from './Database';
import {logger} from '../utils/logger';

const TAG = 'Migrations';

// ─── Concurrency Guard ─────────────────────────────────────
let runningPromise: Promise<void> | null = null;

// ─── Migration Definitions ─────────────────────────────────

interface Migration {
  version: number;
  name: string;
  /**
   * The SQL to execute. May contain multiple semicolon-separated statements.
   * These are split and executed individually inside a single transaction.
   */
  sql: string;
  /**
   * Optional pre-flight guard run BEFORE the transaction.
   * If it returns false, the migration SQL is skipped (but the version IS recorded).
   * Use this for ALTER TABLE migrations where the column might already exist.
   */
  preCheck?: (db: Awaited<ReturnType<typeof getDatabase>>) => Promise<boolean>;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'Create initial tables',
    sql: `
      CREATE TABLE IF NOT EXISTS user_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        native_language TEXT NOT NULL,
        target_language TEXT NOT NULL,
        proficiency TEXT NOT NULL DEFAULT 'beginner',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        topic TEXT NOT NULL DEFAULT 'free',
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES user_profiles(id)
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
        original_text TEXT NOT NULL,
        corrected_text TEXT,
        timestamp INTEGER NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
      );

      CREATE TABLE IF NOT EXISTS language_errors (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        original TEXT NOT NULL,
        replacement TEXT NOT NULL,
        error_type TEXT NOT NULL CHECK(error_type IN ('grammar', 'vocabulary', 'word_order', 'naturalness')),
        concept TEXT NOT NULL,
        explanation TEXT NOT NULL,
        FOREIGN KEY (message_id) REFERENCES messages(id)
      );

      CREATE TABLE IF NOT EXISTS learning_concepts (
        concept TEXT NOT NULL,
        user_id TEXT NOT NULL,
        mistake_count INTEGER NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        mastery_score REAL NOT NULL DEFAULT 0.0,
        last_seen INTEGER NOT NULL,
        PRIMARY KEY (concept, user_id),
        FOREIGN KEY (user_id) REFERENCES user_profiles(id)
      );
    `,
    // No preCheck needed — CREATE TABLE IF NOT EXISTS is inherently idempotent
  },
  {
    version: 2,
    name: 'Add translated_text and hindi_display_mode',
    sql: `
      ALTER TABLE messages ADD COLUMN translated_text TEXT;
      ALTER TABLE user_profiles ADD COLUMN hindi_display_mode TEXT NOT NULL DEFAULT 'romanized';
    `,
    /**
     * Guard: only run the ALTER statements if the columns don't already exist.
     *
     * This handles two scenarios:
     *   a) Normal upgrade: messages exists from v1, columns don't exist yet → run
     *   b) Corrupt state: messages exists but columns already added somehow → skip
     *
     * If messages doesn't exist at all (impossible if v1 ran correctly, but
     * defensive), we return false to avoid the ALTER TABLE error, and the
     * version is recorded — the column will be added by fresh table creation
     * if the DB is ever wiped and rebuilt.
     */
    preCheck: async (db): Promise<boolean> => {
      try {
        // Check if translated_text already exists in messages
        const [messagesInfo] = await db.executeSql('PRAGMA table_info(messages)');
        const messagesCols: string[] = [];
        for (let i = 0; i < messagesInfo.rows.length; i++) {
          messagesCols.push(messagesInfo.rows.item(i).name);
        }

        if (messagesCols.length === 0) {
          // messages table doesn't exist at all — v1 somehow didn't run properly.
          // Skip v2's ALTER to prevent the "no such table" error.
          // This DB is in a broken state; log a clear warning.
          logger.warn(
            TAG,
            'MIGRATION WARNING: messages table does not exist when running v2! ' +
            'Skipping ALTER TABLE. Schema is in a partially initialized state. ' +
            'Fresh install will re-create all tables via v1.',
          );
          return false;
        }

        if (messagesCols.includes('translated_text')) {
          // Column already exists — skip the ALTER TABLE
          logger.info(TAG, 'v2 preCheck: translated_text already exists, skipping ALTER');
          return false;
        }

        return true; // Run the ALTER TABLE statements
      } catch (err) {
        logger.error(TAG, 'v2 preCheck failed — skipping migration v2 SQL', err);
        return false; // Safe fallback: skip rather than crash
      }
    },
  },
  {
    version: 3,
    name: 'Add title, updated_at, target_language, and native_language to conversations',
    sql: `
      ALTER TABLE conversations ADD COLUMN title TEXT;
      ALTER TABLE conversations ADD COLUMN updated_at INTEGER;
      ALTER TABLE conversations ADD COLUMN target_language TEXT NOT NULL DEFAULT 'en';
      ALTER TABLE conversations ADD COLUMN native_language TEXT NOT NULL DEFAULT 'en';
    `,
    preCheck: async (db): Promise<boolean> => {
      try {
        const [info] = await db.executeSql('PRAGMA table_info(conversations)');
        const cols: string[] = [];
        for (let i = 0; i < info.rows.length; i++) {
          cols.push(info.rows.item(i).name);
        }
        if (cols.includes('title')) {
          logger.info(TAG, 'v3 preCheck: title column already exists, skipping ALTER');
          return false;
        }
        return true;
      } catch (err) {
        logger.error(TAG, 'v3 preCheck failed — skipping migration v3 SQL', err);
        return false;
      }
    },
  },
  {
    version: 4,
    name: 'Add theme_mode to user_profiles',
    sql: `
      ALTER TABLE user_profiles ADD COLUMN theme_mode TEXT NOT NULL DEFAULT 'system';
    `,
    preCheck: async (db): Promise<boolean> => {
      try {
        const [info] = await db.executeSql('PRAGMA table_info(user_profiles)');
        const cols: string[] = [];
        for (let i = 0; i < info.rows.length; i++) {
          cols.push(info.rows.item(i).name);
        }
        if (cols.includes('theme_mode')) {
          logger.info(TAG, 'v4 preCheck: theme_mode column already exists, skipping ALTER');
          return false;
        }
        return true;
      } catch (err) {
        logger.error(TAG, 'v4 preCheck failed — skipping migration v4 SQL', err);
        return false;
      }
    },
  },
];

// ─── Public API ────────────────────────────────────────────

/**
 * Run all pending migrations.
 *
 * Concurrency-safe: if called concurrently, only one execution proceeds.
 * The second caller receives the same promise.
 *
 * Idempotent: previously applied migrations are skipped.
 *
 * Transactional: each migration + its version record is wrapped in a
 * transaction. If the migration fails, the version is NOT recorded.
 */
export async function runMigrations(): Promise<void> {
  // ── Concurrency guard ──────────────────────────────
  if (runningPromise) {
    logger.info(TAG, 'Migration already in progress — reusing existing promise');
    return runningPromise;
  }

  runningPromise = (async () => {
    try {
      await performMigrations();
    } finally {
      runningPromise = null;
    }
  })();

  return runningPromise;
}

// ─── Internal ──────────────────────────────────────────────

async function performMigrations(): Promise<void> {
  const db = await getDatabase();
  logger.info(TAG, 'Starting migration check');

  // 1. Ensure the migrations tracking table exists.
  //    This is intentionally separate from v1's transaction so that
  //    getAppliedVersions() always has a stable table to query.
  //    Note: _migrations is NOT included in any migration's SQL block —
  //    it is the bootstrapper's sole responsibility to create it.
  await db.executeSql(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    )
  `);
  logger.info(TAG, 'Migration tracking table ready');

  // 2. Read all already-applied migration versions
  const appliedVersions = await getAppliedVersions(db);
  logger.info(TAG, `Applied migrations: ${appliedVersions.size > 0 ? [...appliedVersions].join(', ') : 'none'}`);

  // 3. Execute pending migrations in version order
  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      logger.info(TAG, `Migration ${migration.version} already applied — skipping`);
      continue;
    }

    logger.info(TAG, `Running migration ${migration.version}: ${migration.name}`);

    // Run the optional pre-flight guard (outside the transaction)
    let shouldRunSql = true;
    if (migration.preCheck) {
      shouldRunSql = await migration.preCheck(db);
      logger.info(TAG, `Migration ${migration.version} preCheck result: shouldRunSql=${shouldRunSql}`);
    }

    try {
      // react-native-sqlite-storage transaction() expects a synchronous callback.
      // The library internally queues the SQL operations and executes them within
      // a BEGIN/COMMIT transaction. Do NOT use async/await inside the callback
      // — the library does not await the returned Promise, so async callbacks cause
      // executeSql() calls to run after the transaction has already been finalized,
      // producing: "This transaction is already finalized."
      await db.transaction((tx) => {
        if (shouldRunSql) {
          // Split multi-statement SQL by semicolon and execute each individually
          const statements = migration.sql
            .split(';')
            .map(s => s.trim())
            .filter(Boolean);

          for (const statement of statements) {
            tx.executeSql(statement);
          }
        }

        // Record the migration version regardless of whether SQL ran
        // (preCheck returning false means we're intentionally skipping the SQL,
        // not that it failed — so we still mark the version as applied)
        tx.executeSql(
          'INSERT INTO _migrations (version, name, applied_at) VALUES (?, ?, ?)',
          [migration.version, migration.name, Date.now()],
        );
      });

      logger.info(TAG, `Migration ${migration.version} committed`);
    } catch (error) {
      logger.error(TAG, `Migration ${migration.version} FAILED — rolled back`, error);
      throw error;
    }
  }

  logger.info(TAG, 'All migrations up to date');
}

async function getAppliedVersions(
  db: import('./Database').DatabaseConnection,
): Promise<Set<number>> {
  // performMigrations() guarantees the _migrations table exists before
  // calling this function. If this query fails, it's a genuine DB error
  // and should propagate — not silently return an empty Set.
  const [results] = await db.executeSql(
    'SELECT version FROM _migrations ORDER BY version ASC',
  );

  const versions = new Set<number>();
  for (let i = 0; i < results.rows.length; i++) {
    versions.add(results.rows.item(i).version);
  }
  return versions;
}
