/**
 * Migration runner tests.
 *
 * Safety properties verified:
 *   - Idempotent: applied migrations are never re-executed
 *   - Transactional: failed migrations don't record version
 *   - Concurrency-safe: concurrent calls don't double-execute
 *   - Retry-safe: failed migrations retry on next startup
 *   - Fresh install: v1 creates all tables, v2 adds columns — in correct order
 *   - Existing DB upgrade: v1 skipped, v2 adds translated_text to existing messages
 *   - Broken state resilience: if messages table missing when v2 runs, skip gracefully
 */

import SQLite from 'react-native-sqlite-storage';

// ─── Mock SQLite ──────────────────────────────────────────

const mockExecuteSql = jest.fn();
const mockTransaction = jest.fn();

const createMockDb = () => ({
  executeSql: mockExecuteSql,
  transaction: mockTransaction,
  close: jest.fn().mockResolvedValue(undefined),
});

(SQLite.openDatabase as jest.Mock).mockResolvedValue(createMockDb());

// Mock logger to suppress output during tests
jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

// The module under test
import {runMigrations} from '../migrations';
import {logger} from '../../utils/logger';

// ─── Helpers ──────────────────────────────────────────────

/**
 * Create a PRAGMA table_info response mock that lists the specified columns.
 */
function makeTableInfoResult(columns: string[]) {
  return [
    {
      rows: {
        length: columns.length,
        item: (i: number) => ({name: columns[i]}),
      },
    },
  ];
}

/**
 * Create an empty PRAGMA table_info (table does not exist or has no columns).
 */
function makeEmptyTableInfo() {
  return [{rows: {length: 0, item: () => null}}];
}

// ─── Standard mock implementations ──────────────────────

function setupStandardTransactionMock() {
  mockTransaction.mockImplementation(async (fn: (tx: any) => void) => {
    const queue: {sql: string; params?: any[]}[] = [];
    const tx = {
      executeSql: (sql: string, params?: any[]) => {
        queue.push({sql, params});
      },
    };
    fn(tx);
    for (const item of queue) {
      await mockExecuteSql(item.sql, item.params);
    }
  });
}

// ─── Tests ────────────────────────────────────────────────

