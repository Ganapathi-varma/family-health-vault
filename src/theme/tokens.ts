import type { FileKind, RecordCategory } from '@/types/vault';

export const COLORS = {
  background: '#F4F8FB',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF3F8',
  primary: '#0D9488',
  primaryDark: '#0F766E',
  primarySoft: '#CCFBF1',
  primaryTint: '#F0FDFA',
  navy: '#0F172A',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
} as const;

export const MEMBER_ACCENT_COLORS = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#0891B2',
  '#059669',
  '#4F46E5',
] as const;

export const RELATION_PRESETS = [
  'Self',
  'Mother',
  'Father',
  'Spouse',
  'Child',
  'Sibling',
  'Grandparent',
  'Other',
] as const;

export const BLOOD_GROUPS = [
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
] as const;

export const RECORD_CATEGORIES: Array<{
  key: RecordCategory;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  icon: string;
}> = [
  {
    key: 'prescription',
    label: 'Prescriptions',
    shortLabel: 'Rx',
    color: '#0D9488',
    bg: '#CCFBF1',
    icon: 'medkit-outline',
  },
  {
    key: 'lab_report',
    label: 'Lab Reports',
    shortLabel: 'Lab',
    color: '#2563EB',
    bg: '#DBEAFE',
    icon: 'flask-outline',
  },
  {
    key: 'scan',
    label: 'Scans & X-Rays',
    shortLabel: 'Scan',
    color: '#7C3AED',
    bg: '#EDE9FE',
    icon: 'scan-outline',
  },
  {
    key: 'vaccination',
    label: 'Vaccination',
    shortLabel: 'Vaccine',
    color: '#059669',
    bg: '#D1FAE5',
    icon: 'shield-checkmark-outline',
  },
  {
    key: 'insurance',
    label: 'Bills & Insurance',
    shortLabel: 'Billing',
    color: '#D97706',
    bg: '#FEF3C7',
    icon: 'receipt-outline',
  },
  {
    key: 'other',
    label: 'Other Docs',
    shortLabel: 'Doc',
    color: '#475569',
    bg: '#E2E8F0',
    icon: 'document-text-outline',
  },
];

export const FILE_KIND_META: Record<
  FileKind,
  { label: string; color: string; bg: string; icon: string }
> = {
  image: {
    label: 'IMG',
    color: '#0D9488',
    bg: '#CCFBF1',
    icon: 'image-outline',
  },
  pdf: {
    label: 'PDF',
    color: '#DC2626',
    bg: '#FEE2E2',
    icon: 'document-attach-outline',
  },
  document: {
    label: 'DOC',
    color: '#2563EB',
    bg: '#DBEAFE',
    icon: 'document-text-outline',
  },
  spreadsheet: {
    label: 'XLS',
    color: '#16A34A',
    bg: '#DCFCE7',
    icon: 'grid-outline',
  },
  other: {
    label: 'FILE',
    color: '#475569',
    bg: '#E2E8F0',
    icon: 'document-outline',
  },
};

export function getCategoryMeta(category: RecordCategory) {
  return (
    RECORD_CATEGORIES.find((item) => item.key === category) ??
    RECORD_CATEGORIES[RECORD_CATEGORIES.length - 1]
  );
}
