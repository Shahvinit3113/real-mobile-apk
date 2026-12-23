import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Card } from './Card';
import { APP_CONFIG } from '../../config';
import { colors, spacing, typography } from '../../theme';

interface ServiceSetupScreenProps {
  onRetry: () => void;
  isChecking: boolean;
  retryCount: number;
}

export const ServiceSetupScreen: React.FC<ServiceSetupScreenProps> = ({
  onRetry,
  isChecking,
  retryCount,
}) => {
  const pulseAnim = useRef(new Animated.Value(0.6)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.6,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    const progressTiming = Animated.timing(progressAnim, {
      toValue: 0.92,
      duration: 60000,
      useNativeDriver: false,
    });
    progressTiming.start();

    return () => {
      pulseLoop.stop();
      progressTiming.stop();
      pulseAnim.stopAnimation();
      progressAnim.stopAnimation();
    };
  }, [pulseAnim, progressAnim]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['8%', '100%'],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.appName}>{APP_CONFIG.NAME}</Text>
          <Text style={styles.tagline}>{APP_CONFIG.TAGLINE}</Text>
        </View>

        <Card style={styles.card}>
          <Animated.View style={[styles.badgeWrapper, { opacity: pulseAnim }]}>
            <View style={styles.iconCircle}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          </Animated.View>

          <Text style={styles.title}>Setting Up Your App</Text>
          <Text style={styles.description}>
            Our service is currently starting up. Please wait a minute until we
            setup your APK — you&apos;ll be redirected automatically as soon as
            it&apos;s ready.
          </Text>

          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                isChecking ? styles.statusDotActive : styles.statusDotWaiting,
              ]}
            />
            <Text style={styles.statusText}>
              {isChecking
                ? 'Checking service availability...'
                : 'Waiting to reconnect automatically...'}
            </Text>
          </View>

          {retryCount > 0 && (
            <Text style={styles.attemptText}>
              Connection check #{retryCount}
            </Text>
          )}

          <Button
            title="Check Again Now"
            onPress={onRetry}
            loading={isChecking}
            style={styles.retryButton}
          />
        </Card>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoImage: {
    width: 72,
    height: 72,
    borderRadius: 18,
    marginBottom: spacing.md,
  },
  appName: {
    ...typography.title,
    color: colors.navy,
    letterSpacing: 0.4,
  },
  tagline: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  card: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  badgeWrapper: {
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.tealLight,
    borderWidth: 1.5,
    borderColor: colors.tealBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.subtitle,
    fontSize: 20,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.gray200,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotActive: {
    backgroundColor: colors.primary,
  },
  statusDotWaiting: {
    backgroundColor: colors.amber,
  },
  statusText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.gray600,
  },
  attemptText: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  retryButton: {
    width: '100%',
    marginTop: spacing.lg,
  },
});
