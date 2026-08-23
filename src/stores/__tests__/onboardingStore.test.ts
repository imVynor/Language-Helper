import {useOnboardingStore} from '../onboardingStore';
import {UserProfileRepository} from '../../database/repositories/UserProfileRepository';

// Mock UserProfileRepository
jest.mock('../../database/repositories/UserProfileRepository', () => {
  const mockGetLatest = jest.fn().mockResolvedValue(null);
  const mockUpdate = jest.fn().mockResolvedValue(undefined);
  return {
    UserProfileRepository: jest.fn().mockImplementation(() => ({
      getLatest: mockGetLatest,
      update: mockUpdate,
    })),
  };
});

describe('useOnboardingStore - targetLanguage switching and persistence', () => {
  let mockRepoInstance: any;

  beforeEach(() => {
    jest.clearAllMocks();
    useOnboardingStore.getState().reset();
    mockRepoInstance = new UserProfileRepository();
  });

  it('updates targetLanguage in Zustand store synchronously', () => {
    useOnboardingStore.getState().setTargetLanguage('hi');
    expect(useOnboardingStore.getState().targetLanguage).toBe('hi');

    useOnboardingStore.getState().setTargetLanguage('en');
    expect(useOnboardingStore.getState().targetLanguage).toBe('en');
  });

  it('calls repo.update to persist targetLanguage if user profile exists', async () => {
    const mockProfile = {
      id: 'test-user-id',
      name: 'Test User',
      nativeLanguage: 'en',
      targetLanguage: 'en',
      proficiency: 'beginner',
      createdAt: Date.now(),
    };

    mockRepoInstance.getLatest.mockResolvedValue(mockProfile);

    // Call state update
    useOnboardingStore.getState().setTargetLanguage('hi');

    // Wait for the background promise chain to execute
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mockRepoInstance.getLatest).toHaveBeenCalled();
    expect(mockRepoInstance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        targetLanguage: 'hi',
      })
    );
  });

  it('does not call repo.update if no user profile exists yet', async () => {
    mockRepoInstance.getLatest.mockResolvedValue(null);

    useOnboardingStore.getState().setTargetLanguage('hi');

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mockRepoInstance.getLatest).toHaveBeenCalled();
    expect(mockRepoInstance.update).not.toHaveBeenCalled();
  });
});