describe('Migrations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupStandardTransactionMock();

    // Default executeSql: succeed silently for everything
    mockExecuteSql.mockResolvedValue([{rows: {length: 0, item: () => null}}]);
  });

  // ──────────────────────────────────────────────────────────
  // REGRESSION TESTS: Fresh install ordering
  // ──────────────────────────────────────────────────────────

  describe('REGRESSION — Fresh install ordering', () => {
    test('fresh install: v1 creates base tables, v2 runs ALTER after v1 commits', async () => {
      // Simulate: fresh DB — _migrations has no rows, no tables exist
      const executedSql: string[] = [];

      mockExecuteSql.mockImplementation((sql: string, _params?: any[]) => {
        executedSql.push(sql.trim());

        // PRAGMA table_info for messages: return empty (table doesn't exist initially)
        // But once we've seen CREATE TABLE messages, pretend it exists
        if (sql.includes('PRAGMA table_info(messages)')) {
          const messagesCreated = executedSql.some(s =>
            s.includes('CREATE TABLE') && s.includes('messages'),
          );
          if (messagesCreated) {
            // messages exists but WITHOUT translated_text (simulates fresh v1 state)
            return Promise.resolve(makeTableInfoResult([
              'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
            ]));
          }
          return Promise.resolve(makeEmptyTableInfo());
        }

        // SELECT from _migrations — fresh install returns no rows
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([{rows: {length: 0, item: () => null}}]);
        }

        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await runMigrations();

      // v1 must have created messages table
      const messagesCreated = executedSql.some(
        s => s.includes('CREATE TABLE') && s.toLowerCase().includes('messages'),
      );
      expect(messagesCreated).toBe(true);

      // v2's ALTER TABLE must have run after messages was created
      const alterMessages = executedSql.some(
        s => s.includes('ALTER TABLE') && s.includes('messages') && s.includes('translated_text'),
      );
      expect(alterMessages).toBe(true);

      // v1 must appear BEFORE v2's ALTER TABLE in execution order
      const messagesCreateIdx = executedSql.findIndex(
        s => s.includes('CREATE TABLE') && s.toLowerCase().includes('messages'),
      );
      const alterIdx = executedSql.findIndex(
        s => s.includes('ALTER TABLE') && s.includes('translated_text'),
      );
      expect(messagesCreateIdx).toBeGreaterThanOrEqual(0);
      expect(alterIdx).toBeGreaterThan(messagesCreateIdx);
    });

    test('fresh install: both v1 and v2 version records are inserted', async () => {
      const insertedVersions: number[] = [];

      mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
        if (sql.includes('INSERT INTO _migrations') && params) {
          insertedVersions.push(params[0] as number);
        }
        if (sql.includes('PRAGMA table_info(messages)')) {
          // Simulate messages table existing from v1 without translated_text
          return Promise.resolve(makeTableInfoResult([
            'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
          ]));
        }
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([{rows: {length: 0, item: () => null}}]);
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await runMigrations();

      expect(insertedVersions).toContain(1);
      expect(insertedVersions).toContain(2);
      expect(insertedVersions).toContain(3);
      expect(insertedVersions).toContain(4);
      expect(insertedVersions).toEqual([1, 2, 3, 4]); // In correct order
    });

    test('fresh install: user_profiles ADD COLUMN hindi_display_mode and theme_mode also run', async () => {
      const executedSql: string[] = [];

      mockExecuteSql.mockImplementation((sql: string, _params?: any[]) => {
        executedSql.push(sql.trim());

        if (sql.includes('PRAGMA table_info(messages)')) {
          return Promise.resolve(makeTableInfoResult([
            'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
          ]));
        }
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([{rows: {length: 0, item: () => null}}]);
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await runMigrations();

      const alterProfiles = executedSql.some(
        s => s.includes('ALTER TABLE') && s.includes('user_profiles') && s.includes('hindi_display_mode'),
      );
      expect(alterProfiles).toBe(true);

      const alterTheme = executedSql.some(
        s => s.includes('ALTER TABLE') && s.includes('user_profiles') && s.includes('theme_mode'),
      );
      expect(alterTheme).toBe(true);
    });
  });

  // ──────────────────────────────────────────────────────────
  // REGRESSION TESTS: Existing database upgrade
  // ──────────────────────────────────────────────────────────

  describe('REGRESSION — Existing database upgrade (v1 already applied)', () => {
    test('existing DB with v1 applied: skips v1, applies v2 ALTER TABLE', async () => {
      const executedSql: string[] = [];

      mockExecuteSql.mockImplementation((sql: string, _params?: any[]) => {
        executedSql.push(sql.trim());

        // _migrations has version 1
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([
            {rows: {length: 1, item: (_i: number) => ({version: 1})}},
          ]);
        }
        // messages table exists from v1, WITHOUT translated_text
        if (sql.includes('PRAGMA table_info(messages)')) {
          return Promise.resolve(makeTableInfoResult([
            'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
          ]));
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await runMigrations();

      // v1 should NOT have run (already applied)
      const createTableRan = executedSql.some(
        s => s.includes('CREATE TABLE IF NOT EXISTS user_profiles'),
      );
      expect(createTableRan).toBe(false);

      // v2 ALTER TABLE should have run
      const alterMessages = executedSql.some(
        s => s.includes('ALTER TABLE') && s.includes('messages') && s.includes('translated_text'),
      );
      expect(alterMessages).toBe(true);

      // v2 version should have been recorded
      const insertV2 = executedSql.some(
        s => s.includes('INSERT INTO _migrations'),
      );
      expect(insertV2).toBe(true);
    });

    test('existing DB with v1, v2, v3, v4 applied: skips all', async () => {
      const executedSql: string[] = [];

      mockExecuteSql.mockImplementation((sql: string, _params?: any[]) => {
        executedSql.push(sql.trim());

        // All v1, v2, v3, v4 applied
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([
            {
              rows: {
                length: 4,
                item: (i: number) => ({version: i + 1}),
              },
            },
          ]);
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await runMigrations();

      // No CREATE TABLE or ALTER TABLE should run
      const anyDdl = executedSql.some(
        s => s.includes('CREATE TABLE IF NOT EXISTS user_profiles') || s.includes('ALTER TABLE'),
      );
      expect(anyDdl).toBe(false);

      expect(logger.info).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('already applied'),
      );
    });
  });

  // ──────────────────────────────────────────────────────────
  // REGRESSION TESTS: Broken state resilience
  // ──────────────────────────────────────────────────────────

  describe('REGRESSION — Broken state resilience', () => {
    test('if messages table is missing when v2 runs: logs warning, skips ALTER, records v2', async () => {
      // Simulates worst-case scenario: _migrations somehow has v1 but messages doesn't exist
      const executedSql: string[] = [];
      const insertedVersions: number[] = [];

      mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
        executedSql.push(sql.trim());
        if (sql.includes('INSERT INTO _migrations') && params) {
          insertedVersions.push(params[0] as number);
        }
        // _migrations has version 1 (v1 was supposedly applied)
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([
            {rows: {length: 1, item: () => ({version: 1})}},
          ]);
        }
        // messages table does NOT exist (PRAGMA returns empty)
        if (sql.includes('PRAGMA table_info(messages)')) {
          return Promise.resolve(makeEmptyTableInfo());
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      // Must NOT throw
      await expect(runMigrations()).resolves.not.toThrow();

      // Must have logged a warning about the missing table
      expect(logger.warn).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('messages table does not exist'),
      );

      // ALTER TABLE must NOT have run (would crash with "no such table")
      const alterRan = executedSql.some(
        s => s.includes('ALTER TABLE') && s.includes('messages'),
      );
      expect(alterRan).toBe(false);

      // v2 version must still have been recorded (so we don't loop forever)
      expect(insertedVersions).toContain(2);
    });

    test('if translated_text column already exists: preCheck skips ALTER, records v2', async () => {
      const executedSql: string[] = [];
      const insertedVersions: number[] = [];

      mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
        executedSql.push(sql.trim());
        if (sql.includes('INSERT INTO _migrations') && params) {
          insertedVersions.push(params[0] as number);
        }
        if (sql.includes('SELECT version FROM _migrations')) {
          return Promise.resolve([
            {rows: {length: 1, item: () => ({version: 1})}},
          ]);
        }
        // messages already has translated_text (already migrated somehow)
        if (sql.includes('PRAGMA table_info(messages)')) {
          return Promise.resolve(makeTableInfoResult([
            'id', 'conversation_id', 'role', 'original_text', 'corrected_text',
            'timestamp', 'translated_text',
          ]));
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      });

      await expect(runMigrations()).resolves.not.toThrow();

      // v2 ALTER TABLE for translated_text must NOT have run
      const alterRan = executedSql.some(s => s.includes('ALTER TABLE') && s.includes('translated_text'));
      expect(alterRan).toBe(false);

      // v2 version must have been recorded
      expect(insertedVersions).toContain(2);

      expect(logger.info).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('already exists'),
      );
    });
  });

  // ──────────────────────────────────────────────────────────
  // ORIGINAL TESTS: Core migration properties
  // ──────────────────────────────────────────────────────────

  test('TEST 1 — Fresh database: runs migration 1 and records version', async () => {
    const insertedVersions: number[] = [];

    mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO _migrations') && params) {
        insertedVersions.push(params[0]);
      }
      if (sql.includes('PRAGMA table_info(messages)')) {
        // Simulate messages just created by v1
        return Promise.resolve(makeTableInfoResult([
          'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
        ]));
      }
      if (sql.includes('SELECT version FROM _migrations')) {
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    await runMigrations();

    expect(insertedVersions).toContain(1);
    expect(logger.info).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('committed'),
    );
  });

  test('TEST 2 — Existing database with versions 1, 2, 3, and 4: skips all', async () => {
    mockExecuteSql.mockImplementation((sql: string) => {
      if (sql.includes('SELECT version FROM _migrations')) {
        return Promise.resolve([
          {
            rows: {
              length: 4,
              item: (i: number) => ({version: i + 1}),
            },
          },
        ]);
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    await runMigrations();

    expect(logger.info).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('already applied'),
    );
  });

  test('TEST 3 — Repeated initialization: no double-execution', async () => {
    let callCount = 0;
    const insertedVersions: number[] = [];

    mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO _migrations') && params) {
        insertedVersions.push(params[0]);
      }
      if (sql.includes('PRAGMA table_info(messages)')) {
        return Promise.resolve(makeTableInfoResult([
          'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
        ]));
      }
      if (sql.includes('SELECT version FROM _migrations')) {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve([{rows: {length: 0, item: () => null}}]);
        }
        return Promise.resolve([
          {rows: {length: 2, item: (i: number) => ({version: i + 1})}},
        ]);
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    await runMigrations();
    await runMigrations();

    const v1Inserts = insertedVersions.filter(v => v === 1);
    expect(v1Inserts.length).toBe(1);
  });

  test('TEST 4 — Concurrent initialization: runs once', async () => {
    let selectResolve: () => void;
    const selectPromise = new Promise<void>((resolve) => {
      selectResolve = resolve;
    });
    const insertedVersions: number[] = [];

    mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO _migrations') && params) {
        insertedVersions.push(params[0]);
      }
      if (sql.includes('PRAGMA table_info(messages)')) {
        return Promise.resolve(makeTableInfoResult([
          'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
        ]));
      }
      if (sql.includes('SELECT version FROM _migrations')) {
        return selectPromise.then(() =>
          Promise.resolve([{rows: {length: 0, item: () => null}}]),
        );
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    const results = Promise.all([
      runMigrations(),
      runMigrations(),
      runMigrations(),
    ]);

    selectResolve!();
    await results;

    const v1Inserts = insertedVersions.filter(v => v === 1);
    expect(v1Inserts.length).toBe(1);

    expect(logger.info).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('already in progress'),
    );
  });

  test('TEST 6 — Migration SQL fails: transaction rolls back, version NOT recorded', async () => {
    const insertedVersions: number[] = [];

    mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO _migrations') && params) {
        insertedVersions.push(params[0]);
      }
      if (sql.includes('CREATE TABLE IF NOT EXISTS user_profiles')) {
        return Promise.reject(new Error('SQL error: table creation failed'));
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    await expect(runMigrations()).rejects.toThrow('SQL error: table creation failed');

    expect(insertedVersions).not.toContain(1);

    expect(logger.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('FAILED'),
      expect.any(Error),
    );
  });

  test('TEST 7 — Failed migration retries on next startup', async () => {
    let attempts = 0;
    const insertedVersions: number[] = [];

    mockExecuteSql.mockImplementation((sql: string, params?: any[]) => {
      if (sql.includes('INSERT INTO _migrations') && params) {
        insertedVersions.push(params[0]);
      }
      if (sql.includes('PRAGMA table_info(messages)')) {
        return Promise.resolve(makeTableInfoResult([
          'id', 'conversation_id', 'role', 'original_text', 'corrected_text', 'timestamp',
        ]));
      }
      if (sql.includes('SELECT version FROM _migrations')) {
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      }
      if (sql.includes('CREATE TABLE IF NOT EXISTS user_profiles')) {
        attempts++;
        if (attempts === 1) {
          return Promise.reject(new Error('SQL error: table creation failed'));
        }
        return Promise.resolve([{rows: {length: 0, item: () => null}}]);
      }
      return Promise.resolve([{rows: {length: 0, item: () => null}}]);
    });

    await expect(runMigrations()).rejects.toThrow('SQL error: table creation failed');

    await runMigrations();

    const v1Inserts = insertedVersions.filter(v => v === 1);
    expect(v1Inserts.length).toBe(1);

    expect(logger.info).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('committed'),
    );
  });
});
