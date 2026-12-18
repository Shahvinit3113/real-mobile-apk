import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon, KeyboardAwareScrollView } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { IRoleItem } from '../interfaces/role.interface';
import { roleService } from '../services/role.service';

interface RoleFormModalProps {
  visible: boolean;
  role?: IRoleItem | null;
  onClose: () => void;
  onSuccess: (updatedRole: IRoleItem) => void;
}

export const RoleFormModal: React.FC<RoleFormModalProps> = ({
  visible,
  role,
  onClose,
  onSuccess,
}) => {
  const isEditing = Boolean(role);
  const isSystem = Boolean(role?.isSystem);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ name?: string }>({});

  useEffect(() => {
    if (visible) {
      if (role) {
        setName(role.name || '');
        setDescription(role.description || '');
        setIsActive(role.isActive === 1);
      } else {
        setName('');
        setDescription('');
        setIsActive(true);
      }
      setErrors({});
    }
  }, [visible, role]);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setErrors({ name: 'Role name must be at least 2 characters' });
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      if (isEditing && role) {
        const updated = await roleService.updateRole(role.uid, {
          name: isSystem ? undefined : trimmedName,
          description: description.trim() || undefined,
          isActive: isActive ? 1 : 0,
        });
        Swal.alert('Success', `Role "${updated.name}" updated successfully.`);
        onSuccess(updated);
      } else {
        const created = await roleService.createRole({
          name: trimmedName,
          description: description.trim() || undefined,
        });
        Swal.alert('Success', `Role "${created.name}" created successfully.`);
        onSuccess(created);
      }
      onClose();
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to save role. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconWrap}>
                <Icon name="shield" size={20} color="#7C3AED" />
              </View>
              <View>
                <Text style={styles.sheetTitle}>
                  {isEditing ? 'Edit Role' : 'Create New Role'}
                </Text>
                <Text style={styles.sheetSubtitle}>
                  {isEditing
                    ? 'Modify role details and status'
                    : 'Add a new access tier to the platform'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Icon name="x" size={20} color={colors.gray500} />
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
          >
            {isSystem && (
              <View style={styles.systemNotice}>
                <Icon name="shield" size={16} color="#9333EA" />
                <Text style={styles.systemNoticeText}>
                  This is a Core System Role. The name cannot be modified to preserve platform operations.
                </Text>
              </View>
            )}

            {/* Role Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Role Name <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  isSystem && styles.disabledInput,
                  Boolean(errors.name) && styles.inputError,
                ]}
                placeholder="e.g. Compliance Officer, Regional Manager"
                placeholderTextColor={colors.gray400}
                value={name}
                onChangeText={text => {
                  setName(text);
                  if (errors.name) setErrors({});
                }}
                editable={!isSystem && !loading}
              />
              {Boolean(errors.name) && (
                <Text style={styles.errorText}>{errors.name}</Text>
              )}
            </View>

            {/* Description */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Briefly describe the responsibilities and scope of this role..."
                placeholderTextColor={colors.gray400}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!loading}
              />
            </View>

            {/* Status Switch (when editing) */}
            {isEditing && !isSystem && (
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Role Active Status</Text>
                  <Text style={styles.switchHelp}>
                    Inactive roles prevent assigned users from accessing features
                  </Text>
                </View>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                  thumbColor={isActive ? '#16A34A' : '#94A3B8'}
                />
              </View>
            )}
          </KeyboardAwareScrollView>

          {/* Footer Buttons */}
          <View style={styles.sheetFooter}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={loading}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
              onPress={handleSave}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {isEditing ? 'Save Changes' : 'Create Role'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetSubtitle: {
    fontSize: 12,
    color: colors.gray500,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  formContent: {
    padding: spacing.lg,
  },
  systemNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: spacing.md,
    gap: 8,
  },
  systemNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#7E22CE',
    lineHeight: 16,
    fontWeight: '500',
  },
  fieldGroup: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  requiredStar: {
    color: '#EF4444',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  disabledInput: {
    backgroundColor: '#E2E8F0',
    color: '#64748B',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 11,
    marginTop: 4,
  },
  textArea: {
    minHeight: 80,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: spacing.xs,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  switchHelp: {
    fontSize: 11,
    color: colors.gray500,
    marginTop: 2,
    paddingRight: 10,
  },
  sheetFooter: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  submitBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
