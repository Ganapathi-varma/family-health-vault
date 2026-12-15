import { Directory, File, Paths, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

import type {
  DriveFileItem,
  FamilyMember,
  FamilyMemberInput,
  HealthRecord,
  HealthRecordUploadInput,
  RecordCategory,
} from '@/types/vault';
import {
  buildVisitFolderName,
  inferCategoryFromName,
  inferFileKind,
  isSystemVaultFile,
  parseMemberMetadata,
  parseVisitFolderName,
  pickAccentColor,
  sanitizeFolderName,
  serializeMemberMetadata,
  SYSTEM_MEMBER_JSON_NAME,
  SYSTEM_PHOTO_PREFIX,
} from '@/utils/format';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS =
  'id,name,mimeType,size,modifiedTime,createdTime,thumbnailLink,webViewLink,description,appProperties';

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive authorization expired.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function getDriveAuthHeaders(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

export function getDriveMediaUrl(fileId: string): string {
  return `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...getDriveAuthHeaders(accessToken),
      ...(init.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new DriveAuthError();
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `Google Drive request failed (${response.status}): ${errorText || response.statusText}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function listFolderChildren(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const files: DriveFileItem[] = [];
  let pageToken: string | undefined;

  do {
    const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
    const params = new URLSearchParams({
      q,
      pageSize: '100',
      orderBy: 'folder,modifiedTime desc',
      fields: `nextPageToken,files(${FILE_FIELDS})`,
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await driveFetch<{
      nextPageToken?: string;
      files?: DriveFileItem[];
    }>(`${DRIVE_API}/files?${params.toString()}`, accessToken);

    if (data.files) {
      files.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
}

async function fetchDriveTextFile(
  accessToken: string,
  fileId: string
): Promise<string | null> {
  const response = await fetch(getDriveMediaUrl(fileId), {
    headers: getDriveAuthHeaders(accessToken),
  });
  if (response.status === 401) {
    throw new DriveAuthError();
  }
  if (!response.ok) return null;
  return response.text();
}

async function upsertJsonFile(
  accessToken: string,
  params: {
    folderId: string;
    fileName: string;
    existingFileId?: string;
    jsonContent: string;
    appProperties?: Record<string, string>;
  }
): Promise<DriveFileItem> {
  const boundary = `fhv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = params.existingFileId
    ? {
        name: params.fileName,
        appProperties: params.appProperties,
      }
    : {
        name: params.fileName,
        parents: [params.folderId],
        mimeType: 'application/json',
        appProperties: params.appProperties,
      };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${params.jsonContent}\r\n` +
    `--${boundary}--`;

  const url = params.existingFileId
    ? `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(params.existingFileId)}?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}`
    : `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}`;

  return driveFetch<DriveFileItem>(url, accessToken, {
    method: params.existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
}

async function uploadLocalFileResumable(
  accessToken: string,
  params: {
    folderId: string;
    fileName: string;
    mimeType: string;
    localUri: string;
    description?: string;
    appProperties?: Record<string, string>;
    onProgress?: (progress: number) => void;
  }
): Promise<DriveFileItem> {
  const initRes = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=${encodeURIComponent(FILE_FIELDS)}`,
    {
      method: 'POST',
      headers: {
        ...getDriveAuthHeaders(accessToken),
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': params.mimeType,
      },
      body: JSON.stringify({
        name: params.fileName,
        parents: [params.folderId],
        mimeType: params.mimeType,
        description: params.description,
        appProperties: params.appProperties,
      }),
    }
  );

  if (initRes.status === 401) {
    throw new DriveAuthError();
  }
  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`Could not start Drive upload (${initRes.status}): ${errText}`);
  }

  const uploadUrl =
    initRes.headers.get('location') ?? initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return a resumable upload location.');
  }

  if (Platform.OS === 'web') {
    const blobRes = await fetch(params.localUri);
    const blob = await blobRes.blob();
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': params.mimeType },
      body: blob,
    });
    if (!putRes.ok) {
      throw new Error(`Drive upload failed (${putRes.status}).`);
    }
    params.onProgress?.(1);
    return (await putRes.json()) as DriveFileItem;
  }

  const sourceFile = new File(params.localUri);
  const task = sourceFile.createUploadTask(uploadUrl, {
    httpMethod: 'PUT',
    uploadType: UploadType.BINARY_CONTENT,
    mimeType: params.mimeType,
    headers: {
      'Content-Type': params.mimeType,
    },
    onProgress: ({ bytesSent, totalBytes }) => {
      if (totalBytes > 0) {
        params.onProgress?.(Math.min(1, bytesSent / totalBytes));
      }
    },
  });

  const result = await task.uploadAsync();
  if (result.status === 401) {
    throw new DriveAuthError();
  }
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Google Drive upload failed (${result.status}): ${result.body}`);
  }

  params.onProgress?.(1);
  return JSON.parse(result.body) as DriveFileItem;
}

function mapDriveFileToRecord(
  file: DriveFileItem,
  memberId: string,
  memberFolderId: string,
  visitFolder?: { id: string; title: string; date?: string }
): HealthRecord {
  const props = file.appProperties ?? {};
  const category =
    (props.fhvCategory as RecordCategory | undefined) ??
    inferCategoryFromName(file.name, file.mimeType);
  const fileKind = inferFileKind(file.mimeType, file.name);
  const modified = file.modifiedTime ?? file.createdTime ?? new Date().toISOString();

  return {
    id: file.id,
    memberId,
    folderId: visitFolder?.id ?? memberFolderId,
    title: props.fhvTitle || file.name,
    fileName: file.name,
    mimeType: file.mimeType,
    fileKind,
    category,
    recordDate: props.fhvDate || visitFolder?.date || modified.slice(0, 10),
    visitTitle: props.fhvVisitTitle || visitFolder?.title,
    visitFolderId: visitFolder?.id,
    notes: props.fhvNotes || file.description || undefined,
    sizeBytes: Number(file.size ?? 0),
    modifiedTime: modified,
    thumbnailUrl:
      fileKind === 'image' ? getDriveMediaUrl(file.id) : file.thumbnailLink,
    webViewLink: file.webViewLink,
    driveFileId: file.id,
  };
}

export async function ensureRootFolder(
  accessToken: string,
  folderName = 'Family Health Records'
): Promise<string> {
  const safeName = sanitizeFolderName(folderName);
  const qByTag = `mimeType = '${FOLDER_MIME}' and trashed = false and appProperties has { key='fhvRole' and value='root' }`;
  const tagged = await driveFetch<{ files?: DriveFileItem[] }>(
    `${DRIVE_API}/files?q=${encodeURIComponent(qByTag)}&pageSize=1&fields=files(id,name)`,
    accessToken
  );

  if (tagged.files && tagged.files.length > 0) {
    return tagged.files[0].id;
  }

  const qByName = `mimeType = '${FOLDER_MIME}' and trashed = false and 'root' in parents and name = '${escapeDriveQueryValue(safeName)}'`;
  const named = await driveFetch<{ files?: DriveFileItem[] }>(
    `${DRIVE_API}/files?q=${encodeURIComponent(qByName)}&pageSize=1&fields=files(id,name)`,
    accessToken
  );

  if (named.files && named.files.length > 0) {
    return named.files[0].id;
  }

  const created = await driveFetch<DriveFileItem>(
    `${DRIVE_API}/files?fields=id,name`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: safeName,
        mimeType: FOLDER_MIME,
        appProperties: {
          fhvApp: 'family-health-vault',
          fhvRole: 'root',
        },
      }),
    }
  );

  return created.id;
}

export async function ensureVisitSubfolder(
  accessToken: string,
  memberFolderId: string,
  recordDate: string,
  visitTitle: string
): Promise<string> {
  const folderName = buildVisitFolderName(recordDate, visitTitle);
  const q = `mimeType = '${FOLDER_MIME}' and trashed = false and '${escapeDriveQueryValue(memberFolderId)}' in parents and name = '${escapeDriveQueryValue(folderName)}'`;

  const existing = await driveFetch<{ files?: DriveFileItem[] }>(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&pageSize=1&fields=files(id,name)`,
    accessToken
  );

  if (existing.files && existing.files.length > 0) {
    return existing.files[0].id;
  }

  const created = await driveFetch<DriveFileItem>(
    `${DRIVE_API}/files?fields=id,name`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: FOLDER_MIME,
        parents: [memberFolderId],
        appProperties: {
          vhRole: 'visit_folder',
          fhvVisitTitle: visitTitle.trim().slice(0, 110),
          fhvDate: recordDate,
        },
      }),
    }
  );

  return created.id;
}

export async function listFamilyMembers(
  accessToken: string,
  rootFolderId: string
): Promise<FamilyMember[]> {
  const rootChildren = await listFolderChildren(accessToken, rootFolderId);
  const folders = rootChildren.filter((item) => item.mimeType === FOLDER_MIME);

  const members = await Promise.all(
    folders.map(async (folder): Promise<FamilyMember> => {
      const children = await listFolderChildren(accessToken, folder.id);
      const metaFile = children.find(
        (item) =>
          item.appProperties?.vhRole === 'member_meta' ||
          item.name.toLowerCase() === SYSTEM_MEMBER_JSON_NAME
      );

      let rawJson: string | null = null;
      if (metaFile) {
        rawJson = await fetchDriveTextFile(accessToken, metaFile.id).catch(
          () => null
        );
      }

      const parsed = parseMemberMetadata(rawJson, folder);
      const photoFile =
        (parsed.photoFileId
          ? children.find((item) => item.id === parsed.photoFileId)
          : undefined) ??
        children.find(
          (item) =>
            item.appProperties?.vhRole === 'member_photo' ||
            item.name.toLowerCase().startsWith(SYSTEM_PHOTO_PREFIX)
        );

      const directRecordCount = children.filter(
        (item) =>
          item.mimeType !== FOLDER_MIME &&
          !isSystemVaultFile(item.name, item.appProperties)
      ).length;

      const visitSubfolders = children.filter(
        (item) => item.mimeType === FOLDER_MIME
      );
      const visitCounts = await Promise.all(
        visitSubfolders.map(async (sub) => {
          const subItems = await listFolderChildren(accessToken, sub.id);
          return subItems.filter(
            (item) =>
              item.mimeType !== FOLDER_MIME &&
              !isSystemVaultFile(item.name, item.appProperties)
          ).length;
        })
      );

      const recordCount =
        directRecordCount + visitCounts.reduce((acc, n) => acc + n, 0);

      return {
        ...parsed,
        photoFileId: photoFile?.id ?? parsed.photoFileId,
        photoUri: photoFile ? getDriveMediaUrl(photoFile.id) : undefined,
        recordCount,
      };
    })
  );

  return members.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createFamilyMemberFolder(
  accessToken: string,
  rootFolderId: string,
  input: FamilyMemberInput,
  localPhotoUri?: string
): Promise<FamilyMember> {
  const folderName = sanitizeFolderName(input.name);
  const folder = await driveFetch<DriveFileItem>(
    `${DRIVE_API}/files?fields=${encodeURIComponent(FILE_FIELDS)}`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: FOLDER_MIME,
        parents: [rootFolderId],
        appProperties: {
          fhvApp: 'family-health-vault',
          vhRole: 'member_folder',
        },
      }),
    }
  );

  let photoFileId: string | undefined;
  if (localPhotoUri) {
    const uploadedPhoto = await uploadLocalFileResumable(accessToken, {
      folderId: folder.id,
      fileName: `${SYSTEM_PHOTO_PREFIX}.jpg`,
      mimeType: 'image/jpeg',
      localUri: localPhotoUri,
      appProperties: {
        vhRole: 'member_photo',
      },
    });
    photoFileId = uploadedPhoto.id;
  }

  const now = new Date().toISOString();
  const baseMember: Omit<FamilyMember, 'recordCount' | 'photoUri'> = {
    id: folder.id,
    folderId: folder.id,
    name: input.name.trim(),
    relation: input.relation.trim() || 'Family',
    bloodGroup: input.bloodGroup?.trim() || undefined,
    dateOfBirth: input.dateOfBirth?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    photoFileId,
    colorAccent: input.colorAccent || pickAccentColor(input.name),
    createdAt: now,
    updatedAt: now,
  };

  await upsertJsonFile(accessToken, {
    folderId: folder.id,
    fileName: SYSTEM_MEMBER_JSON_NAME,
    jsonContent: serializeMemberMetadata(baseMember),
    appProperties: { vhRole: 'member_meta' },
  });

  return {
    ...baseMember,
    photoUri: photoFileId ? getDriveMediaUrl(photoFileId) : undefined,
    recordCount: 0,
  };
}

export async function updateFamilyMemberFolder(
  accessToken: string,
  member: FamilyMember,
  updates: FamilyMemberInput,
  newLocalPhotoUri?: string
): Promise<FamilyMember> {
  const newFolderName = sanitizeFolderName(updates.name);
  if (newFolderName !== member.name) {
    await driveFetch<DriveFileItem>(
      `${DRIVE_API}/files/${encodeURIComponent(member.folderId)}?fields=id,name`,
      accessToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newFolderName }),
      }
    );
  }

  let photoFileId = member.photoFileId;
  if (newLocalPhotoUri) {
    if (photoFileId) {
      await deleteDriveItem(accessToken, photoFileId).catch(() => undefined);
    }
    const uploadedPhoto = await uploadLocalFileResumable(accessToken, {
      folderId: member.folderId,
      fileName: `${SYSTEM_PHOTO_PREFIX}.jpg`,
      mimeType: 'image/jpeg',
      localUri: newLocalPhotoUri,
      appProperties: { vhRole: 'member_photo' },
    });
    photoFileId = uploadedPhoto.id;
  }

  const children = await listFolderChildren(accessToken, member.folderId);
  const existingMeta = children.find(
    (item) =>
      item.appProperties?.vhRole === 'member_meta' ||
      item.name.toLowerCase() === SYSTEM_MEMBER_JSON_NAME
  );

  const now = new Date().toISOString();
  const updatedMember: Omit<FamilyMember, 'recordCount' | 'photoUri'> = {
    id: member.id,
    folderId: member.folderId,
    name: updates.name.trim(),
    relation: updates.relation.trim() || 'Family',
    bloodGroup: updates.bloodGroup?.trim() || undefined,
    dateOfBirth: updates.dateOfBirth?.trim() || undefined,
    notes: updates.notes?.trim() || undefined,
    photoFileId,
    colorAccent: updates.colorAccent || member.colorAccent,
    createdAt: member.createdAt,
    updatedAt: now,
  };

  await upsertJsonFile(accessToken, {
    folderId: member.folderId,
    fileName: SYSTEM_MEMBER_JSON_NAME,
    existingFileId: existingMeta?.id,
    jsonContent: serializeMemberMetadata(updatedMember),
    appProperties: { vhRole: 'member_meta' },
  });

  return {
    ...updatedMember,
    photoUri: photoFileId ? getDriveMediaUrl(photoFileId) : undefined,
    recordCount: member.recordCount,
  };
}

export async function listMemberRecords(
  accessToken: string,
  memberId: string,
  memberFolderId: string
): Promise<HealthRecord[]> {
  const children = await listFolderChildren(accessToken, memberFolderId);

  const directRecords = children
    .filter(
      (item) =>
        item.mimeType !== FOLDER_MIME &&
        !isSystemVaultFile(item.name, item.appProperties)
    )
    .map((file) => mapDriveFileToRecord(file, memberId, memberFolderId));

  const visitFolders = children.filter((item) => item.mimeType === FOLDER_MIME);
  const nestedRecordsList = await Promise.all(
    visitFolders.map(async (folder) => {
      const parsedName = parseVisitFolderName(folder.name);
      const visitMeta = {
        id: folder.id,
        title: folder.appProperties?.fhvVisitTitle || parsedName.visitTitle,
        date: folder.appProperties?.fhvDate || parsedName.date,
      };
      const subItems = await listFolderChildren(accessToken, folder.id);
      return subItems
        .filter(
          (item) =>
            item.mimeType !== FOLDER_MIME &&
            !isSystemVaultFile(item.name, item.appProperties)
        )
        .map((file) =>
          mapDriveFileToRecord(file, memberId, memberFolderId, visitMeta)
        );
    })
  );

  return [...directRecords, ...nestedRecordsList.flat()].sort((a, b) =>
    b.recordDate.localeCompare(a.recordDate)
  );
}

export async function uploadHealthRecord(
  accessToken: string,
  memberId: string,
  memberFolderId: string,
  input: HealthRecordUploadInput,
  onProgress?: (progress: number) => void
): Promise<HealthRecord> {
  let targetFolderId = input.visitFolderId || memberFolderId;
  const trimmedVisitTitle = input.visitTitle?.trim();

  if (!input.visitFolderId && trimmedVisitTitle) {
    targetFolderId = await ensureVisitSubfolder(
      accessToken,
      memberFolderId,
      input.recordDate,
      trimmedVisitTitle
    );
  }

  const safeFileName = sanitizeFolderName(input.fileName);
  const appProperties: Record<string, string> = {
    vhRole: 'record',
    fhvCategory: input.category,
    fhvTitle: input.title.trim().slice(0, 110),
    fhvDate: input.recordDate,
    fhvNotes: (input.notes ?? '').trim().slice(0, 110),
  };
  if (trimmedVisitTitle) {
    appProperties.fhvVisitTitle = trimmedVisitTitle.slice(0, 110);
  }

  const uploaded = await uploadLocalFileResumable(accessToken, {
    folderId: targetFolderId,
    fileName: safeFileName,
    mimeType: input.mimeType || 'application/octet-stream',
    localUri: input.localUri,
    description: input.notes?.trim() || undefined,
    appProperties,
    onProgress,
  });

  return mapDriveFileToRecord(
    uploaded,
    memberId,
    memberFolderId,
    trimmedVisitTitle || input.visitFolderId
      ? {
          id: targetFolderId,
          title: trimmedVisitTitle || input.recordDate,
          date: input.recordDate,
        }
      : undefined
  );
}

export async function downloadRecordToCache(
  accessToken: string,
  record: HealthRecord
): Promise<string> {
  if (Platform.OS === 'web') {
    return getDriveMediaUrl(record.id);
  }

  const cacheDir = new Directory(Paths.cache, 'records');
  cacheDir.create({ intermediates: true, idempotent: true });

  const safeName = `${record.id}_${record.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const destination = new File(cacheDir, safeName);
  if (destination.exists && destination.size > 0) {
    return destination.uri;
  }

  const downloaded = await File.downloadFileAsync(
    getDriveMediaUrl(record.id),
    destination,
    {
      headers: getDriveAuthHeaders(accessToken),
      idempotent: true,
    }
  );
  return downloaded.uri;
}

export async function deleteDriveItem(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch<DriveFileItem>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    }
  );
}
