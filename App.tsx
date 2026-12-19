/**
 * Enterprise React Native Application
 *
 * @format
 */

import React, { useEffect } from 'react';
import { Platform, StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { SwalHost } from './src/components/common/SwalModal';
import { requestAllStartupPermissions } from './src/services/permissions/startupPermissions.service';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  useEffect(() => {
    if (Platform.OS === 'android') {
      void requestAllStartupPermissions();
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
      <SwalHost />
    </SafeAreaProvider>
  );
}

export default App;
