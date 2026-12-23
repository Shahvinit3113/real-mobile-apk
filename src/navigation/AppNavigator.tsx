import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../modules/auth/hooks/useAuth';
import { LoginScreen } from '../modules/auth/screens/LoginScreen';
import { AdminMainScreen } from '../modules/admin';
import { OrganizationMainScreen } from '../modules/organization';
import { ServiceSetupScreen } from '../components/common/ServiceSetupScreen';
import { checkServiceHealth } from '../services/api/healthCheck.service';
import { colors } from '../theme';

type ServiceStatus = 'checking' | 'ready' | 'down';

const INITIAL_HEALTH_TIMEOUT_MS = 5000;
const POLL_HEALTH_TIMEOUT_MS = 8000;
const POLL_INTERVAL_MS = 5000;

export const AppNavigator: React.FC = () => {
  const { user, permissions, isAuthenticated, isLoading } = useAuth();
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>('checking');
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  const isMountedRef = useRef<boolean>(true);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isCheckingRef = useRef<boolean>(false);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const runHealthCheck = useCallback(
    async (timeoutMs: number, countAsRetry: boolean) => {
      if (isCheckingRef.current) return;
      isCheckingRef.current = true;

      if (countAsRetry && isMountedRef.current) {
        setIsRetrying(true);
      }

      const healthy = await checkServiceHealth(timeoutMs);
      isCheckingRef.current = false;

      if (!isMountedRef.current) return;

      if (countAsRetry) {
        setIsRetrying(false);
        setRetryCount(prev => prev + 1);
      }

      if (healthy) {
        clearPollTimer();
        setServiceStatus('ready');
      } else {
        setServiceStatus('down');
      }
    },
    [clearPollTimer]
  );

  // Initial startup health probe
  useEffect(() => {
    isMountedRef.current = true;
    void runHealthCheck(INITIAL_HEALTH_TIMEOUT_MS, false);

    return () => {
      isMountedRef.current = false;
      clearPollTimer();
    };
  }, [runHealthCheck, clearPollTimer]);

  // Automatically poll while service is down until it comes back up
  useEffect(() => {
    if (serviceStatus !== 'down') {
      clearPollTimer();
      return;
    }

    let cancelled = false;
    const scheduleNextPoll = () => {
      clearPollTimer();
      pollTimerRef.current = setTimeout(async () => {
        if (cancelled || !isMountedRef.current) return;
        await runHealthCheck(POLL_HEALTH_TIMEOUT_MS, true);
        if (!cancelled && isMountedRef.current) {
          scheduleNextPoll();
        }
      }, POLL_INTERVAL_MS);
    };

    scheduleNextPoll();

    return () => {
      cancelled = true;
      clearPollTimer();
    };
  }, [serviceStatus, runHealthCheck, clearPollTimer]);

  const handleManualRetry = useCallback(() => {
    clearPollTimer();
    void runHealthCheck(POLL_HEALTH_TIMEOUT_MS, true);
  }, [clearPollTimer, runHealthCheck]);

  // Check if authenticated user is Platform Root SuperAdmin / Platform Admin
  const isPlatformAdmin =
    user?.isAdminTenant === 1 ||
    user?.roleName === 'SuperAdmin' ||
    permissions.some(
      p =>
        Number((p as any).is_organization ?? (p as any).isOrganization ?? 0) === 0 &&
        Number((p as any).can_view ?? (p as any).canView ?? 0) === 1
    );

  if (serviceStatus === 'checking' || isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (serviceStatus === 'down') {
    return (
      <ServiceSetupScreen
        onRetry={handleManualRetry}
        isChecking={isRetrying}
        retryCount={retryCount}
      />
    );
  }

  // Authenticated flow - strictly based on user role/tenant, no switching
  if (isAuthenticated) {
    if (isPlatformAdmin) {
      return <AdminMainScreen />;
    }
    return <OrganizationMainScreen />;
  }

  // Login flow - requires real credentials
  return <LoginScreen />;
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
