import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing } from '../../../theme';
import { IAgentGuideStep } from '../constants/agentGuide.constants';

interface AgentOnboardingModalProps {
  visible: boolean;
  steps: IAgentGuideStep[];
  onClose: () => void;
}

export const AgentOnboardingModal: React.FC<AgentOnboardingModalProps> = ({
  visible,
  steps,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (visible) {
      setCurrentIndex(0);
    }
  }, [visible]);

  if (!steps || steps.length === 0) {
    return null;
  }

  const safeIndex = Math.min(currentIndex, steps.length - 1);
  const step = steps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;
  const progressPercent = ((safeIndex + 1) / steps.length) * 100;

  const permissionPills: { label: string; enabled: boolean }[] = [
    { label: 'View', enabled: step.permissions.canView },
    { label: 'Create', enabled: step.permissions.canCreate },
    { label: 'Edit', enabled: step.permissions.canEdit },
    { label: 'Delete', enabled: step.permissions.canDelete },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topBadge}>
            <Icon name="sparkle" size={14} color={colors.primary} />
            <Text style={styles.topBadgeText}>FIRST-TIME AGENT TOUR</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.skipBtn} activeOpacity={0.7}>
            <Text style={styles.skipText}>{isLast ? 'Close' : 'Skip Tour'}</Text>
          </TouchableOpacity>
        </View>

        {/* Progress Indicator */}
        <View style={styles.progressSection}>
          <View style={styles.progressMetaRow}>
            <Text style={styles.stepCounterText}>
              Step {safeIndex + 1} of {steps.length}
            </Text>
            <Text style={styles.categoryLabel}>{step.categoryLabel}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPercent}%`, backgroundColor: step.accentColor },
              ]}
            />
          </View>
        </View>

        {/* Scrollable Step Body */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Icon + Title */}
          <View style={styles.heroCard}>
            <View style={[styles.iconCircle, { backgroundColor: `${step.accentColor}18` }]}>
              <Icon name={step.icon} size={30} color={step.accentColor} />
            </View>
            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.summary}>{step.summary}</Text>

            {/* Access Permissions Strip for real screen steps */}
            {step.code !== 'WELCOME' && (
              <View style={styles.permStrip}>
                <Text style={styles.permStripLabel}>YOUR ACCESS:</Text>
                <View style={styles.permPillsRow}>
                  {permissionPills.map(pill => (
                    <View
                      key={pill.label}
                      style={[
                        styles.permPill,
                        pill.enabled ? styles.permPillEnabled : styles.permPillDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.permPillText,
                          pill.enabled ? styles.permPillTextEnabled : styles.permPillTextDisabled,
                        ]}
                      >
                        {pill.enabled ? '✓ ' : '— '}
                        {pill.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* Numbered Steps */}
          <View style={styles.stepsCard}>
            <Text style={styles.sectionHeading}>HOW TO USE THIS SCREEN</Text>
            {step.steps.map((line, idx) => (
              <View
                key={`${step.id}-step-${idx}`}
                style={[styles.stepRow, idx === step.steps.length - 1 && { marginBottom: 0 }]}
              >
                <View style={[styles.stepNumBadge, { backgroundColor: step.accentColor }]}>
                  <Text style={styles.stepNumText}>{idx + 1}</Text>
                </View>
                <Text style={styles.stepText}>{line}</Text>
              </View>
            ))}
          </View>

          {/* Pro Tip Box */}
          <View style={styles.tipCard}>
            <View style={styles.tipHeader}>
              <Icon name="sparkle" size={15} color="#0F766E" />
              <Text style={styles.tipTitle}>PRO TIP</Text>
            </View>
            <Text style={styles.tipBody}>{step.tip}</Text>
          </View>
        </ScrollView>

        {/* Bottom Navigation Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.prevBtn, isFirst && styles.prevBtnDisabled]}
            disabled={isFirst}
            activeOpacity={0.7}
            onPress={() => setCurrentIndex(i => Math.max(0, i - 1))}
          >
            <Icon name="chevron-left" size={18} color={isFirst ? '#CBD5E1' : '#0F172A'} />
            <Text style={[styles.prevBtnText, isFirst && { color: '#CBD5E1' }]}>Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: step.accentColor }]}
            activeOpacity={0.85}
            onPress={() => {
              if (isLast) {
                onClose();
              } else {
                setCurrentIndex(i => Math.min(steps.length - 1, i + 1));
              }
            }}
          >
            <Text style={styles.nextBtnText}>{isLast ? 'Get Started' : 'Next Step'}</Text>
            <Icon name={isLast ? 'check' : 'chevron-right'} size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'android' ? 12 : 6,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  topBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 6,
  },
  topBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  progressSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepCounterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  scrollContent: {
    padding: spacing.md,
    gap: 14,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 26,
  },
  summary: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginTop: 8,
  },
  permStrip: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    width: '100%',
  },
  permStripLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  permPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  permPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  permPillEnabled: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  permPillDisabled: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  permPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permPillTextEnabled: {
    color: '#047857',
  },
  permPillTextDisabled: {
    color: '#94A3B8',
  },
  stepsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  stepNumBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    color: '#1E293B',
    lineHeight: 20,
  },
  tipCard: {
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  tipTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.6,
  },
  tipBody: {
    fontSize: 13,
    color: '#115E59',
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 12,
  },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    gap: 4,
  },
  prevBtnDisabled: {
    backgroundColor: '#F8FAFC',
  },
  prevBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    gap: 6,
  },
  nextBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
