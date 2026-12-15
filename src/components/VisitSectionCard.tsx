import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FILE_KIND_META, getCategoryMeta } from '@/theme/tokens';
import type { HealthRecord, VisitSection } from '@/types/vault';
import { formatBytes, formatDisplayDate } from '@/utils/format';

interface VisitSectionCardProps {
  section: VisitSection;
  accentColor: string;
  headers?: Record<string, string>;
  onPressRecord: (record: HealthRecord) => void;
  onAddMoreToVisit: (section: VisitSection) => void;
}

export function VisitSectionCard({
  section,
  accentColor,
  headers,
  onPressRecord,
  onAddMoreToVisit,
}: VisitSectionCardProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.header}
      >
        <View style={[styles.dateBadge, { backgroundColor: `${accentColor}16` }]}>
          <Ionicons name="calendar-outline" size={14} color={accentColor} />
          <Text style={[styles.dateText, { color: accentColor }]}>
            {formatDisplayDate(section.date)}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Text style={styles.countText}>
            {section.records.length}{' '}
            {section.records.length === 1 ? 'file' : 'files'}
            {section.totalSizeBytes > 0
              ? ` • ${formatBytes(section.totalSizeBytes)}`
              : ''}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.textMuted}
          />
        </View>
      </Pressable>

      <View style={styles.titleRow}>
        <Text style={styles.sectionTitle} numberOfLines={2}>
          {section.title}
        </Text>
        <Pressable
          onPress={() => onAddMoreToVisit(section)}
          style={[styles.addMoreBtn, { borderColor: `${accentColor}40` }]}
          hitSlop={6}
        >
          <Ionicons name="add" size={15} color={accentColor} />
          <Text style={[styles.addMoreText, { color: accentColor }]}>
            Add files
          </Text>
        </Pressable>
      </View>

      <View style={styles.categorySummaryRow}>
        {section.categories.map((catKey) => {
          const cat = getCategoryMeta(catKey);
          return (
            <View
              key={catKey}
              style={[styles.catPill, { backgroundColor: cat.bg }]}
            >
              <Ionicons
                name={cat.icon as keyof typeof Ionicons.glyphMap}
                size={11}
                color={cat.color}
              />
              <Text style={[styles.catPillText, { color: cat.color }]}>
                {cat.shortLabel}
              </Text>
            </View>
          );
        })}
      </View>

      {expanded ? (
        <View style={styles.filesList}>
          {section.records.map((record) => {
            const kindMeta = FILE_KIND_META[record.fileKind];
            const catMeta = getCategoryMeta(record.category);
            const previewUri = record.localUri || record.thumbnailUrl;
            const isImg = Boolean(previewUri && record.fileKind === 'image');

            return (
              <Pressable
                key={record.id}
                onPress={() => onPressRecord(record)}
                style={({ pressed }) => [
                  styles.fileRow,
                  pressed && styles.fileRowPressed,
                ]}
              >
                <View
                  style={[styles.fileThumb, { backgroundColor: kindMeta.bg }]}
                >
                  {isImg ? (
                    <Image
                      source={
                        headers && !record.localUri
                          ? { uri: previewUri!, headers }
                          : { uri: previewUri! }
                      }
                      style={styles.fileImg}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.fileKindWrap}>
                      <Ionicons
                        name={kindMeta.icon as keyof typeof Ionicons.glyphMap}
                        size={18}
                        color={kindMeta.color}
                      />
                      <Text
                        style={[styles.fileKindLabel, { color: kindMeta.color }]}
                      >
                        {kindMeta.label}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.fileInfo}>
                  <Text style={styles.fileTitle} numberOfLines={1}>
                    {record.title}
                  </Text>
                  <View style={styles.fileMetaRow}>
                    <Text style={[styles.fileCat, { color: catMeta.color }]}>
                      {catMeta.label}
                    </Text>
                    {record.sizeBytes > 0 ? (
                      <Text style={styles.fileSize}>
                        • {formatBytes(record.sizeBytes)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Ionicons
                  name="open-outline"
                  size={17}
                  color={COLORS.textMuted}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: COLORS.background,
  },
  addMoreText: {
    fontSize: 12,
    fontWeight: '700',
  },
  categorySummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  filesList: {
    gap: 8,
    marginTop: 2,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 8,
  },
  fileRowPressed: {
    opacity: 0.85,
  },
  fileThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileImg: {
    width: '100%',
    height: '100%',
  },
  fileKindWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileKindLabel: {
    fontSize: 9,
    fontWeight: '800',
  },
  fileInfo: {
    flex: 1,
    gap: 2,
  },
  fileTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  fileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fileCat: {
    fontSize: 11,
    fontWeight: '700',
  },
  fileSize: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
