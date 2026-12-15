import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { UploadStatus } from '@/context/VaultContext';
import { COLORS, FILE_KIND_META, RECORD_CATEGORIES } from '@/theme/tokens';
import type {
  HealthRecordUploadInput,
  RecordCategory,
} from '@/types/vault';
import {
  defaultTitleFromFileName,
  formatBytes,
  inferCategoryFromName,
  inferFileKind,
  todayIsoDate,
} from '@/utils/format';

export interface PrefillVisitTarget {
  title: string;
  date: string;
  visitFolderId?: string;
}

interface QueuedFileItem {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
  title: string;
  category: RecordCategory;
}

interface AddRecordModalProps {
  visible: boolean;
  memberName: string;
  uploadStatus: UploadStatus | null;
  prefillVisit?: PrefillVisitTarget | null;
  onClose: () => void;
  onUploadBatch: (inputs: HealthRecordUploadInput[]) => Promise<void>;
}

const VISIT_PRESETS = [
  'Full Body Checkup',
  'Doctor Consultation',
  'Lab & Blood Tests',
  'Radiology & X-Ray',
  'Hospitalization',
];

export function AddRecordModal({
  visible,
  memberName,
  uploadStatus,
  prefillVisit,
  onClose,
  onUploadBatch,
}: AddRecordModalProps) {
  const [queue, setQueue] = useState<QueuedFileItem[]>([]);
  const [visitTitle, setVisitTitle] = useState('');
  const [recordDate, setRecordDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setQueue([]);
    setVisitTitle(prefillVisit?.title ?? '');
    setRecordDate(prefillVisit?.date ?? todayIsoDate());
    setNotes('');
    setUploading(false);
  }, [prefillVisit, visible]);

  const appendFiles = (
    items: Array<{
      uri: string;
      fileName: string;
      mimeType: string;
      sizeBytes?: number;
    }>
  ) => {
    const mapped: QueuedFileItem[] = items.map((item, idx) => ({
      localId: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      uri: item.uri,
      fileName: item.fileName,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      title: defaultTitleFromFileName(item.fileName),
      category: inferCategoryFromName(item.fileName, item.mimeType),
    }));
    setQueue((prev) => [...prev, ...mapped]);
  };

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera Permission Needed',
        'Please allow camera access to scan a prescription, X-ray, or medical report.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.88,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const fileName =
        asset.fileName ||
        `Scan_${recordDate || todayIsoDate()}_${Date.now().toString().slice(-4)}.jpg`;
      appendFiles([
        {
          uri: asset.uri,
          fileName,
          mimeType: asset.mimeType || 'image/jpeg',
          sizeBytes: asset.fileSize,
        },
      ]);
    }
  };

  const handlePickGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Gallery Permission Needed',
        'Please allow photo library access to select medical images.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.9,
    });
    if (!result.canceled && result.assets.length > 0) {
      appendFiles(
        result.assets.map((asset, index) => ({
          uri: asset.uri,
          fileName:
            asset.fileName ||
            `Image_${recordDate || todayIsoDate()}_${index + 1}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          sizeBytes: asset.fileSize,
        }))
      );
    }
  };

  const handlePickDocuments = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (!result.canceled && result.assets.length > 0) {
      appendFiles(
        result.assets.map((doc) => ({
          uri: doc.uri,
          fileName: doc.name,
          mimeType: doc.mimeType || 'application/octet-stream',
          sizeBytes: doc.size,
        }))
      );
    }
  };

  const updateQueuedItem = (
    localId: string,
    patch: Partial<Pick<QueuedFileItem, 'title' | 'category'>>
  ) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      )
    );
  };

  const removeQueuedItem = (localId: string) => {
    setQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleSubmit = async () => {
    if (queue.length === 0) {
      Alert.alert(
        'No Files Selected',
        'Add one or more photos, PDFs, or documents first.'
      );
      return;
    }

    const cleanDate = recordDate.trim() || todayIsoDate();
    const resolvedVisitTitle =
      visitTitle.trim() || (queue.length > 1 ? 'Hospital Visit' : undefined);

    const inputs: HealthRecordUploadInput[] = queue.map((item) => ({
      title: item.title.trim() || defaultTitleFromFileName(item.fileName),
      fileName: item.fileName,
      mimeType: item.mimeType,
      localUri: item.uri,
      category: item.category,
      recordDate: cleanDate,
      visitTitle: resolvedVisitTitle,
      visitFolderId: prefillVisit?.visitFolderId,
      notes: notes.trim() || undefined,
      sizeBytes: item.sizeBytes,
    }));

    setUploading(true);
    try {
      await onUploadBatch(inputs);
      onClose();
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        err instanceof Error ? err.message : 'Unable to upload selected files.'
      );
    } finally {
      setUploading(false);
    }
  };

  const overallPct = uploadStatus
    ? Math.max(5, Math.round(uploadStatus.overallProgress * 100))
    : 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>
                {prefillVisit ? 'Add Files to Visit' : 'Add Health Records'}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Saving into {memberName}’s folder (supports multi-file upload)
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} disabled={uploading}>
              <Ionicons name="close" size={24} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.label}>
              1. Visit / Checkup Section (groups all files on this date)
            </Text>
            <TextInput
              value={visitTitle}
              onChangeText={setVisitTitle}
              placeholder="e.g. Full Body Checkup, Apollo Hospital"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              editable={!prefillVisit?.visitFolderId}
            />

            {!prefillVisit ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetRow}
              >
                {VISIT_PRESETS.map((preset) => {
                  const active = visitTitle === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setVisitTitle(active ? '' : preset)}
                      style={[
                        styles.presetChip,
                        active && styles.presetChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          active && styles.presetTextActive,
                        ]}
                      >
                        {preset}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <Text style={styles.label}>2. Visit / Report Date</Text>
            <TextInput
              value={recordDate}
              onChangeText={setRecordDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              editable={!prefillVisit?.visitFolderId}
            />

            <Text style={styles.label}>
              3. Attach Multiple Images, X-Rays, PDFs & Docs
            </Text>
            <View style={styles.sourceGrid}>
              <Pressable
                onPress={() => void handleTakePhoto()}
                style={styles.sourceCard}
              >
                <View style={[styles.sourceIcon, { backgroundColor: '#CCFBF1' }]}>
                  <Ionicons name="camera" size={22} color="#0D9488" />
                </View>
                <Text style={styles.sourceTitle}>Camera</Text>
                <Text style={styles.sourceSub}>Add photo(s)</Text>
              </Pressable>

              <Pressable
                onPress={() => void handlePickGallery()}
                style={styles.sourceCard}
              >
                <View style={[styles.sourceIcon, { backgroundColor: '#DBEAFE' }]}>
                  <Ionicons name="images" size={22} color="#2563EB" />
                </View>
                <Text style={styles.sourceTitle}>Photos</Text>
                <Text style={styles.sourceSub}>Multi-select</Text>
              </Pressable>

              <Pressable
                onPress={() => void handlePickDocuments()}
                style={styles.sourceCard}
              >
                <View style={[styles.sourceIcon, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="document-attach" size={22} color="#DC2626" />
                </View>
                <Text style={styles.sourceTitle}>PDF / Docs</Text>
                <Text style={styles.sourceSub}>Multi-select</Text>
              </Pressable>
            </View>

            {queue.length > 0 ? (
              <View style={styles.queueSection}>
                <View style={styles.queueHeader}>
                  <Text style={styles.queueTitle}>
                    Selected Files ({queue.length})
                  </Text>
                  <Pressable onPress={() => setQueue([])} hitSlop={8}>
                    <Text style={styles.clearAllText}>Clear all</Text>
                  </Pressable>
                </View>

                {queue.map((item) => {
                  const fileKind = inferFileKind(item.mimeType, item.fileName);
                  const kindMeta = FILE_KIND_META[fileKind];
                  return (
                    <View key={item.localId} style={styles.queueCard}>
                      <View style={styles.queueTop}>
                        {fileKind === 'image' ? (
                          <Image
                            source={{ uri: item.uri }}
                            style={styles.queueThumb}
                            contentFit="cover"
                          />
                        ) : (
                          <View
                            style={[
                              styles.queueDocBadge,
                              { backgroundColor: kindMeta.bg },
                            ]}
                          >
                            <Ionicons
                              name={
                                kindMeta.icon as keyof typeof Ionicons.glyphMap
                              }
                              size={20}
                              color={kindMeta.color}
                            />
                          </View>
                        )}

                        <View style={styles.queueInputs}>
                          <TextInput
                            value={item.title}
                            onChangeText={(txt) =>
                              updateQueuedItem(item.localId, { title: txt })
                            }
                            placeholder="Record title"
                            placeholderTextColor={COLORS.textMuted}
                            style={styles.queueTitleInput}
                          />
                          <Text style={styles.queueFileMeta} numberOfLines={1}>
                            {item.fileName}
                            {item.sizeBytes
                              ? ` • ${formatBytes(item.sizeBytes)}`
                              : ''}
                          </Text>
                        </View>

                        <Pressable
                          onPress={() => removeQueuedItem(item.localId)}
                          hitSlop={8}
                        >
                          <Ionicons
                            name="close-circle"
                            size={22}
                            color={COLORS.textMuted}
                          />
                        </Pressable>
                      </View>

                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.miniCatRow}
                      >
                        {RECORD_CATEGORIES.map((cat) => {
                          const selected = item.category === cat.key;
                          return (
                            <Pressable
                              key={cat.key}
                              onPress={() =>
                                updateQueuedItem(item.localId, {
                                  category: cat.key,
                                })
                              }
                              style={[
                                styles.miniCatChip,
                                selected && {
                                  backgroundColor: cat.color,
                                  borderColor: cat.color,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniCatText,
                                  selected && styles.miniCatTextActive,
                                ]}
                              >
                                {cat.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <Text style={styles.label}>Visit Notes (Optional)</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Hospital name, doctor, or summary notes"
              placeholderTextColor={COLORS.textMuted}
              style={[styles.input, styles.textArea]}
              multiline
            />

            {uploading && uploadStatus ? (
              <View style={styles.progressWrap}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>
                    Uploading file {uploadStatus.currentIndex} of{' '}
                    {uploadStatus.totalFiles}…
                  </Text>
                  <Text style={styles.progressPct}>{overallPct}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${overallPct}%` }]}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={[styles.btn, styles.btnSecondary]}
              disabled={uploading}
            >
              <Text style={styles.btnSecondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSubmit()}
              style={[
                styles.btn,
                styles.btnPrimary,
                (queue.length === 0 || uploading) && styles.btnDisabled,
              ]}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons
                    name="cloud-upload-outline"
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.btnPrimaryText}>
                    {queue.length > 1
                      ? `Save ${queue.length} Files`
                      : 'Save Record'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingTop: 10,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  scrollContent: {
    padding: 20,
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  presetRow: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  sourceGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  sourceCard: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  sourceIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sourceSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  queueSection: {
    gap: 10,
    marginTop: 4,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  queueTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
  },
  queueCard: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  queueTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  queueThumb: {
    width: 46,
    height: 46,
    borderRadius: 10,
  },
  queueDocBadge: {
    width: 46,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueInputs: {
    flex: 1,
    gap: 2,
  },
  queueTitleInput: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    paddingVertical: 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  queueFileMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  miniCatRow: {
    gap: 6,
  },
  miniCatChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  miniCatText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  miniCatTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  textArea: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  progressWrap: {
    gap: 6,
    marginTop: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  progressTrack: {
    height: 8,
    backgroundColor: COLORS.borderLight,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  btn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnSecondary: {
    backgroundColor: COLORS.surfaceMuted,
  },
  btnSecondaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  btnPrimary: {
    flex: 1.5,
    backgroundColor: COLORS.primary,
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
