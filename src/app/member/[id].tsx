import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddMemberModal } from '@/components/AddMemberModal';
import {
  AddRecordModal,
  type PrefillVisitTarget,
} from '@/components/AddRecordModal';
import { MemberAvatar } from '@/components/MemberAvatar';
import { RecordCard } from '@/components/RecordCard';
import { RecordViewerModal } from '@/components/RecordViewerModal';
import { VisitSectionCard } from '@/components/VisitSectionCard';
import { useVault } from '@/context/VaultContext';
import { COLORS, RECORD_CATEGORIES } from '@/theme/tokens';
import type { HealthRecord, RecordCategory, VisitSection } from '@/types/vault';
import { groupRecordsByVisitSection } from '@/utils/format';

type SubfolderViewMode = 'visits' | 'list' | 'grid';

export default function MemberSubfolderScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const memberId =
    typeof params.id === 'string' ? decodeURIComponent(params.id) : '';

  const {
    mode,
    oauthConfig,
    members,
    recordsByMember,
    loadingMemberRecords,
    uploadStatus,
    loadMemberRecords,
    editMember,
    removeMember,
    uploadRecordsBatch,
    removeRecord,
    resolveLocalFileUri,
    getMediaHeaders,
  } = useVault();

  const member = useMemo(
    () => members.find((m) => m.id === memberId),
    [memberId, members]
  );

  const [selectedCategory, setSelectedCategory] = useState<
    'all' | RecordCategory
  >('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<SubfolderViewMode>('visits');
  const [addRecordOpen, setAddRecordOpen] = useState(false);
  const [prefillVisit, setPrefillVisit] = useState<PrefillVisitTarget | null>(
    null
  );
  const [editMemberOpen, setEditMemberOpen] = useState(false);
  const [activeRecord, setActiveRecord] = useState<HealthRecord | null>(null);

  useEffect(() => {
    if (member) {
      void loadMemberRecords(member);
    }
  }, [member?.id]);

  const records = member ? recordsByMember[member.id] ?? [] : [];
  const loading = member ? Boolean(loadingMemberRecords[member.id]) : false;
  const mediaHeaders = getMediaHeaders();

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        (r.visitTitle ?? '').toLowerCase().includes(q) ||
        (r.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [records, search, selectedCategory]);

  const visitSections = useMemo(
    () => groupRecordsByVisitSection(filteredRecords),
    [filteredRecords]
  );

  if (!member) {
    return (
      <SafeAreaView style={styles.notFoundWrap}>
        <Ionicons
          name="folder-open-outline"
          size={48}
          color={COLORS.textMuted}
        />
        <Text style={styles.notFoundTitle}>Family subfolder not found</Text>
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Back to Family</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const accent = member.colorAccent || COLORS.primary;

  const openNewUpload = (visit?: VisitSection) => {
    if (visit) {
      setPrefillVisit({
        title: visit.title,
        date: visit.date,
        visitFolderId: visit.visitFolderId,
      });
    } else {
      setPrefillVisit(null);
    }
    setAddRecordOpen(true);
  };

  const confirmDeleteMember = () => {
    Alert.alert(
      'Remove Family Subfolder',
      `Move "${member.name}" and all their records to trash?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await removeMember(member);
              router.back();
            })();
          },
        },
      ]
    );
  };

  const cycleViewMode = () => {
    setViewMode((prev) =>
      prev === 'visits' ? 'list' : prev === 'list' ? 'grid' : 'visits'
    );
  };

  const viewModeIcon: keyof typeof Ionicons.glyphMap =
    viewMode === 'visits'
      ? 'albums-outline'
      : viewMode === 'list'
      ? 'list-outline'
      : 'grid-outline';

  return (
    <View style={styles.root}>
      <View style={[styles.hero, { backgroundColor: accent }]}>
        <SafeAreaView edges={['top']}>
          <View style={styles.navBar}>
            <Pressable
              onPress={() => router.back()}
              style={styles.navIconBtn}
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>

            <View style={styles.folderBreadcrumb}>
              <Ionicons
                name={mode === 'google_drive' ? 'logo-google' : 'folder-open'}
                size={13}
                color="#FFFFFF"
              />
              <Text style={styles.breadcrumbText} numberOfLines={1}>
                {mode === 'google_drive'
                  ? `${oauthConfig.rootFolderName} / ${member.name}`
                  : `Local Folder / ${member.name}`}
              </Text>
            </View>

            <View style={styles.navActions}>
              <Pressable
                onPress={() => setEditMemberOpen(true)}
                style={styles.navIconBtn}
                hitSlop={8}
              >
                <Ionicons name="create-outline" size={19} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={confirmDeleteMember}
                style={styles.navIconBtn}
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={19} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View style={styles.profileRow}>
            <MemberAvatar
              name={member.name}
              photoUri={member.photoUri}
              headers={mediaHeaders}
              accentColor="#FFFFFF"
              size={74}
              rounded={22}
            />
            <View style={styles.profileInfo}>
              <Text style={styles.memberName} numberOfLines={1}>
                {member.name}
              </Text>
              <View style={styles.badgesRow}>
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>{member.relation}</Text>
                </View>
                {member.bloodGroup ? (
                  <View style={styles.heroBadge}>
                    <Ionicons name="water" size={12} color="#FECACA" />
                    <Text style={styles.heroBadgeText}>
                      {member.bloodGroup}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>
                    {records.length} {records.length === 1 ? 'file' : 'files'}
                  </Text>
                </View>
              </View>
              {member.notes ? (
                <Text style={styles.memberNotes} numberOfLines={2}>
                  {member.notes}
                </Text>
              ) : null}
            </View>
          </View>
        </SafeAreaView>
      </View>

      <View style={styles.controlsBar}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={17} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search checkup, X-ray, lab, PDF…"
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={17}
                  color={COLORS.textMuted}
                />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={cycleViewMode}
            style={styles.viewToggle}
            accessibilityLabel="Switch between visits, list, and grid view"
          >
            <Ionicons name={viewModeIcon} size={19} color={COLORS.navy} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <Pressable
            onPress={() => setSelectedCategory('all')}
            style={[
              styles.catChip,
              selectedCategory === 'all' && {
                backgroundColor: accent,
                borderColor: accent,
              },
            ]}
          >
            <Text
              style={[
                styles.catChipText,
                selectedCategory === 'all' && styles.catChipTextActive,
              ]}
            >
              All ({records.length})
            </Text>
          </Pressable>

          {RECORD_CATEGORIES.map((cat) => {
            const selected = selectedCategory === cat.key;
            const count = records.filter((r) => r.category === cat.key).length;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setSelectedCategory(cat.key)}
                style={[
                  styles.catChip,
                  selected && {
                    backgroundColor: cat.color,
                    borderColor: cat.color,
                  },
                ]}
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={14}
                  color={selected ? '#FFFFFF' : cat.color}
                />
                <Text
                  style={[
                    styles.catChipText,
                    selected && styles.catChipTextActive,
                  ]}
                >
                  {cat.label}
                  {count > 0 ? ` (${count})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {viewMode === 'visits' ? (
        <FlatList
          key="visits"
          data={visitSections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => void loadMemberRecords(member)}
              tintColor={accent}
              colors={[accent]}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.listItemWrap}>
              <VisitSectionCard
                section={item}
                accentColor={accent}
                headers={mediaHeaders}
                onPressRecord={setActiveRecord}
                onAddMoreToVisit={(sec) => openNewUpload(sec)}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: `${accent}18` },
                ]}
              >
                <Ionicons
                  name="document-attach-outline"
                  size={34}
                  color={accent}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {selectedCategory !== 'all' || search
                  ? 'No matching records'
                  : `No records in ${member.name}’s folder yet`}
              </Text>
              <Text style={styles.emptyBody}>
                Add a hospital checkup or visit to store multiple X-rays, lab
                PDFs, prescriptions, and bills together under one date.
              </Text>
              <Pressable
                onPress={() => openNewUpload()}
                style={[styles.emptyBtn, { backgroundColor: accent }]}
              >
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Add Records / Visit</Text>
              </Pressable>
            </View>
          }
        />
      ) : (
        <FlatList
          key={viewMode}
          data={filteredRecords}
          numColumns={viewMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => void loadMemberRecords(member)}
              tintColor={accent}
              colors={[accent]}
            />
          }
          renderItem={({ item, index }) =>
            viewMode === 'grid' ? (
              <View
                style={[
                  styles.gridCol,
                  index % 2 === 0 ? styles.gridLeft : styles.gridRight,
                ]}
              >
                <RecordCard
                  record={item}
                  headers={mediaHeaders}
                  viewMode="grid"
                  onPress={() => setActiveRecord(item)}
                />
              </View>
            ) : (
              <View style={styles.listItemWrap}>
                <RecordCard
                  record={item}
                  headers={mediaHeaders}
                  viewMode="list"
                  onPress={() => setActiveRecord(item)}
                />
              </View>
            )
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: `${accent}18` },
                ]}
              >
                <Ionicons
                  name="document-attach-outline"
                  size={34}
                  color={accent}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {selectedCategory !== 'all' || search
                  ? 'No matching records'
                  : `No records in ${member.name}’s folder yet`}
              </Text>
              <Text style={styles.emptyBody}>
                Tap “Add Records” below to capture prescriptions, upload lab
                PDFs, or attach multiple hospital documents at once.
              </Text>
              <Pressable
                onPress={() => openNewUpload()}
                style={[styles.emptyBtn, { backgroundColor: accent }]}
              >
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Add First Record</Text>
              </Pressable>
            </View>
          }
        />
      )}

      <Pressable
        onPress={() => openNewUpload()}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: accent },
          pressed && styles.fabPressed,
        ]}
      >
        <Ionicons name="add" size={22} color="#FFFFFF" />
        <Text style={styles.fabText}>Add Records</Text>
      </Pressable>

      <AddRecordModal
        visible={addRecordOpen}
        memberName={member.name}
        uploadStatus={uploadStatus}
        prefillVisit={prefillVisit}
        onClose={() => setAddRecordOpen(false)}
        onUploadBatch={async (inputs) => {
          await uploadRecordsBatch(member, inputs);
        }}
      />

      <AddMemberModal
        visible={editMemberOpen}
        editingMember={member}
        mediaHeaders={mediaHeaders}
        onClose={() => setEditMemberOpen(false)}
        onSubmit={async (updates, photoUri) => {
          await editMember(member, updates, photoUri);
        }}
      />

      <RecordViewerModal
        visible={activeRecord !== null}
        record={activeRecord}
        mediaHeaders={mediaHeaders}
        onClose={() => setActiveRecord(null)}
        onResolveLocalUri={resolveLocalFileUri}
        onDelete={removeRecord}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 5,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    gap: 10,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderBreadcrumb: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  breadcrumbText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  navActions: {
    flexDirection: 'row',
    gap: 8,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  profileInfo: {
    flex: 1,
    gap: 6,
  },
  memberName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  memberNotes: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    lineHeight: 17,
  },
  controlsBar: {
    paddingTop: 12,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  viewToggle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 100,
  },
  listItemWrap: {
    marginBottom: 12,
  },
  gridCol: {
    flex: 0.5,
    marginBottom: 12,
  },
  gridLeft: {
    paddingRight: 6,
  },
  gridRight: {
    paddingLeft: 6,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 7,
  },
  fabPressed: {
    transform: [{ scale: 0.96 }],
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  notFoundWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  backFallbackBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  backFallbackText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
