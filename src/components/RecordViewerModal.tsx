import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS, FILE_KIND_META, getCategoryMeta } from '@/theme/tokens';
import type { HealthRecord } from '@/types/vault';
import { formatBytes, formatDisplayDate } from '@/utils/format';

interface RecordViewerModalProps {
  visible: boolean;
  record: HealthRecord | null;
  mediaHeaders?: Record<string, string>;
  onClose: () => void;
  onResolveLocalUri: (record: HealthRecord) => Promise<string>;
  onDelete: (record: HealthRecord) => Promise<void>;
}

function isPlainTextRecord(record: HealthRecord): boolean {
  return (
    record.mimeType.startsWith('text/') ||
    /\.(txt|csv|md|json|log)$/i.test(record.fileName)
  );
}

export function RecordViewerModal({
  visible,
  record,
  mediaHeaders,
  onClose,
  onResolveLocalUri,
  onDelete,
}: RecordViewerModalProps) {
  const [busyAction, setBusyAction] = useState<'open' | 'share' | 'delete' | null>(
    null
  );
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);

  useEffect(() => {
    if (!visible || !record) {
      setTextPreview(null);
      return;
    }

    if (!isPlainTextRecord(record) || Platform.OS === 'web') {
      setTextPreview(null);
      return;
    }

    let cancelled = false;
    setLoadingText(true);
    (async () => {
      try {
        const uri = await onResolveLocalUri(record);
        const content = await new File(uri).text();
        if (!cancelled) setTextPreview(content);
      } catch {
        if (!cancelled) setTextPreview(null);
      } finally {
        if (!cancelled) setLoadingText(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [onResolveLocalUri, record, visible]);

  if (!record) return null;

  const kindMeta = FILE_KIND_META[record.fileKind];
  const categoryMeta = getCategoryMeta(record.category);
  const imageUri = record.localUri || record.thumbnailUrl;

  const handleOpenNative = async () => {
    setBusyAction('open');
    try {
      if (Platform.OS === 'web') {
        const target = record.webViewLink || record.localUri || record.thumbnailUrl;
        if (target) {
          await WebBrowser.openBrowserAsync(target);
        }
        return;
      }

      const localUri = await onResolveLocalUri(record);
      const localFile = new File(localUri);
      const canPreview = await localFile
        .canPreview({ mimeType: record.mimeType })
        .catch(() => false);

      if (canPreview) {
        await localFile.preview({
          mimeType: record.mimeType,
          title: record.title,
        });
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localUri, {
          mimeType: record.mimeType,
          dialogTitle: record.title,
        });
        return;
      }

      if (record.webViewLink) {
        await WebBrowser.openBrowserAsync(record.webViewLink);
        return;
      }

      Alert.alert(
        'No Viewer Found',
        'No installed app on this device can open this file type directly.'
      );
    } catch (err) {
      Alert.alert(
        'Unable to Open',
        err instanceof Error ? err.message : 'Could not open this document.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    setBusyAction('share');
    try {
      const localUri = await onResolveLocalUri(record);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localUri, {
          mimeType: record.mimeType,
          dialogTitle: `Share ${record.title}`,
        });
      } else if (record.webViewLink) {
        await WebBrowser.openBrowserAsync(record.webViewLink);
      } else {
        Alert.alert('Sharing Unavailable', 'Sharing is not supported here.');
      }
    } catch (err) {
      Alert.alert(
        'Share Failed',
        err instanceof Error ? err.message : 'Unable to share file.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete Health Record',
      `Remove "${record.title}" from this family member’s folder?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyAction('delete');
              try {
                await onDelete(record);
                onClose();
              } catch (err) {
                Alert.alert(
                  'Delete Failed',
                  err instanceof Error ? err.message : 'Please try again.'
                );
              } finally {
                setBusyAction(null);
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.topTitleWrap}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {record.title}
            </Text>
            <Text style={styles.topSub} numberOfLines={1}>
              {record.fileName}
            </Text>
          </View>
          <Pressable
            onPress={confirmDelete}
            style={styles.iconBtn}
            disabled={busyAction !== null}
            hitSlop={8}
          >
            <Ionicons name="trash-outline" size={20} color="#FCA5A5" />
          </Pressable>
        </View>

        <View style={styles.previewArea}>
          {record.fileKind === 'image' && imageUri ? (
            <Image
              source={
                mediaHeaders && !record.localUri
                  ? { uri: imageUri, headers: mediaHeaders }
                  : { uri: imageUri }
              }
              style={styles.fullImage}
              contentFit="contain"
              transition={200}
            />
          ) : loadingText ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={COLORS.primarySoft} size="large" />
              <Text style={styles.loadingText}>Loading document preview…</Text>
            </View>
          ) : textPreview !== null ? (
            <ScrollView
              style={styles.textReader}
              contentContainerStyle={styles.textReaderContent}
            >
              <Text style={styles.textReaderBody}>{textPreview}</Text>
            </ScrollView>
          ) : (
            <View style={styles.docHeroCard}>
              <View style={[styles.docHeroIcon, { backgroundColor: kindMeta.bg }]}>
                <Ionicons
                  name={kindMeta.icon as keyof typeof Ionicons.glyphMap}
                  size={48}
                  color={kindMeta.color}
                />
              </View>
              <Text style={styles.docHeroTitle}>{record.title}</Text>
              <Text style={styles.docHeroSubtitle}>
                {kindMeta.label} Document
                {record.sizeBytes > 0
                  ? `  •  ${formatBytes(record.sizeBytes)}`
                  : ''}
              </Text>
              <Text style={styles.docHeroHint}>
                Tap “Open Document” below to view this {kindMeta.label} in your
                Android PDF / Office viewer.
              </Text>
              <Pressable
                onPress={() => void handleOpenNative()}
                style={styles.heroOpenBtn}
                disabled={busyAction !== null}
              >
                {busyAction === 'open' ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="open-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.heroOpenText}>Open Document</Text>
                  </>
                )}
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.bottomPanel}>
          <View style={styles.badgesRow}>
            <View style={[styles.catBadge, { backgroundColor: categoryMeta.bg }]}>
              <Ionicons
                name={categoryMeta.icon as keyof typeof Ionicons.glyphMap}
                size={13}
                color={categoryMeta.color}
              />
              <Text style={[styles.catText, { color: categoryMeta.color }]}>
                {categoryMeta.label}
              </Text>
            </View>
            <Text style={styles.metaText}>
              {formatDisplayDate(record.recordDate)}
            </Text>
            {record.sizeBytes > 0 ? (
              <Text style={styles.metaText}>
                • {formatBytes(record.sizeBytes)}
              </Text>
            ) : null}
          </View>

          {record.notes ? (
            <Text style={styles.notes} numberOfLines={3}>
              {record.notes}
            </Text>
          ) : null}

          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => void handleOpenNative()}
              style={[styles.actionBtn, styles.actionPrimary]}
              disabled={busyAction !== null}
            >
              {busyAction === 'open' ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.actionPrimaryText}>Open Externally</Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={() => void handleShare()}
              style={[styles.actionBtn, styles.actionSecondary]}
              disabled={busyAction !== null}
            >
              {busyAction === 'share' ? (
                <ActivityIndicator color={COLORS.navy} size="small" />
              ) : (
                <>
                  <Ionicons
                    name="share-social-outline"
                    size={18}
                    color={COLORS.navy}
                  />
                  <Text style={styles.actionSecondaryText}>Share / Save</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1324',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleWrap: {
    flex: 1,
    gap: 2,
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  topSub: {
    color: '#94A3B8',
    fontSize: 12,
  },
  previewArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  centerBox: {
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#CBD5E1',
    fontSize: 14,
  },
  textReader: {
    width: '100%',
    maxHeight: '94%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  textReaderContent: {
    padding: 20,
  },
  textReaderBody: {
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.textPrimary,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  docHeroCard: {
    width: '100%',
    backgroundColor: '#131F38',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  docHeroIcon: {
    width: 88,
    height: 88,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  docHeroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  docHeroSubtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  docHeroHint: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  heroOpenBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  heroOpenText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  bottomPanel: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 10,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  notes: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionPrimary: {
    backgroundColor: COLORS.primary,
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  actionSecondary: {
    backgroundColor: COLORS.surfaceMuted,
  },
  actionSecondaryText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '700',
  },
});
