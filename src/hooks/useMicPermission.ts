/**
 * useMicPermission — Android microphone permission management.
 *
 * Handles:
 *   - Checking permission status
 *   - Requesting permission
 *   - Permanently denied detection
 *   - Providing user-friendly error messages
 */

import {useCallback, useState} from 'react';
import {Platform, PermissionsAndroid} from 'react-native';

export type PermissionStatus = 'granted' | 'denied' | 'permanently_denied' | 'unavailable';

export interface PermissionResult {
  status: PermissionStatus;
  error?: string;
}

export function useMicPermission() {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('unavailable');

  const checkPermission = useCallback(async (): Promise<PermissionStatus> => {
    if (Platform.OS !== 'android') {
      setPermissionStatus('unavailable');
      return 'unavailable';
    }

    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      const status = granted ? 'granted' : 'denied';
      setPermissionStatus(status);
      return status;
    } catch (error) {
      console.warn('Failed to check microphone permission:', error);
      setPermissionStatus('unavailable');
      return 'unavailable';
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<PermissionResult> => {
    if (Platform.OS !== 'android') {
      return {status: 'unavailable', error: 'Microphone is only available on Android devices.'};
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission',
          message:
            'Language Helper needs access to your microphone so you can practise speaking.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
          buttonNeutral: 'Ask Later',
        },
      );

      switch (result) {
        case PermissionsAndroid.RESULTS.GRANTED:
          setPermissionStatus('granted');
          return {status: 'granted'};
        case PermissionsAndroid.RESULTS.DENIED:
          setPermissionStatus('denied');
          return {
            status: 'denied',
            error: 'Microphone permission was denied. Please allow it in Settings to practise speaking.',
          };
        case PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN:
          setPermissionStatus('permanently_denied');
          return {
            status: 'permanently_denied',
            error: 'Microphone permission was permanently denied. Please enable it in your device Settings > Apps > Language Helper > Permissions.',
          };
        default:
          setPermissionStatus('denied');
          return {status: 'denied', error: 'Microphone permission was not granted.'};
      }
    } catch (error) {
      console.error('Failed to request microphone permission:', error);
      setPermissionStatus('unavailable');
      return {status: 'unavailable', error: 'Could not request microphone permission.'};
    }
  }, []);

  return {
    permissionStatus,
    checkPermission,
    requestPermission,
  };
}
