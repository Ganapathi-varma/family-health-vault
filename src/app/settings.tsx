import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useVault } from '@/context/VaultContext';
import { buildGoogleRedirectUri } from '@/services/googleAuth';
import { COLORS } from '@/theme/tokens';

export default function SettingsScreen() {
  const {
    mode,
    authSession,
    oauthConfig,
    biometricEnabled,
    updateOAuthConfig,
    connectGoogleDrive,
    disconnectGoogleDrive,
    switchStorageMode,
    toggleBiometricLock,
    clearDownloadedCache,
  } = useVault();

  const [androidClientId, setAndroidClientId] = useState(
    oauthConfig.androidClientId
  );
  const [webClientId, setWebClientId] = useState(oauthConfig.webClientId);
  const [rootFolderName, setRootFolderName] = useState(
    oauthConfig.rootFolderName
  );
  const [connecting, setConnecting] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setAndroidClientId(oauthConfig.androidClientId);
    setWebClientId(oauthConfig.webClientId);
    setRootFolderName(oauthConfig.rootFolderName);
  }, [oauthConfig]);

  const redirectUri = buildGoogleRedirectUri();

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await updateOAuthConfig({
        ...oauthConfig,
        androidClientId,
        webClientId,
        rootFolderName,
      });
      Alert.alert('Saved', 'Google Drive OAuth settings updated.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConnectDrive = async () => {
    setConnecting(true);
    try {
      await updateOAuthConfig({
        ...oauthConfig,
        androidClientId,
        webClientId,
        rootFolderName,
      });
      await connectGoogleDrive();
      Alert.alert(
        'Google Drive Connected',
        'Your family health folders will now sync directly with Google Drive.'
      );
      router.back();
    } catch (err) {
      Alert.alert(
        'Google Sign-In',
        err instanceof Error ? err.message : 'Unable to connect Google Drive.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleBiometricChange = async (value: boolean) => {
    try {
      await toggleBiometricLock(value);
    } catch (err) {
      Alert.alert(
        'Biometric Lock',
        err instanceof Error ? err.message : 'Could not update lock setting.'
      );
    }
  };

  const handleClearCache = async () => {
    await clearDownloadedCache();
    Alert.alert('Cache Cleared', 'Downloaded temporary previews were removed.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Drive & Vault Settings</Text>
        <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={8}>
          <Ionicons name="close" size={22} color={COLORS.navy} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="logo-google" size={22} color="#16A34A" />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardTitle}>Google Drive Storage</Text>
              <Text style={styles.cardSub}>
                {authSession
                  ? `Signed in as ${authSession.email}`
                  : 'Zero database — stores folders in your own Google Drive'}
              </Text>
            </View>
          </View>

          {authSession ? (
            <View style={styles.connectedBox}>
              <View style={styles.modeButtons}>
                <Pressable
                  onPress={() => void switchStorageMode('google_drive')}
                  style={[
                    styles.modePill,
                    mode === 'google_drive' && styles.modePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      mode === 'google_drive' && styles.modePillTextActive,
                    ]}
                  >
                    Google Drive Active
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void switchStorageMode('local_demo')}
                  style={[
                    styles.modePill,
                    mode === 'local_demo' && styles.modePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      mode === 'local_demo' && styles.modePillTextActive,
                    ]}
                  >
                    Local Preview
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => void disconnectGoogleDrive()}
                style={styles.disconnectBtn}
              >
                <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
                <Text style={styles.disconnectText}>Disconnect Google Account</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => void handleConnectDrive()}
              style={styles.connectBtn}
              disabled={connecting}
            >
              {connecting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.connectBtnText}>
                    Allow Google Drive Access
                  </Text>
                </>
              )}
            </Pressable>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Google Cloud OAuth Setup</Text>
          <Text style={styles.helperText}>
            Paste your Google Cloud OAuth Client ID below so this app can ask
            permission to create and read your “{rootFolderName || 'Family Health Records'}”
            folder using the privacy-safe <Text style={styles.mono}>drive.file</Text> scope.
          </Text>

          <Text style={styles.label}>Android OAuth Client ID</Text>
          <TextInput
            value={androidClientId}
            onChangeText={setAndroidClientId}
            placeholder="xxxx.apps.googleusercontent.com"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <Text style={styles.label}>Web OAuth Client ID (Optional / Expo Go)</Text>
          <TextInput
            value={webClientId}
            onChangeText={setWebClientId}
            placeholder="xxxx.apps.googleusercontent.com"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <Text style={styles.label}>Root Folder Name in Google Drive</Text>
          <TextInput
            value={rootFolderName}
            onChangeText={setRootFolderName}
            placeholder="Family Health Records"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />

          <Pressable
            onPress={() => void handleSaveConfig()}
            style={styles.saveConfigBtn}
            disabled={savingConfig}
          >
            <Text style={styles.saveConfigText}>
              {savingConfig ? 'Saving…' : 'Save OAuth Settings'}
            </Text>
          </Pressable>

          <View style={styles.guideBox}>
            <Text style={styles.guideTitle}>Quick Google Cloud Checklist</Text>
            <Text style={styles.guideItem}>
              1. Create a project at console.cloud.google.com and enable{' '}
              <Text style={styles.bold}>Google Drive API</Text>.
            </Text>
            <Text style={styles.guideItem}>
              2. Configure OAuth Consent Screen and add scope{' '}
              <Text style={styles.mono}>.../auth/drive.file</Text>.
            </Text>
            <Text style={styles.guideItem}>
              3. Create an <Text style={styles.bold}>Android</Text> OAuth Client ID
              with package <Text style={styles.mono}>com.familyhealth.vault</Text>.
            </Text>
            <Text style={styles.guideItem}>
              4. Redirect URI: <Text style={styles.mono}>{redirectUri}</Text>
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Privacy & Device Storage</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Biometric / Passcode Lock</Text>
              <Text style={styles.settingSub}>
                Require fingerprint or face unlock when opening the vault
              </Text>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={(val) => void handleBiometricChange(val)}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
            />
          </View>

          <Pressable
            onPress={() => void handleClearCache()}
            style={styles.cacheBtn}
          >
            <Ionicons name="trash-bin-outline" size={18} color={COLORS.navy} />
            <Text style={styles.cacheBtnText}>Clear Cached File Previews</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  connectBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  connectedBox: {
    gap: 10,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: COLORS.primary,
  },
  modePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  disconnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
  },
  disconnectText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  helperText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  saveConfigBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveConfigText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  guideBox: {
    backgroundColor: COLORS.primaryTint,
    borderRadius: 14,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    marginTop: 4,
  },
  guideTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  guideItem: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  mono: {
    fontFamily: 'monospace',
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingInfo: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  settingSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  cacheBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  cacheBtnText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '700',
  },
});
