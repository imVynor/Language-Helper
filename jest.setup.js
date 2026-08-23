/**
 * Jest setup for React Native environment.
 * Mocks native modules that aren't available in the test runner.
 */

// Mock react-native-sqlite-storage
jest.mock('react-native-sqlite-storage', () => {
  const mockDb = {
    executeSql: jest.fn().mockResolvedValue([{rows: {length: 0, item: () => null}}]),
    transaction: jest.fn().mockImplementation(async (fn) => {
      const tx = {
        executeSql: jest.fn().mockResolvedValue([{rows: {length: 0, item: () => null}}]),
      };
      await fn(tx);
    }),
    close: jest.fn().mockResolvedValue(undefined),
  };

  return {
    enablePromise: jest.fn(),
    openDatabase: jest.fn().mockResolvedValue(mockDb),
    SQLiteDatabase: mockDb,
  };
});

// Mock NativeModules used by other modules
jest.mock('react-native', () => {
  const rn = {
    Platform: {OS: 'android', select: jest.fn()},
    NativeModules: {},
    Dimensions: {
      get: jest.fn(() => ({width: 390, height: 844, scale: 3, fontScale: 1})),
    },
    NativeEventEmitter: (() => {
      const mockFn = jest.fn();
      mockFn.prototype.addListener = jest.fn().mockReturnValue({remove: jest.fn()});
      return mockFn;
    })(),
    DeviceEventEmitter: {addListener: jest.fn()},
    AppRegistry: {registerComponent: jest.fn()},
    StyleSheet: {create: jest.fn((s) => s)},
    LogBox: {ignoreLogs: jest.fn()},
  };
  return rn;
});

// Mock console for clean test output (optional)
// console.log = jest.fn();

// Mock react-native-config
jest.mock('react-native-config', () => ({
  GEMINI_API_KEY: 'test-api-key',
}));

// Mock react-native-vector-icons
jest.mock('react-native-vector-icons/Feather', () => 'FeatherIcon');
jest.mock('react-native-vector-icons', () => ({
  createIconSet: jest.fn(() => 'MockIcon'),
}));

// Mock ThemeContext
jest.mock('./src/context/ThemeContext', () => {
  const {LIGHT_THEME} = require('./src/constants');
  return {
    useTheme: () => ({
      theme: LIGHT_THEME,
      themeMode: 'light',
      isDark: false,
      setThemeMode: jest.fn(),
    }),
    ThemeProvider: ({children}) => children,
  };
});



