import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type {
  GoogleAuthSession,
  OAuthConfig,
  StorageMode,
} from '@/types/vault';

const KEYS = {
  AUTH_SESSION: 'fhv_google_auth_session',
  OAUTH_CONFIG: 'fhv_oauth_config',
  STORAGE_MODE: 'fhv_storage_mode',
  ROOT_FOLDER_ID: 'fhv_drive_root_folder_id',
  BIOMETRIC_LOCK: 'fhv_biometric_lock',
} as const;

export const DEFAULT_OAUTH_CONFIG: OAuthConfig = {
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  rootFolderName: 'Family Health Records',
};

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveAuthSession(session: GoogleAuthSession): Promise<void> {
  await setSecureItem(KEYS.AUTH_SESSION, JSON.stringify(session));
}

export async function loadAuthSession(): Promise<GoogleAuthSession | null> {
  const raw = await getSecureItem(KEYS.AUTH_SESSION);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GoogleAuthSession;
  } catch {
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  await deleteSecureItem(KEYS.AUTH_SESSION);
}

export async function saveOAuthConfig(config: OAuthConfig): Promise<void> {
  await AsyncStorage.setItem(KEYS.OAUTH_CONFIG, JSON.stringify(config));
}

export async function loadOAuthConfig(): Promise<OAuthConfig> {
  const raw = await AsyncStorage.getItem(KEYS.OAUTH_CONFIG);
  if (!raw) return DEFAULT_OAUTH_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<OAuthConfig>;
    return {
      androidClientId:
        parsed.androidClientId ?? DEFAULT_OAUTH_CONFIG.androidClientId,
      webClientId: parsed.webClientId ?? DEFAULT_OAUTH_CONFIG.webClientId,
      iosClientId: parsed.iosClientId ?? DEFAULT_OAUTH_CONFIG.iosClientId,
      rootFolderName:
        parsed.rootFolderName?.trim() || DEFAULT_OAUTH_CONFIG.rootFolderName,
    };
  } catch {
    return DEFAULT_OAUTH_CONFIG;
  }
}

export async function saveStorageMode(mode: StorageMode): Promise<void> {
  await AsyncStorage.setItem(KEYS.STORAGE_MODE, mode);
}

export async function loadStorageMode(): Promise<StorageMode> {
  const raw = await AsyncStorage.getItem(KEYS.STORAGE_MODE);
  return raw === 'google_drive' ? 'google_drive' : 'local_demo';
}

export async function saveRootFolderId(folderId: string | null): Promise<void> {
  if (!folderId) {
    await AsyncStorage.removeItem(KEYS.ROOT_FOLDER_ID);
    return;
  }
  await AsyncStorage.setItem(KEYS.ROOT_FOLDER_ID, folderId);
}

export async function loadRootFolderId(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.ROOT_FOLDER_ID);
}

export async function saveBiometricLockEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(KEYS.BIOMETRIC_LOCK, enabled ? '1' : '0');
}

export async function loadBiometricLockEnabled(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(KEYS.BIOMETRIC_LOCK);
  return raw === '1';
}
