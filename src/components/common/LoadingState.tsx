import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  ActivityIndicator,
} from 'react-native';

interface LoadingStateProps {
  message?: string;
  variant?: 'list' | 'cards' | 'spinner';
  accentColor?: string;
  count?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading...',
  variant = 'list',
  accentColor = '#7C3AED',
  count = 4,
}) => {
  const pulseAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  if (variant === 'spinner') {
    return (
      <View style={styles.spinnerWrapper}>
        <View style={styles.spinnerCard}>
          <ActivityIndicator size="large" color={accentColor} />
          <Text style={styles.spinnerText}>{message}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Subtle live status pill */}
      <View style={styles.statusPill}>
        <ActivityIndicator size="small" color={accentColor} />
        <Text style={styles.statusText}>{message}</Text>
      </View>

      {variant === 'cards' && (
        <View style={styles.kpiRow}>
          {[0, 1].map(idx => (
            <Animated.View key={idx} style={[styles.kpiSkeleton, { opacity: pulseAnim }]}>
              <View style={styles.skeletonBarShort} />
              <View style={styles.skeletonBarTall} />
              <View style={styles.skeletonBarMed} />
            </Animated.View>
          ))}
        </View>
      )}

      {Array.from({ length: count }).map((_, index) => (
        <Animated.View key={index} style={[styles.card, { opacity: pulseAnim }]}>
          <View style={styles.cardTop}>
            <View style={styles.avatarSkeleton} />
            <View style={styles.textCol}>
              <View style={styles.titleSkeleton} />
              <View style={styles.subSkeleton} />
            </View>
            <View style={styles.badgeSkeleton} />
          </View>
          <View style={styles.cardBottom}>
            <View style={styles.pillSkeleton} />
            <View style={styles.rightMetaSkeleton} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 2,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiSkeleton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  skeletonBarShort: {
    width: '45%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
  },
  skeletonBarTall: {
    width: '65%',
    height: 20,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  skeletonBarMed: {
    width: '55%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarSkeleton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    marginRight: 12,
  },
  textCol: {
    flex: 1,
    gap: 6,
  },
  titleSkeleton: {
    width: '62%',
    height: 13,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  subSkeleton: {
    width: '85%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
  },
  badgeSkeleton: {
    width: 48,
    height: 18,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    marginLeft: 8,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  pillSkeleton: {
    width: 84,
    height: 18,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  rightMetaSkeleton: {
    width: 56,
    height: 12,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
  },
  spinnerWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  spinnerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  spinnerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
});
