/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import type { HealthRecord } from '@/types/vault';

import {
  buildVisitFolderName,
  defaultTitleFromFileName,
  formatBytes,
  getInitials,
  groupRecordsByVisitSection,
  inferCategoryFromName,
  inferFileKind,
  isSystemVaultFile,
  parseMemberMetadata,
  parseVisitFolderName,
  sanitizeFolderName,
  serializeMemberMetadata,
} from '../format';

test('inferFileKind classifies images, PDFs, documents, and spreadsheets', () => {
  assert.equal(inferFileKind('image/jpeg', 'rx.jpg'), 'image');
  assert.equal(inferFileKind('', 'scan.HEIC'), 'image');
  assert.equal(inferFileKind('application/pdf', 'lab.pdf'), 'pdf');
  assert.equal(inferFileKind('application/octet-stream', 'Summary.PDF'), 'pdf');
  assert.equal(
    inferFileKind(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'notes.docx'
    ),
    'document'
  );
  assert.equal(inferFileKind('text/plain', 'summary.txt'), 'document');
  assert.equal(
    inferFileKind('application/vnd.ms-excel', 'vitals.xlsx'),
    'spreadsheet'
  );
  assert.equal(inferFileKind('application/zip', 'archive.zip'), 'other');
});

test('inferCategoryFromName guesses health record categories', () => {
  assert.equal(inferCategoryFromName('Dr_Mehta_Prescription.pdf'), 'prescription');
  assert.equal(inferCategoryFromName('CBC_Blood_Test.jpg'), 'lab_report');
  assert.equal(inferCategoryFromName('Chest_XRay_2026.png'), 'scan');
  assert.equal(inferCategoryFromName('Flu_Vaccine_Cert.pdf'), 'vaccination');
  assert.equal(inferCategoryFromName('Hospital_Invoice_Claim.pdf'), 'insurance');
  assert.equal(inferCategoryFromName('notes.txt'), 'other');
});

test('formatBytes and getInitials format cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.0 MB');
  assert.equal(getInitials('Priya Sharma'), 'PS');
  assert.equal(getInitials('Aarav'), 'AA');
});

test('sanitizeFolderName and defaultTitleFromFileName clean filenames', () => {
  assert.equal(sanitizeFolderName('Mom / Health:2026?'), 'Mom Health 2026');
  assert.equal(defaultTitleFromFileName('Blood_Report-Nov_2026.pdf'), 'Blood Report Nov 2026');
});

test('isSystemVaultFile hides internal Drive metadata files from records', () => {
  assert.equal(isSystemVaultFile('member.json'), true);
  assert.equal(isSystemVaultFile('profile_photo.jpg'), true);
  assert.equal(
    isSystemVaultFile('custom.png', { vhRole: 'member_photo' }),
    true
  );
  assert.equal(isSystemVaultFile('prescription.jpg'), false);
});

test('serializeMemberMetadata and parseMemberMetadata round-trip cleanly', () => {
  const json = serializeMemberMetadata({
    id: 'folder_1',
    folderId: 'folder_1',
    name: 'Priya Sharma',
    relation: 'Mother',
    bloodGroup: 'O+',
    dateOfBirth: '1970-05-14',
    notes: 'Thyroid check',
    photoFileId: 'photo_1',
    colorAccent: '#0D9488',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  });

  const parsed = parseMemberMetadata(json, {
    id: 'folder_1',
    name: 'Priya Sharma',
  });

  assert.equal(parsed.name, 'Priya Sharma');
  assert.equal(parsed.relation, 'Mother');
  assert.equal(parsed.bloodGroup, 'O+');
  assert.equal(parsed.photoFileId, 'photo_1');

  const fallback = parseMemberMetadata('not-json', {
    id: 'folder_2',
    name: 'Dad',
  });
  assert.equal(fallback.name, 'Dad');
  assert.equal(fallback.relation, 'Family');
});

test('buildVisitFolderName and parseVisitFolderName round-trip visit folders', () => {
  const folderName = buildVisitFolderName('2026-12-15', 'Full Body Checkup / Apollo');
  assert.equal(folderName, '2026-12-15 - Full Body Checkup Apollo');

  const parsed = parseVisitFolderName(folderName);
  assert.equal(parsed.date, '2026-12-15');
  assert.equal(parsed.visitTitle, 'Full Body Checkup Apollo');
});

test('groupRecordsByVisitSection groups multiple PDFs, X-rays, and prescriptions by visit date', () => {
  const base = {
    memberId: 'm1',
    folderId: 'f1',
    modifiedTime: '2026-12-15T10:00:00.000Z',
  };
  const records: HealthRecord[] = [
    {
      ...base,
      id: '1',
      title: 'Blood Panel PDF',
      fileName: 'blood.pdf',
      mimeType: 'application/pdf',
      fileKind: 'pdf',
      category: 'lab_report',
      recordDate: '2026-12-15',
      visitTitle: 'Full Body Checkup',
      visitFolderId: 'vf_1',
      sizeBytes: 1024,
    },
    {
      ...base,
      id: '2',
      title: 'Chest X-Ray',
      fileName: 'xray.jpg',
      mimeType: 'image/jpeg',
      fileKind: 'image',
      category: 'scan',
      recordDate: '2026-12-15',
      visitTitle: 'Full Body Checkup',
      visitFolderId: 'vf_1',
      sizeBytes: 2048,
    },
    {
      ...base,
      id: '3',
      title: 'Flu Shot',
      fileName: 'vaccine.pdf',
      mimeType: 'application/pdf',
      fileKind: 'pdf',
      category: 'vaccination',
      recordDate: '2026-10-01',
      sizeBytes: 512,
    },
  ];

  const sections = groupRecordsByVisitSection(records);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].title, 'Full Body Checkup');
  assert.equal(sections[0].date, '2026-12-15');
  assert.equal(sections[0].records.length, 2);
  assert.deepEqual(sections[0].categories, ['lab_report', 'scan']);
  assert.equal(sections[0].totalSizeBytes, 3072);
  assert.equal(sections[1].date, '2026-10-01');
  assert.equal(sections[1].records.length, 1);
});
