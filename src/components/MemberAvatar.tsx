import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/theme/tokens';
import { getInitials } from '@/utils/format';

interface MemberAvatarProps {
  name: string;
  photoUri?: string;
  headers?: Record<string, string>;
  accentColor?: string;
  size?: number;
  rounded?: number;
  showCameraBadge?: boolean;
}

export function MemberAvatar({
  name,
  photoUri,
  headers,
  accentColor = COLORS.primary,
  size = 76,
  rounded,
  showCameraBadge = false,
}: MemberAvatarProps) {
  const radius = rounded ?? size / 2;
  const initials = getInitials(name);

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: `${accentColor}40`,
          backgroundColor: `${accentColor}16`,
        },
      ]}
    >
      {photoUri ? (
        <Image
          source={headers ? { uri: photoUri, headers } : { uri: photoUri }}
          style={{
            width: size - 4,
            height: size - 4,
            borderRadius: Math.max(4, radius - 2),
          }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size - 4,
              height: size - 4,
              borderRadius: Math.max(4, radius - 2),
              backgroundColor: `${accentColor}20`,
            },
          ]}
        >
          <Text
            style={[
              styles.initials,
              {
                color: accentColor,
                fontSize: Math.max(16, Math.round(size * 0.34)),
              },
            ]}
          >
            {initials}
          </Text>
        </View>
      )}

      {showCameraBadge ? (
        <View style={[styles.cameraBadge, { backgroundColor: accentColor }]}>
          <Ionicons name="camera" size={14} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
