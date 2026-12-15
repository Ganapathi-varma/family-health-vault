import type {
  FamilyMember,
  FileKind,
  HealthRecord,
  RecordCategory,
  VisitSection,
} from '@/types/vault';
import { MEMBER_ACCENT_COLORS } from '@/theme/tokens';

export const SYSTEM_MEMBER_JSON_NAME = 'member.json';
export const SYSTEM_PHOTO_PREFIX = 'profile_photo';

/**
 * Determines high-level file kind from MIME type and file extension.
 */
export function inferFileKind(mimeType?: string, fileName?: string): FileKind {
  const mime = (mimeType ?? '').toLowerCase();
  const name = (fileName ?? '').toLowerCase();

  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/.test(name)
  ) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv' ||
    /\.(xlsx?|csv|ods)$/.test(name)
  ) {
    return 'spreadsheet';
  }
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    mime.startsWith('text/') ||
    /\.(docx?|rtf|txt|odt|md)$/.test(name)
  ) {
    return 'document';
  }
  return 'other';
}

/**
 * Infers a best-guess health record category when files are added directly in Drive.
 */
export function inferCategoryFromName(
  fileName: string,
  mimeType?: string
): RecordCategory {
  const text = `${fileName} ${mimeType ?? ''}`.toLowerCase();
  if (/rx|prescrip|medic|tablet|capsule|pharmacy/.test(text)) {
    return 'prescription';
  }
  if (/lab|blood|cbc|sugar|glucose|thyroid|urine|pathology|report|test/.test(text)) {
    return 'lab_report';
  }
  if (/xray|x-ray|mri|ct|scan|ultrasound|echo|ecg|ekg/.test(text)) {
    return 'scan';
  }
  if (/vaccin|immun|dose|booster|covid|flu/.test(text)) {
    return 'vaccination';
  }
  if (/bill|invoice|receipt|insur|claim|policy|hospital/.test(text)) {
    return 'insurance';
  }
  return 'other';
}

/**
 * Formats byte counts into readable KB / MB / GB strings.
 */
export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0 || Number.isNaN(bytes)) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, index);
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}

/**
 * Formats ISO date strings (YYYY-MM-DD or full ISO) into a clean readable label.
 */
export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return 'Unknown date';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Returns today's date in YYYY-MM-DD format.
 */
export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Strips path-unsafe characters when creating a Google Drive folder name.
 */
export function sanitizeFolderName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : 'Family Member';
}

/**
 * Builds a clean Drive subfolder name for a hospital visit or checkup date.
 */
export function buildVisitFolderName(date: string, visitTitle: string): string {
  const cleanDate = date.trim() || todayIsoDate();
  const cleanTitle = sanitizeFolderName(visitTitle);
  return sanitizeFolderName(`${cleanDate} - ${cleanTitle}`);
}

/**
 * Extracts date and visit title from a Drive subfolder name like "2026-12-15 - Full Body Checkup".
 */
export function parseVisitFolderName(folderName: string): {
  date?: string;
  visitTitle: string;
} {
  const match = folderName.match(/^(\d{4}-\d{2}-\d{2})\s*-\s*(.+)$/);
  if (match) {
    return { date: match[1], visitTitle: match[2].trim() };
  }
  return { visitTitle: folderName.trim() };
}

/**
 * Returns up to 2 uppercase initials for avatar fallbacks.
 */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Picks a deterministic accent color based on name or index.
 */
export function pickAccentColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MEMBER_ACCENT_COLORS[hash % MEMBER_ACCENT_COLORS.length];
}

/**
 * Checks whether a Drive file inside a member subfolder is internal metadata rather than a record.
 */
export function isSystemVaultFile(fileName: string, appProperties?: Record<string, string>): boolean {
  if (appProperties?.vhRole === 'member_meta' || appProperties?.vhRole === 'member_photo') {
    return true;
  }
  const lower = fileName.toLowerCase();
  return (
    lower === SYSTEM_MEMBER_JSON_NAME ||
    lower.startsWith(SYSTEM_PHOTO_PREFIX)
  );
}

/**
 * Serializes a member profile for storage in member.json inside the person's Drive subfolder.
 */
export function serializeMemberMetadata(member: Omit<FamilyMember, 'recordCount' | 'photoUri'>): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      id: member.id,
      folderId: member.folderId,
      name: member.name,
      relation: member.relation,
      bloodGroup: member.bloodGroup ?? '',
      dateOfBirth: member.dateOfBirth ?? '',
      notes: member.notes ?? '',
      photoFileId: member.photoFileId ?? '',
      colorAccent: member.colorAccent,
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
    },
    null,
    2
  );
}

/**
 * Parses member.json safely, falling back to folder metadata when absent or invalid.
 */
export function parseMemberMetadata(
  rawJson: string | null | undefined,
  fallbackFolder: { id: string; name: string; modifiedTime?: string }
): Omit<FamilyMember, 'recordCount' | 'photoUri'> {
  const now = fallbackFolder.modifiedTime ?? new Date().toISOString();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<FamilyMember>;
      const name = parsed.name?.trim() || fallbackFolder.name;
      return {
        id: parsed.id || fallbackFolder.id,
        folderId: fallbackFolder.id,
        name,
        relation: parsed.relation?.trim() || 'Family',
        bloodGroup: parsed.bloodGroup || undefined,
        dateOfBirth: parsed.dateOfBirth || undefined,
        notes: parsed.notes || undefined,
        photoFileId: parsed.photoFileId || undefined,
        colorAccent: parsed.colorAccent || pickAccentColor(name),
        createdAt: parsed.createdAt || now,
        updatedAt: parsed.updatedAt || now,
      };
    } catch {
      // Fall back to folder metadata when JSON is malformed.
    }
  }

  return {
    id: fallbackFolder.id,
    folderId: fallbackFolder.id,
    name: fallbackFolder.name,
    relation: 'Family',
    colorAccent: pickAccentColor(fallbackFolder.name),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Ensures a friendly title without file extension when uploading a document.
 */
export function defaultTitleFromFileName(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  const base = dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
  return base.replace(/[_-]+/g, ' ').trim() || 'Health Record';
}

/**
 * Groups health records into Visit / Date sections so multiple PDFs, X-rays,
 * prescriptions, and bills from the same hospital visit or date appear together.
 */
export function groupRecordsByVisitSection(
  records: HealthRecord[]
): VisitSection[] {
  const map = new Map<string, VisitSection>();

  for (const record of records) {
    const date = record.recordDate || record.modifiedTime.slice(0, 10);
    const title = record.visitTitle?.trim() || formatDisplayDate(date);
    const key = record.visitFolderId
      ? `folder:${record.visitFolderId}`
      : `date:${date}|${title.toLowerCase()}`;

    let section = map.get(key);
    if (!section) {
      section = {
        id: key,
        date,
        title,
        visitFolderId: record.visitFolderId,
        records: [],
        categories: [],
        totalSizeBytes: 0,
      };
      map.set(key, section);
    }

    section.records.push(record);
    if (!section.categories.includes(record.category)) {
      section.categories.push(record.category);
    }
    section.totalSizeBytes += record.sizeBytes || 0;
  }

  return Array.from(map.values()).sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return a.title.localeCompare(b.title);
  });
}
