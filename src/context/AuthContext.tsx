import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppState } from 'react-native';
import { IUserSafe, IMenuPermissionItem } from '../modules/auth/interfaces/auth.interface';
import { LoginDto } from '../modules/auth/dto/auth.dto';
import { authService } from '../modules/auth/services/auth.service';
import { storageService } from '../services/storage/storage.service';
import { AUTH_STORAGE_KEYS } from '../modules/auth/constants/auth.constants';
import { apiClient } from '../services/api/apiClient';
import { pushNotificationService } from '../modules/notifications';

interface AuthContextType {
  user: IUserSafe | null;
  accessToken: string | null;
  permissions: IMenuPermissionItem[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginDto) => Promise<void>;
  logout: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<IUserSafe | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<IMenuPermissionItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize and check existing auth state on app launch
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedToken = await storageService.getItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN);
        const storedUser = await storageService.getItem(AUTH_STORAGE_KEYS.USER);
        const storedPerms = await storageService.getItem(AUTH_STORAGE_KEYS.PERMISSIONS);

        if (storedToken && storedUser) {
          setAccessToken(storedToken);
          setUser(JSON.parse(storedUser));
          if (storedPerms) {
            setPermissions(JSON.parse(storedPerms));
          }
        }
      } catch (err) {
        console.warn('Failed to restore auth session:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = useCallback(async (credentials: LoginDto) => {
    setIsLoading(true);
    try {
      const data = await authService.login(credentials);
      setUser(data.user);
      setAccessToken(data.accessToken);
      setPermissions(data.menus || []);

      await storageService.setItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
      await storageService.setItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
      await storageService.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(data.user));
      if (data.menus) {
        await storageService.setItem(AUTH_STORAGE_KEYS.PERMISSIONS, JSON.stringify(data.menus));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await pushNotificationService.unregisterOnLogout().catch(() => {});
      const refreshToken = await storageService.getItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN);
      await authService.logout(refreshToken || undefined).catch(() => {});
    } finally {
      setUser(null);
      setAccessToken(null);
      setPermissions([]);
      await storageService.removeItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN);
      await storageService.removeItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN);
      await storageService.removeItem(AUTH_STORAGE_KEYS.USER);
      await storageService.removeItem(AUTH_STORAGE_KEYS.PERMISSIONS);
      setIsLoading(false);
    }
  }, []);

  // Initialize Firebase Cloud Messaging token registration when user session is active
  // and re-sync when app returns to foreground (mirrors Solar Crm Ind behavior)
  useEffect(() => {
    if (!user?.uid || !accessToken) return;

    void pushNotificationService.initializeForUser(user.tenantUid).catch(() => {});

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        void pushNotificationService.syncTokenWithBackend().catch(() => {});
      }
    });

    return () => {
      sub.remove();
    };
  }, [user?.uid, user?.tenantUid, accessToken]);

  // Listen for session expiry / unauthorized events from apiClient
  useEffect(() => {
    apiClient.setOnUnauthorized(() => {
      void logout();
    });
  }, [logout]);

  const refreshUserProfile = useCallback(async () => {
    try {
      const freshUser = await authService.getMe();
      setUser(freshUser);
      await storageService.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(freshUser));

      const freshPerms = await authService.getPermissions();
      setPermissions(freshPerms);
      await storageService.setItem(AUTH_STORAGE_KEYS.PERMISSIONS, JSON.stringify(freshPerms));
    } catch (err) {
      console.warn('Failed to refresh user profile:', err);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        permissions,
        isAuthenticated: !!user && !!accessToken,
        isLoading,
        login,
        logout,
        refreshUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
