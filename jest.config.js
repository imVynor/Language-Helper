/**
 * Jest configuration for React Native 0.86 + TypeScript.
 */
module.exports = {
  preset: '@react-native/jest-preset',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.(ts|tsx)$': [
      'babel-jest',
      {configFile: './babel.config.js'},
    ],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-gesture-handler|react-native-reanimated|react-native-safe-area-context|react-native-screens|react-native-sqlite-storage|react-native-vector-icons|react-native-worklets|zustand)/)',
  ],
  moduleNameMapper: {
    // Handle @/ alias from tsconfig
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: [
    '/node_modules/',
  ],
  setupFiles: [
    // React Native mock for test environment
    '<rootDir>/jest.setup.js',
  ],
};
