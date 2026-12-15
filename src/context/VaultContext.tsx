import { Directory, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import {
  refreshGoogleSession,
  signInWithGoogleOAuth,
} from '@/services/googleAuth';
import {
  createFamilyMemberFolder,
  deleteDriveItem,
  downloadRecordToCache,
  DriveAuthError,
  ensureRootFolder,
  ensureVisitSubfolder,
  getDriveAuthHeaders,
  listFamilyMembers,
  listMemberRecords,
  updateFamilyMemberFolder,
  uploadHealthRecord,
} from '@/services/googleDrive';
import {
  addLocalHealthRecord,
  createLocalFamilyMember,
  deleteLocalFamilyMember,
  deleteLocalHealthRecord,
  listLocalFamilyMembers,
  listLocalMemberRecords,
  updateLocalFamilyMember,
} from '@/services/localVault';
import {
  clearAuthSession,
  DEFAULT_OAUTH_CONFIG,
  loadAuthSession,
  loadBiometricLockEnabled,
  loadOAuthConfig,
  loadRootFolderId,
  loadStorageMode,
  saveAuthSession,
  saveBiometricLockEnabled,
  saveOAuthConfig,
  saveRootFolderId,
  saveStorageMode,
} from '@/services/storage';
import type {
  FamilyMember,
  FamilyMemberInput,
  GoogleAuthSession,
  HealthRecord,
  HealthRecordUploadInput,
  OAuthConfig,
  StorageMode,
} from '@/types/vault';

export interface UploadStatus {
  currentIndex: number;
  totalFiles: number;
  fileProgress: number;
  overallProgress: number;
}

interface VaultContextValue {
  ready: boolean;
  mode: StorageMode;
  authSession: GoogleAuthSession | null;
  oauthConfig: OAuthConfig;
  rootFolderId: string | null;
  members: FamilyMember[];
  recordsByMember: Record<string, HealthRecord[]>;
  loadingMembers: boolean;
  loadingMemberRecords: Record<string, boolean>;
  uploadStatus: UploadStatus | null;
  errorMessage: string | null;
  biometricEnabled: boolean;
  isLocked: boolean;
  clearError: () => void;
  unlockVault: () => Promise<boolean>;
  toggleBiometricLock: (enabled: boolean) => Promise<void>;
  updateOAuthConfig: (config: OAuthConfig) => Promise<void>;
  connectGoogleDrive: () => Promise<void>;
  disconnectGoogleDrive: () => Promise<void>;
  switchStorageMode: (mode: StorageMode) => Promise<void>;
  refreshMembers: () => Promise<void>;
  loadMemberRecords: (member: FamilyMember) => Promise<HealthRecord[]>;
  addMember: (
    input: FamilyMemberInput,
    localPhotoUri?: string
  ) => Promise<FamilyMember>;
  editMember: (
    member: FamilyMember,
    updates: FamilyMemberInput,
    newLocalPhotoUri?: string
  ) => Promise<FamilyMember>;
  removeMember: (member: FamilyMember) => Promise<void>;
  uploadRecordsBatch: (
    member: FamilyMember,
    inputs: HealthRecordUploadInput[]
  ) => Promise<HealthRecord[]>;
  removeRecord: (record: HealthRecord) => Promise<void>;
  resolveLocalFileUri: (record: HealthRecord) => Promise<string>;
  getMediaHeaders: () => Record<string, string> | undefined;
  clearDownloadedCache: () => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<StorageMode>('local_demo');
  const [authSession, setAuthSession] = useState<GoogleAuthSession | null>(
    null
  );
  const [oauthConfig, setOAuthConfig] =
    useState<OAuthConfig>(DEFAULT_OAUTH_CONFIG);
  const [rootFolderId, setRootFolderId] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [recordsByMember, setRecordsByMember] = useState<
    Record<string, HealthRecord[]>
  >({});
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingMemberRecords, setLoadingMemberRecords] = useState<
    Record<string, boolean>
  >({});
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  const authSessionRef = useRef<GoogleAuthSession | null>(null);
  const oauthConfigRef = useRef<OAuthConfig>(DEFAULT_OAUTH_CONFIG);
  const rootFolderIdRef = useRef<string | null>(null);

  authSessionRef.current = authSession;
  oauthConfigRef.current = oauthConfig;
  rootFolderIdRef.current = rootFolderId;

  const clearError = useCallback(() => setErrorMessage(null), []);

  const getValidAccessToken = useCallback(async (): Promise<string> => {
    const current = authSessionRef.current;
    if (!current) {
      throw new Error('Not signed in to Google Drive.');
    }

    if (Date.now() < current.expiresAt) {
      return current.accessToken;
    }

    const refreshed = await refreshGoogleSession(
      current,
      oauthConfigRef.current
    );
    setAuthSession(refreshed);
    authSessionRef.current = refreshed;
    await saveAuthSession(refreshed);
    return refreshed.accessToken;
  }, []);

  const runWithDriveAuth = useCallback(
    async <T,>(task: (accessToken: string) => Promise<T>): Promise<T> => {
      const token = await getValidAccessToken();
      try {
        return await task(token);
      } catch (err) {
        if (err instanceof DriveAuthError && authSessionRef.current?.refreshToken) {
          const refreshed = await refreshGoogleSession(
            authSessionRef.current,
            oauthConfigRef.current
          );
          setAuthSession(refreshed);
          authSessionRef.current = refreshed;
          await saveAuthSession(refreshed);
          return task(refreshed.accessToken);
        }
        throw err;
      }
    },
    [getValidAccessToken]
  );

  const ensureDriveRoot = useCallback(
    async (accessToken: string): Promise<string> => {
      if (rootFolderIdRef.current) {
        return rootFolderIdRef.current;
      }
      const id = await ensureRootFolder(
        accessToken,
        oauthConfigRef.current.rootFolderName
      );
      setRootFolderId(id);
      rootFolderIdRef.current = id;
      await saveRootFolderId(id);
      return id;
    },
    []
  );

  const refreshMembersInternal = useCallback(
    async (targetMode: StorageMode) => {
      setLoadingMembers(true);
      setErrorMessage(null);
      try {
        if (targetMode === 'google_drive') {
          const list = await runWithDriveAuth(async (token) => {
            const folderId = await ensureDriveRoot(token);
            return listFamilyMembers(token, folderId);
          });
          setMembers(list);
        } else {
          const list = await listLocalFamilyMembers();
          setMembers(list);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to load family members.';
        setErrorMessage(msg);
      } finally {
        setLoadingMembers(false);
      }
    },
    [ensureDriveRoot, runWithDriveAuth]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [
          savedConfig,
          savedSession,
          savedMode,
          savedRootId,
          savedBiometric,
        ] = await Promise.all([
          loadOAuthConfig(),
          loadAuthSession(),
          loadStorageMode(),
          loadRootFolderId(),
          loadBiometricLockEnabled(),
        ]);

        if (!active) return;

        setOAuthConfig(savedConfig);
        oauthConfigRef.current = savedConfig;

        setAuthSession(savedSession);
        authSessionRef.current = savedSession;

        setRootFolderId(savedRootId);
        rootFolderIdRef.current = savedRootId;

        const effectiveMode: StorageMode =
          savedMode === 'google_drive' && savedSession
            ? 'google_drive'
            : 'local_demo';
        setMode(effectiveMode);

        setBiometricEnabled(savedBiometric);
        if (savedBiometric && Platform.OS !== 'web') {
          setIsLocked(true);
        }

        await refreshMembersInternal(effectiveMode);
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshMembersInternal]);

  const unlockVault = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      setIsLocked(false);
      return true;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Family Health Vault',
      fallbackLabel: 'Use Device Passcode',
      cancelLabel: 'Cancel',
    });
    if (result.success) {
      setIsLocked(false);
      return true;
    }
    return false;
  }, []);

  const toggleBiometricLock = useCallback(async (enabled: boolean) => {
    if (enabled && Platform.OS !== 'web') {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        throw new Error(
          'No fingerprint, face unlock, or screen lock is enrolled on this device.'
        );
      }
      const verify = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Confirm identity to enable Vault Lock',
      });
      if (!verify.success) {
        throw new Error('Authentication was not completed.');
      }
    }
    setBiometricEnabled(enabled);
    await saveBiometricLockEnabled(enabled);
  }, []);

  const updateOAuthConfig = useCallback(async (config: OAuthConfig) => {
    const normalized: OAuthConfig = {
      androidClientId: config.androidClientId.trim(),
      webClientId: config.webClientId.trim(),
      iosClientId: config.iosClientId.trim(),
      rootFolderName: config.rootFolderName.trim() || 'Family Health Records',
    };
    setOAuthConfig(normalized);
    oauthConfigRef.current = normalized;
    await saveOAuthConfig(normalized);
  }, []);

  const connectGoogleDrive = useCallback(async () => {
    setErrorMessage(null);
    const session = await signInWithGoogleOAuth(oauthConfigRef.current);
    setAuthSession(session);
    authSessionRef.current = session;
    await saveAuthSession(session);

    setRootFolderId(null);
    rootFolderIdRef.current = null;
    await saveRootFolderId(null);

    setMode('google_drive');
    await saveStorageMode('google_drive');
    setRecordsByMember({});
    await refreshMembersInternal('google_drive');
  }, [refreshMembersInternal]);

  const disconnectGoogleDrive = useCallback(async () => {
    setAuthSession(null);
    authSessionRef.current = null;
    setRootFolderId(null);
    rootFolderIdRef.current = null;
    await Promise.all([clearAuthSession(), saveRootFolderId(null)]);
    setMode('local_demo');
    await saveStorageMode('local_demo');
    setRecordsByMember({});
    await refreshMembersInternal('local_demo');
  }, [refreshMembersInternal]);

  const switchStorageMode = useCallback(
    async (nextMode: StorageMode) => {
      if (nextMode === 'google_drive' && !authSessionRef.current) {
        throw new Error('Please connect your Google account first.');
      }
      setMode(nextMode);
      await saveStorageMode(nextMode);
      setRecordsByMember({});
      await refreshMembersInternal(nextMode);
    },
    [refreshMembersInternal]
  );

  const refreshMembers = useCallback(async () => {
    await refreshMembersInternal(mode);
  }, [mode, refreshMembersInternal]);

  const loadMemberRecords = useCallback(
    async (member: FamilyMember): Promise<HealthRecord[]> => {
      setLoadingMemberRecords((prev) => ({ ...prev, [member.id]: true }));
      try {
        const list =
          mode === 'google_drive'
            ? await runWithDriveAuth((token) =>
                listMemberRecords(token, member.id, member.folderId)
              )
            : await listLocalMemberRecords(member.id);

        setRecordsByMember((prev) => ({ ...prev, [member.id]: list }));
        setMembers((prev) =>
          prev.map((m) =>
            m.id === member.id ? { ...m, recordCount: list.length } : m
          )
        );
        return list;
      } finally {
        setLoadingMemberRecords((prev) => ({ ...prev, [member.id]: false }));
      }
    },
    [mode, runWithDriveAuth]
  );

  const addMember = useCallback(
    async (
      input: FamilyMemberInput,
      localPhotoUri?: string
    ): Promise<FamilyMember> => {
      const created =
        mode === 'google_drive'
          ? await runWithDriveAuth(async (token) => {
              const rootId = await ensureDriveRoot(token);
              return createFamilyMemberFolder(
                token,
                rootId,
                input,
                localPhotoUri
              );
            })
          : await createLocalFamilyMember(input, localPhotoUri);

      setMembers((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setRecordsByMember((prev) => ({ ...prev, [created.id]: [] }));
      return created;
    },
    [ensureDriveRoot, mode, runWithDriveAuth]
  );

  const editMember = useCallback(
    async (
      member: FamilyMember,
      updates: FamilyMemberInput,
      newLocalPhotoUri?: string
    ): Promise<FamilyMember> => {
      const updated =
        mode === 'google_drive'
          ? await runWithDriveAuth((token) =>
              updateFamilyMemberFolder(token, member, updates, newLocalPhotoUri)
            )
          : await updateLocalFamilyMember(member, updates, newLocalPhotoUri);

      setMembers((prev) =>
        prev
          .map((m) => (m.id === member.id ? updated : m))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      return updated;
    },
    [mode, runWithDriveAuth]
  );

  const removeMember = useCallback(
    async (member: FamilyMember): Promise<void> => {
      if (mode === 'google_drive') {
        await runWithDriveAuth((token) =>
          deleteDriveItem(token, member.folderId)
        );
      } else {
        await deleteLocalFamilyMember(member.id);
      }

      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setRecordsByMember((prev) => {
        const next = { ...prev };
        delete next[member.id];
        return next;
      });
    },
    [mode, runWithDriveAuth]
  );

  const uploadRecordsBatch = useCallback(
    async (
      member: FamilyMember,
      inputs: HealthRecordUploadInput[]
    ): Promise<HealthRecord[]> => {
      if (inputs.length === 0) return [];
      const totalFiles = inputs.length;
      setUploadStatus({
        currentIndex: 1,
        totalFiles,
        fileProgress: 0.05,
        overallProgress: 0.02,
      });

      const createdList: HealthRecord[] = [];
      try {
        if (mode === 'google_drive') {
          let resolvedVisitFolderId = inputs[0].visitFolderId;
          const sharedVisitTitle = inputs[0].visitTitle?.trim();
          const sharedDate = inputs[0].recordDate;

          if (!resolvedVisitFolderId && sharedVisitTitle) {
            resolvedVisitFolderId = await runWithDriveAuth((token) =>
              ensureVisitSubfolder(
                token,
                member.folderId,
                sharedDate,
                sharedVisitTitle
              )
            );
          }

          for (let i = 0; i < totalFiles; i += 1) {
            const item = inputs[i];
            const created = await runWithDriveAuth((token) =>
              uploadHealthRecord(
                token,
                member.id,
                member.folderId,
                {
                  ...item,
                  visitFolderId: item.visitFolderId ?? resolvedVisitFolderId,
                },
                (p) => {
                  setUploadStatus({
                    currentIndex: i + 1,
                    totalFiles,
                    fileProgress: p,
                    overallProgress: (i + p) / totalFiles,
                  });
                }
              )
            );
            createdList.push(created);
          }
        } else {
          for (let i = 0; i < totalFiles; i += 1) {
            setUploadStatus({
              currentIndex: i + 1,
              totalFiles,
              fileProgress: 0.5,
              overallProgress: (i + 0.5) / totalFiles,
            });
            const created = await addLocalHealthRecord(member, inputs[i]);
            createdList.push(created);
          }
        }

        setRecordsByMember((prev) => ({
          ...prev,
          [member.id]: [...createdList.reverse(), ...(prev[member.id] ?? [])],
        }));
        setMembers((prev) =>
          prev.map((m) =>
            m.id === member.id
              ? { ...m, recordCount: m.recordCount + createdList.length }
              : m
          )
        );
        return createdList;
      } finally {
        setUploadStatus(null);
      }
    },
    [mode, runWithDriveAuth]
  );

  const removeRecord = useCallback(
    async (record: HealthRecord): Promise<void> => {
      if (mode === 'google_drive') {
        await runWithDriveAuth((token) => deleteDriveItem(token, record.id));
      } else {
        await deleteLocalHealthRecord(record.id);
      }

      setRecordsByMember((prev) => ({
        ...prev,
        [record.memberId]: (prev[record.memberId] ?? []).filter(
          (r) => r.id !== record.id
        ),
      }));
      setMembers((prev) =>
        prev.map((m) =>
          m.id === record.memberId
            ? { ...m, recordCount: Math.max(0, m.recordCount - 1) }
            : m
        )
      );
    },
    [mode, runWithDriveAuth]
  );

  const resolveLocalFileUri = useCallback(
    async (record: HealthRecord): Promise<string> => {
      if (record.localUri) {
        return record.localUri;
      }
      if (mode === 'google_drive') {
        const uri = await runWithDriveAuth((token) =>
          downloadRecordToCache(token, record)
        );
        setRecordsByMember((prev) => ({
          ...prev,
          [record.memberId]: (prev[record.memberId] ?? []).map((r) =>
            r.id === record.id ? { ...r, localUri: uri } : r
          ),
        }));
        return uri;
      }
      throw new Error('This record file is not available locally.');
    },
    [mode, runWithDriveAuth]
  );

  const getMediaHeaders = useCallback(() => {
    if (mode !== 'google_drive' || !authSessionRef.current) return undefined;
    return getDriveAuthHeaders(authSessionRef.current.accessToken);
  }, [mode]);

  const clearDownloadedCache = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const cacheDir = new Directory(Paths.cache, 'records');
    if (cacheDir.exists) {
      cacheDir.delete();
    }
  }, []);

  const value = useMemo<VaultContextValue>(
    () => ({
      ready,
      mode,
      authSession,
      oauthConfig,
      rootFolderId,
      members,
      recordsByMember,
      loadingMembers,
      loadingMemberRecords,
      uploadStatus,
      errorMessage,
      biometricEnabled,
      isLocked,
      clearError,
      unlockVault,
      toggleBiometricLock,
      updateOAuthConfig,
      connectGoogleDrive,
      disconnectGoogleDrive,
      switchStorageMode,
      refreshMembers,
      loadMemberRecords,
      addMember,
      editMember,
      removeMember,
      uploadRecordsBatch,
      removeRecord,
      resolveLocalFileUri,
      getMediaHeaders,
      clearDownloadedCache,
    }),
    [
      ready,
      mode,
      authSession,
      oauthConfig,
      rootFolderId,
      members,
      recordsByMember,
      loadingMembers,
      loadingMemberRecords,
      uploadStatus,
      errorMessage,
      biometricEnabled,
      isLocked,
      clearError,
      unlockVault,
      toggleBiometricLock,
      updateOAuthConfig,
      connectGoogleDrive,
      disconnectGoogleDrive,
      switchStorageMode,
      refreshMembers,
      loadMemberRecords,
      addMember,
      editMember,
      removeMember,
      uploadRecordsBatch,
      removeRecord,
      resolveLocalFileUri,
      getMediaHeaders,
      clearDownloadedCache,
    ]
  );

  return (
    <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
  );
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used inside VaultProvider.');
  }
  return ctx;
}
