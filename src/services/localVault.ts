import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type {
  FamilyMember,
  FamilyMemberInput,
  HealthRecord,
  HealthRecordUploadInput,
} from '@/types/vault';
import {
  buildVisitFolderName,
  inferFileKind,
  pickAccentColor,
  sanitizeFolderName,
  todayIsoDate,
} from '@/utils/format';

const LOCAL_MEMBERS_KEY = 'fhv_local_members_v2';
const LOCAL_RECORDS_KEY = 'fhv_local_records_v2';
const LOCAL_SEEDED_KEY = 'fhv_local_seeded_v2';

function getLocalVaultDir(): Directory {
  const dir = new Directory(Paths.document, 'family-health-vault');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

async function copyFileToLocalVault(
  sourceUri: string,
  subfolder: string,
  fileName: string,
  visitFolderName?: string
): Promise<string> {
  if (Platform.OS === 'web') {
    return sourceUri;
  }
  const memberDir = visitFolderName
    ? new Directory(
        getLocalVaultDir(),
        sanitizeFolderName(subfolder),
        sanitizeFolderName(visitFolderName)
      )
    : new Directory(getLocalVaultDir(), sanitizeFolderName(subfolder));
  memberDir.create({ intermediates: true, idempotent: true });

  const safeName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const target = new File(memberDir, safeName);
  const source = new File(sourceUri);
  await source.copy(target, { overwrite: true });
  return target.uri;
}

async function createSampleDocumentFile(
  subfolder: string,
  fileName: string,
  content: string,
  visitFolderName?: string
): Promise<string> {
  if (Platform.OS === 'web') {
    return '';
  }
  const memberDir = visitFolderName
    ? new Directory(
        getLocalVaultDir(),
        sanitizeFolderName(subfolder),
        sanitizeFolderName(visitFolderName)
      )
    : new Directory(getLocalVaultDir(), sanitizeFolderName(subfolder));
  memberDir.create({ intermediates: true, idempotent: true });
  const file = new File(memberDir, fileName);
  file.create({ intermediates: true, overwrite: true });
  await file.write(content);
  return file.uri;
}

async function seedDemoDataIfNeeded(): Promise<void> {
  const seeded = await AsyncStorage.getItem(LOCAL_SEEDED_KEY);
  if (seeded === '1') return;

  const now = new Date().toISOString();
  const sampleMembers: FamilyMember[] = [
    {
      id: 'demo_mom',
      folderId: 'demo_mom',
      name: 'Priya Sharma',
      relation: 'Mother',
      bloodGroup: 'O+',
      dateOfBirth: '1970-05-14',
      notes: 'Thyroid & annual preventive checkups',
      colorAccent: '#0D9488',
      recordCount: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_dad',
      folderId: 'demo_dad',
      name: 'Rajesh Sharma',
      relation: 'Father',
      bloodGroup: 'B+',
      dateOfBirth: '1967-11-03',
      notes: 'Blood pressure & cardiology follow-ups',
      colorAccent: '#2563EB',
      recordCount: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_self',
      folderId: 'demo_self',
      name: 'Aarav Sharma',
      relation: 'Self',
      bloodGroup: 'O+',
      dateOfBirth: '1996-08-22',
      notes: 'Vaccinations & dental records',
      colorAccent: '#7C3AED',
      recordCount: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const visitFolder = '2026-11-18 - Full Body Checkup';

  const labSummaryUri = await createSampleDocumentFile(
    'Priya Sharma',
    'Annual_Blood_Panel_Summary.txt',
    [
      'FAMILY HEALTH VAULT — SAMPLE LAB SUMMARY',
      'Visit: Full Body Checkup (18 Nov 2026)',
      'Patient: Priya Sharma (Mother)',
      '----------------------------------------',
      'Hemoglobin: 13.1 g/dL (Normal)',
      'TSH: 2.4 mIU/L (Normal)',
      'Fasting Glucose: 92 mg/dL (Normal)',
      'Vitamin D (25-OH): 34 ng/mL (Sufficient)',
      '',
      'Multiple files (PDFs, X-Rays, Prescriptions, Bills) from the same',
      'hospital visit stay grouped together inside this date section.',
    ].join('\n'),
    visitFolder
  );

  const xrayUri = await createSampleDocumentFile(
    'Priya Sharma',
    'Chest_XRay_Radiology_Note.txt',
    [
      'SAMPLE RADIOLOGY IMPRESSION',
      'Visit: Full Body Checkup (18 Nov 2026)',
      'Study: Chest PA X-Ray',
      'Findings: Clear lung fields, normal cardiac silhouette.',
    ].join('\n'),
    visitFolder
  );

  const rxSummaryUri = await createSampleDocumentFile(
    'Priya Sharma',
    'Dr_Mehta_Prescription_Note.txt',
    [
      'SAMPLE PRESCRIPTION SUMMARY',
      'Visit: Full Body Checkup (18 Nov 2026)',
      'Doctor: Dr. S. Mehta (General Physician)',
      '1. Vitamin D3 60,000 IU — Once weekly for 8 weeks',
      '2. Continue routine morning walk (30 mins)',
    ].join('\n'),
    visitFolder
  );

  const dadCheckupUri = await createSampleDocumentFile(
    'Rajesh Sharma',
    'Cardiology_Checkup_Report.txt',
    [
      'SAMPLE CARDIOLOGY FOLLOW-UP',
      'Patient: Rajesh Sharma (Father)',
      'BP: 124/80 mmHg | ECG: Normal sinus rhythm',
      'Next follow-up: 6 months',
    ].join('\n')
  );

  const vaccineUri = await createSampleDocumentFile(
    'Aarav Sharma',
    'Immunization_Certificate_Notes.txt',
    [
      'SAMPLE IMMUNIZATION RECORD',
      'Patient: Aarav Sharma',
      'Tetanus Booster: Completed (2025-07-12)',
      'Annual Influenza Shot: Completed (2026-10-19)',
    ].join('\n')
  );

  const sampleRecords: HealthRecord[] = [
    {
      id: 'rec_1',
      memberId: 'demo_mom',
      folderId: 'demo_mom',
      title: 'Annual Blood Panel Summary',
      fileName: 'Annual_Blood_Panel_Summary.txt',
      mimeType: 'text/plain',
      fileKind: 'document',
      category: 'lab_report',
      recordDate: '2026-11-18',
      visitTitle: 'Full Body Checkup',
      visitFolderId: 'visit_mom_2026_11_18',
      notes: 'All values within normal range',
      sizeBytes: 420,
      modifiedTime: now,
      localUri: labSummaryUri || undefined,
    },
    {
      id: 'rec_2a',
      memberId: 'demo_mom',
      folderId: 'demo_mom',
      title: 'Chest X-Ray Impression',
      fileName: 'Chest_XRay_Radiology_Note.txt',
      mimeType: 'text/plain',
      fileKind: 'document',
      category: 'scan',
      recordDate: '2026-11-18',
      visitTitle: 'Full Body Checkup',
      visitFolderId: 'visit_mom_2026_11_18',
      notes: 'Clear lung fields',
      sizeBytes: 180,
      modifiedTime: now,
      localUri: xrayUri || undefined,
    },
    {
      id: 'rec_2',
      memberId: 'demo_mom',
      folderId: 'demo_mom',
      title: 'Dr. Mehta Prescription',
      fileName: 'Dr_Mehta_Prescription_Note.txt',
      mimeType: 'text/plain',
      fileKind: 'document',
      category: 'prescription',
      recordDate: '2026-11-18',
      visitTitle: 'Full Body Checkup',
      visitFolderId: 'visit_mom_2026_11_18',
      notes: 'Vitamin D3 supplement schedule',
      sizeBytes: 215,
      modifiedTime: now,
      localUri: rxSummaryUri || undefined,
    },
    {
      id: 'rec_3',
      memberId: 'demo_dad',
      folderId: 'demo_dad',
      title: 'Cardiology Follow-up',
      fileName: 'Cardiology_Checkup_Report.txt',
      mimeType: 'text/plain',
      fileKind: 'document',
      category: 'scan',
      recordDate: '2026-09-21',
      visitTitle: 'Cardiology Clinic Visit',
      visitFolderId: 'visit_dad_2026_09_21',
      notes: 'ECG normal, BP 124/80',
      sizeBytes: 185,
      modifiedTime: now,
      localUri: dadCheckupUri || undefined,
    },
    {
      id: 'rec_4',
      memberId: 'demo_self',
      folderId: 'demo_self',
      title: 'Immunization Record',
      fileName: 'Immunization_Certificate_Notes.txt',
      mimeType: 'text/plain',
      fileKind: 'document',
      category: 'vaccination',
      recordDate: '2026-10-19',
      notes: 'Flu & Tetanus booster up to date',
      sizeBytes: 195,
      modifiedTime: now,
      localUri: vaccineUri || undefined,
    },
  ];

  await AsyncStorage.setItem(LOCAL_MEMBERS_KEY, JSON.stringify(sampleMembers));
  await AsyncStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(sampleRecords));
  await AsyncStorage.setItem(LOCAL_SEEDED_KEY, '1');
}

async function readLocalMembers(): Promise<FamilyMember[]> {
  await seedDemoDataIfNeeded();
  const raw = await AsyncStorage.getItem(LOCAL_MEMBERS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as FamilyMember[];
  } catch {
    return [];
  }
}

async function readLocalRecords(): Promise<HealthRecord[]> {
  await seedDemoDataIfNeeded();
  const raw = await AsyncStorage.getItem(LOCAL_RECORDS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as HealthRecord[];
  } catch {
    return [];
  }
}

export async function listLocalFamilyMembers(): Promise<FamilyMember[]> {
  const [members, records] = await Promise.all([
    readLocalMembers(),
    readLocalRecords(),
  ]);
  return members
    .map((m) => ({
      ...m,
      recordCount: records.filter((r) => r.memberId === m.id).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createLocalFamilyMember(
  input: FamilyMemberInput,
  localPhotoUri?: string
): Promise<FamilyMember> {
  const members = await readLocalMembers();
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  let savedPhotoUri: string | undefined;
  if (localPhotoUri) {
    savedPhotoUri = await copyFileToLocalVault(
      localPhotoUri,
      input.name,
      'profile_photo.jpg'
    );
  }

  const member: FamilyMember = {
    id,
    folderId: id,
    name: input.name.trim(),
    relation: input.relation.trim() || 'Family',
    bloodGroup: input.bloodGroup?.trim() || undefined,
    dateOfBirth: input.dateOfBirth?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    photoUri: savedPhotoUri,
    colorAccent: input.colorAccent || pickAccentColor(input.name),
    recordCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await AsyncStorage.setItem(
    LOCAL_MEMBERS_KEY,
    JSON.stringify([...members, member])
  );
  return member;
}

export async function updateLocalFamilyMember(
  member: FamilyMember,
  updates: FamilyMemberInput,
  newLocalPhotoUri?: string
): Promise<FamilyMember> {
  const members = await readLocalMembers();
  let savedPhotoUri = member.photoUri;
  if (newLocalPhotoUri) {
    savedPhotoUri = await copyFileToLocalVault(
      newLocalPhotoUri,
      updates.name,
      'profile_photo.jpg'
    );
  }

  const updated: FamilyMember = {
    ...member,
    name: updates.name.trim(),
    relation: updates.relation.trim() || 'Family',
    bloodGroup: updates.bloodGroup?.trim() || undefined,
    dateOfBirth: updates.dateOfBirth?.trim() || undefined,
    notes: updates.notes?.trim() || undefined,
    photoUri: savedPhotoUri,
    colorAccent: updates.colorAccent || member.colorAccent,
    updatedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(
    LOCAL_MEMBERS_KEY,
    JSON.stringify(members.map((m) => (m.id === member.id ? updated : m)))
  );
  return updated;
}

export async function deleteLocalFamilyMember(memberId: string): Promise<void> {
  const [members, records] = await Promise.all([
    readLocalMembers(),
    readLocalRecords(),
  ]);
  await AsyncStorage.setItem(
    LOCAL_MEMBERS_KEY,
    JSON.stringify(members.filter((m) => m.id !== memberId))
  );
  await AsyncStorage.setItem(
    LOCAL_RECORDS_KEY,
    JSON.stringify(records.filter((r) => r.memberId !== memberId))
  );
}

export async function listLocalMemberRecords(
  memberId: string
): Promise<HealthRecord[]> {
  const records = await readLocalRecords();
  return records
    .filter((r) => r.memberId === memberId)
    .sort((a, b) => b.recordDate.localeCompare(a.recordDate));
}

export async function addLocalHealthRecord(
  member: FamilyMember,
  input: HealthRecordUploadInput
): Promise<HealthRecord> {
  const records = await readLocalRecords();
  const visitTitle = input.visitTitle?.trim() || undefined;
  const recordDate = input.recordDate || todayIsoDate();
  const visitFolderName = visitTitle
    ? buildVisitFolderName(recordDate, visitTitle)
    : undefined;
  const savedUri = await copyFileToLocalVault(
    input.localUri,
    member.name,
    input.fileName,
    visitFolderName
  );
  const now = new Date().toISOString();
  const fileKind = inferFileKind(input.mimeType, input.fileName);

  const visitFolderId =
    input.visitFolderId ||
    (visitTitle ? `local_visit_${recordDate}_${visitTitle.toLowerCase()}` : undefined);

  const record: HealthRecord = {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    memberId: member.id,
    folderId: member.folderId,
    title: input.title.trim() || input.fileName,
    fileName: input.fileName,
    mimeType: input.mimeType || 'application/octet-stream',
    fileKind,
    category: input.category,
    recordDate,
    visitTitle,
    visitFolderId,
    notes: input.notes?.trim() || undefined,
    sizeBytes: input.sizeBytes ?? 0,
    modifiedTime: now,
    localUri: savedUri,
    thumbnailUrl: fileKind === 'image' ? savedUri : undefined,
  };

  await AsyncStorage.setItem(
    LOCAL_RECORDS_KEY,
    JSON.stringify([record, ...records])
  );
  return record;
}

export async function deleteLocalHealthRecord(recordId: string): Promise<void> {
  const records = await readLocalRecords();
  await AsyncStorage.setItem(
    LOCAL_RECORDS_KEY,
    JSON.stringify(records.filter((r) => r.id !== recordId))
  );
}
