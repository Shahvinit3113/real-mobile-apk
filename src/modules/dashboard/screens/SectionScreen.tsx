import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IMenuDisplayItem } from '../constants/menu.constants';

interface SectionScreenProps {
  menu: IMenuDisplayItem;
  onBackToHome?: () => void;
}

export const SectionScreen: React.FC<SectionScreenProps> = ({
  menu,
  onBackToHome,
}) => {
  const isPrimary = Number(menu.isMore) === 0;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          {!isPrimary && onBackToHome && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onBackToHome}
              activeOpacity={0.7}
            >
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.title}>{menu.name}</Text>
          <Text style={styles.routeText}>Route: {menu.route}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Icon name={menu.icon} size={32} color={colors.primary} />
          </View>
          <Text style={styles.cardTitle}>{menu.name} Overview</Text>
          <Text style={styles.cardDesc}>
            {isPrimary
              ? `Real-time records and operations for ${menu.name} are managed here.`
              : `Manage ${menu.name.toLowerCase()} configuration and activity records.`}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>Active</Text>
              <Text style={styles.statLabel}>Status</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>Order #{menu.sortOrder}</Text>
              <Text style={styles.statLabel}>Sort Order</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  content: {
    padding: spacing.md,
  },
  header: {
    marginBottom: spacing.md,
  },
  backBtn: {
    paddingVertical: 6,
    marginBottom: 8,
  },
  backBtnText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    ...typography.title,
    fontSize: 26,
    color: colors.text,
  },
  routeText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
    marginTop: spacing.md,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
    paddingTop: spacing.md,
  },
  statBox: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
