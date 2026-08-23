import {SessionRepository} from '../SessionRepository';
import {executeQuery} from '../../Database';
import type {Session} from '../../../models/Session';

jest.mock('../../Database', () => ({
  executeQuery: jest.fn(),
}));

jest.mock('../../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('SessionRepository', () => {
  let repo: SessionRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = new SessionRepository();
  });

  describe('createSession', () => {
    it('inserts a new session into conversations table', async () => {
      (executeQuery as jest.Mock).mockResolvedValue([{rows: {length: 0}}]);

      const session: Session = {
        id: 'session-123',
        userId: 'local-user',
        title: 'New conversation',
        createdAt: 1000,
        updatedAt: 1000,
        targetLanguage: 'en',
        nativeLanguage: 'hi',
      };

      await repo.createSession(session);

      expect(executeQuery).toHaveBeenCalledTimes(1);
      const [sql, params] = (executeQuery as jest.Mock).mock.calls[0];
      expect(sql).toContain('INSERT INTO conversations');
      expect(params).toEqual([
        'session-123',
        'local-user',
        1000,
        1000,
        'New conversation',
        'en',
        'hi',
      ]);
    });
  });

  describe('getAllSessions', () => {
    it('returns formatted sessions ordered by updatedAt DESC', async () => {
      const mockRows = [
        {
          id: 's-2',
          user_id: 'local-user',
          title: 'Shopping conversation',
          started_at: 2000,
          updated_at: 3000,
          target_language: 'en',
          native_language: 'hi',
        },
        {
          id: 's-1',
          user_id: 'local-user',
          title: 'New conversation',
          started_at: 1000,
          updated_at: 1000,
          target_language: 'hi',
          native_language: 'en',
        },
      ];

      (executeQuery as jest.Mock).mockImplementation((sql: string) => {
        if (sql.includes('SELECT * FROM conversations')) {
          return Promise.resolve([
            {
              rows: {
                length: mockRows.length,
                item: (i: number) => mockRows[i],
              },
            },
          ]);
        }
        if (sql.includes('SELECT original_text FROM messages')) {
          return Promise.resolve([{rows: {length: 0}}]);
        }
        return Promise.resolve([{rows: {length: 0}}]);
      });

      const sessions = await repo.getAllSessions();

      expect(sessions).toHaveLength(2);
      expect(sessions[0].id).toBe('s-2');
      expect(sessions[0].title).toBe('Shopping conversation');
      expect(sessions[1].id).toBe('s-1');
      expect(sessions[1].targetLanguage).toBe('hi');
    });

    it('derives title from first user message if title is default or missing', async () => {
      const mockRows = [
        {
          id: 's-1',
          user_id: 'local-user',
          title: 'New conversation',
          started_at: 1000,
          updated_at: 1000,
          target_language: 'en',
          native_language: 'hi',
        },
      ];

      (executeQuery as jest.Mock).mockImplementation((sql: string) => {
        if (sql.includes('SELECT * FROM conversations')) {
          return Promise.resolve([
            {
              rows: {
                length: 1,
                item: () => mockRows[0],
              },
            },
          ]);
        }
        if (sql.includes('SELECT original_text FROM messages')) {
          return Promise.resolve([
            {
              rows: {
                length: 1,
                item: () => ({original_text: 'Hello how are you today?'}),
              },
            },
          ]);
        }
        return Promise.resolve([{rows: {length: 0}}]);
      });

      const sessions = await repo.getAllSessions();

      expect(sessions).toHaveLength(1);
      expect(sessions[0].title).toBe('Hello how are you today?');
    });
  });

  describe('deleteSession', () => {
    it('deletes session record AND its associated messages from SQLite', async () => {
      (executeQuery as jest.Mock).mockResolvedValue([{rows: {length: 0}}]);

      await repo.deleteSession('s-123');

      expect(executeQuery).toHaveBeenCalledTimes(2);
      expect((executeQuery as jest.Mock).mock.calls[0][0]).toContain('DELETE FROM messages WHERE conversation_id = ?');
      expect((executeQuery as jest.Mock).mock.calls[0][1]).toEqual(['s-123']);
      expect((executeQuery as jest.Mock).mock.calls[1][0]).toContain('DELETE FROM conversations WHERE id = ?');
      expect((executeQuery as jest.Mock).mock.calls[1][1]).toEqual(['s-123']);
    });
  });
});
