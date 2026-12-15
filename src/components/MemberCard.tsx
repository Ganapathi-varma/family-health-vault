import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/theme/tokens';
import type { FamilyMember } from '@/types/vault';
import { getInitials } from '@/utils/format';

interface MemberCardProps {
  member: FamilyMember;
  headers?: Record<string, string>;
  onPress: () => void;
}

export function MemberCard({ member, headers, onPress }: MemberCardProps) {
  const accent = member.colorAccent || COLORS.primary;
  const initials = getInitials(member.name);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Open ${member.name}'s health folder`}
    >
      <View
        style={[
          styles.photoArea,
          { backgroundColor: `${accent}14` },
        ]}
      >
        {member.photoUri ? (
          <Image
            source={
              headers
                ? { uri: member.photoUri, headers }
                : { uri: member.photoUri }
            }
            style={styles.photo}
            contentFit="cover"
            transition={250}
          />
        ) : (
          <View style={styles.avatarFallback}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: `${accent}24`, borderColor: `${accent}55` },
              ]}
            >
              <Text style={[styles.initials, { color: accent }]}>
                {initials}
              </Text>
            </View>
            <Text style={styles.tapHint}>Tap photo to open</Text>
          </View>
        )}

        <View style={styles.topOverlay}>
          {member.bloodGroup ? (
            <View style={styles.bloodBadge}>
              <Ionicons name="water" size={11} color="#DC2626" />
              <Text style={styles.bloodText}>{member.bloodGroup}</Text>
            </View>
          ) : (
            <View />
          )}

          <View style={styles.folderPill}>
            <Ionicons name="folder-open" size={12} color={accent} />
            <Text style={[styles.countText, { color: COLORS.navy }]}>
              {member.recordCount}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {member.name}
        </Text>
        <View style={styles.metaRow}>
          <View
            style={[styles.relationPill, { backgroundColor: `${accent}16` }]}
          >
            <Text style={[styles.relationText, { color: accent }]} numberOfLines={1}>
              {member.relation}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={COLORS.textMuted}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.94,
  },
  photoArea: {
    height: 148,
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontSize: 24,
    fontWeight: '800',
  },
  tapHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  topOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bloodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  bloodText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  folderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 6,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  relationPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: '82%',
  },
  relationText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
