import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddMemberModal } from '@/components/AddMemberModal';
import { MemberCard } from '@/components/MemberCard';
import { useVault } from '@/context/VaultContext';
import { COLORS } from '@/theme/tokens';
import type { FamilyMember } from '@/types/vault';

export default function HomeScreen() {
  const {
    mode,
    authSession,
    oauthConfig,
    members,
    loadingMembers,
    errorMessage,
    clearError,
    refreshMembers,
    addMember,
    getMediaHeaders,
  } = useVault();

  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.relation.toLowerCase().includes(q) ||
        (m.bloodGroup ?? '').toLowerCase().includes(q)
    );
  }, [members, search]);

  const totalRecords = useMemo(
    () => members.reduce((sum, m) => sum + m.recordCount, 0),
    [members]
  );

  const mediaHeaders = getMediaHeaders();

  const renderMemberItem = ({
    item,
    index,
  }: {
    item: FamilyMember;
    index: number;
  }) => {
    const isLeft = index % 2 === 0;
    return (
      <View style={[styles.gridItem, isLeft ? styles.gridLeft : styles.gridRight]}>
        <MemberCard
          member={item}
          headers={mediaHeaders}
          onPress={() => router.push(`/member/${encodeURIComponent(item.id)}`)}
        />
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.heroHeader}>
        <SafeAreaView edges={['top']}>
          <View style={styles.headerTopRow}>
            <View style={styles.brandRow}>
              <View style={styles.brandIcon}>
                <Ionicons name="heart-half" size={22} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.appTitle}>Family Health Vault</Text>
                <Text style={styles.appSubtitle}>
                  {mode === 'google_drive' && authSession
                    ? `Drive • ${authSession.email}`
                    : 'Local Preview Mode (Tap Drive to sync)'}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push('/settings')}
              style={styles.settingsBtn}
              hitSlop={8}
              accessibilityLabel="Open Drive and Vault Settings"
            >
              <Ionicons name="settings-outline" size={21} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.statsBar}>
            <View style={styles.statPill}>
              <Ionicons name="people" size={15} color="#CCFBF1" />
              <Text style={styles.statText}>
                {members.length} {members.length === 1 ? 'Member' : 'Members'}
              </Text>
            </View>
            <View style={styles.statPill}>
              <Ionicons name="folder-open" size={15} color="#CCFBF1" />
              <Text style={styles.statText}>
                {totalRecords} {totalRecords === 1 ? 'Record' : 'Records'}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/settings')}
              style={[
                styles.driveStatusChip,
                mode === 'google_drive'
                  ? styles.driveChipConnected
                  : styles.driveChipPrompt,
              ]}
            >
              <Ionicons
                name={
                  mode === 'google_drive'
                    ? 'cloud-done-outline'
                    : 'logo-google'
                }
                size={14}
                color={mode === 'google_drive' ? '#065F46' : '#0F172A'}
              />
              <Text
                style={[
                  styles.driveStatusText,
                  mode === 'google_drive'
                    ? { color: '#065F46' }
                    : { color: '#0F172A' },
                ]}
              >
                {mode === 'google_drive' ? 'Drive Synced' : 'Connect Drive'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search family member, relation, blood group…"
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={COLORS.textMuted}
                />
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
          <Text style={styles.errorText} numberOfLines={2}>
            {errorMessage}
          </Text>
          <Pressable onPress={clearError} hitSlop={8}>
            <Ionicons name="close" size={18} color={COLORS.danger} />
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={filteredMembers}
        keyExtractor={(item) => item.id}
        numColumns={2}
        renderItem={renderMemberItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loadingMembers}
            onRefresh={() => void refreshMembers()}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Family Folders</Text>
              <Text style={styles.sectionSub}>
                {mode === 'google_drive'
                  ? `Google Drive / ${oauthConfig.rootFolderName}`
                  : 'Tap any person’s photo to open their health folder'}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="people-outline"
                size={36}
                color={COLORS.primary}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {search ? 'No matching family member' : 'Add Your First Family Member'}
            </Text>
            <Text style={styles.emptyBody}>
              {search
                ? 'Try clearing your search filter.'
                : 'Add a person’s name and photo to create their dedicated subfolder for prescriptions, lab reports, PDFs, and scans.'}
            </Text>
            {!search ? (
              <Pressable
                onPress={() => setAddModalOpen(true)}
                style={styles.emptyBtn}
              >
                <Ionicons name="person-add" size={18} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Add Family Member</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />

      <Pressable
        onPress={() => setAddModalOpen(true)}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityLabel="Add Family Member"
      >
        <Ionicons name="person-add" size={20} color="#FFFFFF" />
        <Text style={styles.fabText}>Add Member</Text>
      </Pressable>

      <AddMemberModal
        visible={addModalOpen}
        mediaHeaders={mediaHeaders}
        onClose={() => setAddModalOpen(false)}
        onSubmit={async (input, photoUri) => {
          await addMember(input, photoUri);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  heroHeader: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingBottom: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  appSubtitle: {
    color: '#CCFBF1',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    flexWrap: 'wrap',
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  driveStatusChip: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  driveChipConnected: {
    backgroundColor: '#A7F3D0',
  },
  driveChipPrompt: {
    backgroundColor: '#FFFFFF',
  },
  driveStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchWrap: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#991B1B',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 104,
  },
  sectionHeader: {
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  gridItem: {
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
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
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
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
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
    gap: 8,
    backgroundColor: COLORS.navy,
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
});
