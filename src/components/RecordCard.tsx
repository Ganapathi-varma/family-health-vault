import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FILE_KIND_META, getCategoryMeta } from '@/theme/tokens';
import type { HealthRecord } from '@/types/vault';
import { formatBytes, formatDisplayDate } from '@/utils/format';

interface RecordCardProps {
  record: HealthRecord;
  headers?: Record<string, string>;
  viewMode?: 'list' | 'grid';
  onPress: () => void;
}

export function RecordCard({
  record,
  headers,
  viewMode = 'list',
  onPress,
}: RecordCardProps) {
  const kindMeta = FILE_KIND_META[record.fileKind];
  const categoryMeta = getCategoryMeta(record.category);
  const previewUri = record.localUri || record.thumbnailUrl;
  const showImagePreview = Boolean(previewUri && record.fileKind === 'image');

  if (viewMode === 'grid') {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.gridCard,
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.gridThumbWrap, { backgroundColor: kindMeta.bg }]}>
          {showImagePreview ? (
            <Image
              source={
                headers && !record.localUri
                  ? { uri: previewUri!, headers }
                  : { uri: previewUri! }
              }
              style={styles.gridThumb}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.gridDocIconWrap}>
              <Ionicons
                name={kindMeta.icon as keyof typeof Ionicons.glyphMap}
                size={34}
                color={kindMeta.color}
              />
              <View
                style={[styles.kindPill, { backgroundColor: kindMeta.color }]}
              >
                <Text style={styles.kindPillText}>{kindMeta.label}</Text>
              </View>
            </View>
          )}
        </View>
        <View style={styles.gridBody}>
          <Text style={styles.title} numberOfLines={2}>
            {record.title}
          </Text>
          <View style={styles.gridFooter}>
            <View
              style={[styles.catBadge, { backgroundColor: categoryMeta.bg }]}
            >
              <Text style={[styles.catText, { color: categoryMeta.color }]}>
                {categoryMeta.shortLabel}
              </Text>
            </View>
            <Text style={styles.dateSmall}>
              {formatDisplayDate(record.recordDate)}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.listCard, pressed && styles.pressed]}
    >
      <View style={[styles.listThumbWrap, { backgroundColor: kindMeta.bg }]}>
        {showImagePreview ? (
          <Image
            source={
              headers && !record.localUri
                ? { uri: previewUri!, headers }
                : { uri: previewUri! }
            }
            style={styles.listThumb}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={styles.listDocCenter}>
            <Ionicons
              name={kindMeta.icon as keyof typeof Ionicons.glyphMap}
              size={24}
              color={kindMeta.color}
            />
            <Text style={[styles.listKindLabel, { color: kindMeta.color }]}>
              {kindMeta.label}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.listContent}>
        <Text style={styles.title} numberOfLines={1}>
          {record.title}
        </Text>
        <View style={styles.metaLine}>
          <View style={[styles.catBadge, { backgroundColor: categoryMeta.bg }]}>
            <Text style={[styles.catText, { color: categoryMeta.color }]}>
              {categoryMeta.label}
            </Text>
          </View>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.metaText}>
            {formatDisplayDate(record.recordDate)}
          </Text>
        </View>
        <Text style={styles.fileMeta} numberOfLines={1}>
          {record.fileName}
          {record.sizeBytes > 0 ? `  •  ${formatBytes(record.sizeBytes)}` : ''}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  listThumbWrap: {
    width: 56,
    height: 56,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listThumb: {
    width: '100%',
    height: '100%',
  },
  listDocCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  listKindLabel: {
    fontSize: 10,
    fontWeight: '800',
  },
  listContent: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaDot: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  fileMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  gridCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  gridThumbWrap: {
    height: 116,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridThumb: {
    width: '100%',
    height: '100%',
  },
  gridDocIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  kindPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  kindPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  gridBody: {
    padding: 10,
    gap: 8,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dateSmall: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
});
