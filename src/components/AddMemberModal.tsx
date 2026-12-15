import { Ionicons } from '@expo/vector-icons';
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

import { MemberAvatar } from '@/components/MemberAvatar';
import {
  BLOOD_GROUPS,
  COLORS,
  MEMBER_ACCENT_COLORS,
  RELATION_PRESETS,
} from '@/theme/tokens';
import type { FamilyMember, FamilyMemberInput } from '@/types/vault';

interface AddMemberModalProps {
  visible: boolean;
  editingMember?: FamilyMember | null;
  mediaHeaders?: Record<string, string>;
  onClose: () => void;
  onSubmit: (
    input: FamilyMemberInput,
    localPhotoUri?: string
  ) => Promise<void>;
}

export function AddMemberModal({
  visible,
  editingMember,
  mediaHeaders,
  onClose,
  onSubmit,
}: AddMemberModalProps) {
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Self');
  const [bloodGroup, setBloodGroup] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [notes, setNotes] = useState('');
  const [accentColor, setAccentColor] = useState<string>(MEMBER_ACCENT_COLORS[0]);
  const [pickedPhotoUri, setPickedPhotoUri] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingMember) {
      setName(editingMember.name);
      setRelation(editingMember.relation || 'Family');
      setBloodGroup(editingMember.bloodGroup ?? '');
      setDateOfBirth(editingMember.dateOfBirth ?? '');
      setNotes(editingMember.notes ?? '');
      setAccentColor(editingMember.colorAccent || MEMBER_ACCENT_COLORS[0]);
      setPickedPhotoUri(undefined);
    } else {
      setName('');
      setRelation('Mother');
      setBloodGroup('');
      setDateOfBirth('');
      setNotes('');
      setAccentColor(MEMBER_ACCENT_COLORS[0]);
      setPickedPhotoUri(undefined);
    }
  }, [editingMember, visible]);

  const pickFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission Needed',
        'Please allow photo library access to choose a family member portrait.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPickedPhotoUri(result.assets[0].uri);
    }
  };

  const captureFromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera Permission Needed',
        'Please allow camera access to take a family member photo.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPickedPhotoUri(result.assets[0].uri);
    }
  };

  const handleChoosePhoto = () => {
    if (Platform.OS === 'web') {
      void pickFromGallery();
      return;
    }
    Alert.alert('Profile Photo', 'Select how to set this person’s photo', [
      { text: 'Take Photo', onPress: () => void captureFromCamera() },
      { text: 'Choose from Gallery', onPress: () => void pickFromGallery() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter the family member’s name.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          relation,
          bloodGroup: bloodGroup || undefined,
          dateOfBirth: dateOfBirth.trim() || undefined,
          notes: notes.trim() || undefined,
          colorAccent: accentColor,
        },
        pickedPhotoUri
      );
      onClose();
    } catch (err) {
      Alert.alert(
        'Could Not Save',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const previewUri = pickedPhotoUri ?? editingMember?.photoUri;
  const previewHeaders = pickedPhotoUri ? undefined : mediaHeaders;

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
            <Text style={styles.title}>
              {editingMember ? 'Edit Family Member' : 'Add Family Member'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.avatarSection}>
              <Pressable onPress={handleChoosePhoto}>
                <MemberAvatar
                  name={name || 'New Member'}
                  photoUri={previewUri}
                  headers={previewHeaders}
                  accentColor={accentColor}
                  size={96}
                  showCameraBadge
                />
              </Pressable>
              <View style={styles.photoBtnRow}>
                <Pressable
                  onPress={() => void captureFromCamera()}
                  style={styles.photoChip}
                >
                  <Ionicons
                    name="camera-outline"
                    size={16}
                    color={COLORS.primaryDark}
                  />
                  <Text style={styles.photoChipText}>Camera</Text>
                </Pressable>
                <Pressable
                  onPress={() => void pickFromGallery()}
                  style={styles.photoChip}
                >
                  <Ionicons
                    name="images-outline"
                    size={16}
                    color={COLORS.primaryDark}
                  />
                  <Text style={styles.photoChipText}>Gallery</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Priya Sharma"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Relationship</Text>
            <View style={styles.chipsWrap}>
              {RELATION_PRESETS.map((item) => {
                const selected = relation === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setRelation(item)}
                    style={[
                      styles.chip,
                      selected && {
                        backgroundColor: accentColor,
                        borderColor: accentColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Blood Group (Optional)</Text>
            <View style={styles.chipsWrap}>
              {BLOOD_GROUPS.map((bg) => {
                const selected = bloodGroup === bg;
                return (
                  <Pressable
                    key={bg}
                    onPress={() => setBloodGroup(selected ? '' : bg)}
                    style={[
                      styles.chip,
                      selected && {
                        backgroundColor: '#DC2626',
                        borderColor: '#DC2626',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextActive,
                      ]}
                    >
                      {bg}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Date of Birth (Optional)</Text>
            <TextInput
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Card Theme Color</Text>
            <View style={styles.colorRow}>
              {MEMBER_ACCENT_COLORS.map((c) => {
                const selected = accentColor === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setAccentColor(c)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c },
                      selected && styles.colorDotActive,
                    ]}
                  >
                    {selected ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Health Notes / Allergies (Optional)</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. Penicillin allergy, annual checkup in May"
              placeholderTextColor={COLORS.textMuted}
              style={[styles.input, styles.textArea]}
              multiline
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={[styles.btn, styles.btnSecondary]}
              disabled={saving}
            >
              <Text style={styles.btnSecondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSave()}
              style={[
                styles.btn,
                styles.btnPrimary,
                { backgroundColor: accentColor },
                saving && styles.btnDisabled,
              ]}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="folder-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.btnPrimaryText}>
                    {editingMember ? 'Save Changes' : 'Create Subfolder'}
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
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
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
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 20,
    gap: 12,
  },
  avatarSection: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  photoChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotActive: {
    borderWidth: 3,
    borderColor: COLORS.navy,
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
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.7,
  },
});
