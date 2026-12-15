export type RecordCategory =
  | 'prescription'
  | 'lab_report'
  | 'scan'
  | 'vaccination'
  | 'insurance'
  | 'other';

export type FileKind = 'image' | 'pdf' | 'document' | 'spreadsheet' | 'other';

export type StorageMode = 'google_drive' | 'local_demo';

export interface FamilyMember {
  id: string;
  folderId: string;
  name: string;
  relation: string;
  bloodGroup?: string;
  dateOfBirth?: string;
  notes?: string;
  photoFileId?: string;
  photoUri?: string;
  colorAccent: string;
  recordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMemberInput {
  name: string;
  relation: string;
  bloodGroup?: string;
  dateOfBirth?: string;
  notes?: string;
  colorAccent?: string;
}

export interface HealthRecord {
  id: string;
  memberId: string;
  folderId: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileKind: FileKind;
  category: RecordCategory;
  recordDate: string;
  visitTitle?: string;
  visitFolderId?: string;
  notes?: string;
  sizeBytes: number;
  modifiedTime: string;
  thumbnailUrl?: string;
  localUri?: string;
  webViewLink?: string;
  driveFileId?: string;
}

export interface HealthRecordUploadInput {
  title: string;
  fileName: string;
  mimeType: string;
  localUri: string;
  category: RecordCategory;
  recordDate: string;
  visitTitle?: string;
  visitFolderId?: string;
  notes?: string;
  sizeBytes?: number;
}

export interface VisitSection {
  id: string;
  date: string;
  title: string;
  visitFolderId?: string;
  records: HealthRecord[];
  categories: RecordCategory[];
  totalSizeBytes: number;
}

export interface GoogleAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email: string;
  name: string;
  picture?: string;
}

export interface OAuthConfig {
  androidClientId: string;
  webClientId: string;
  iosClientId: string;
  rootFolderName: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  description?: string;
  appProperties?: Record<string, string>;
}
