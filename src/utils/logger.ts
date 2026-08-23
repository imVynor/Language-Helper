/**
 * Simple logging utility.
 * In production, could integrate with a proper logging system.
 */

const isDev = __DEV__ || process.env.NODE_ENV === 'development';

export const logger = {
  info: (tag: string, message: string, data?: Record<string, unknown>): void => {
    if (isDev) {
      console.log(`[${tag}] ${message}`, data ?? '');
    }
  },

  warn: (tag: string, message: string, data?: Record<string, unknown>): void => {
    if (isDev) {
      console.warn(`[${tag}] ${message}`, data ?? '');
    }
  },

  error: (tag: string, message: string, error?: Error | unknown): void => {
    console.error(`[${tag}] ${message}`, error ?? '');
  },

  debug: (tag: string, message: string, data?: Record<string, unknown>): void => {
    if (isDev) {
      console.debug(`[${tag}] ${message}`, data ?? '');
    }
  },
};
