import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Button, Input, Card, KeyboardAwareScrollView } from '../../../components/common';
import { useAuth } from '../hooks/useAuth';
import { validateLogin } from '../validators/auth.validator';
import { colors, spacing, typography } from '../../../theme';
import { APP_CONFIG } from '../../../config';

interface LoginScreenProps {}

export const LoginScreen: React.FC<LoginScreenProps> = () => {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleLogin = async () => {
    const validation = validateLogin({ email, password });
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});

    try {
      await login({ email: email.trim(), password });
    } catch (err: any) {
      Swal.alert(
        'Login Failed',
        err.message || 'Invalid credentials or server unavailable.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <KeyboardAwareScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <Text style={styles.appName}>{APP_CONFIG.NAME}</Text>
            <Text style={styles.subtitle}>{APP_CONFIG.TAGLINE}</Text>
          </View>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Sign In</Text>
            <Text style={styles.cardSubtitle}>
              Enter your corporate credentials to continue
            </Text>

            <Input
              label="Email Address"
              placeholder="user@example.com"
              value={email}
              onChangeText={text => {
                setEmail(text);
                if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              error={errors.email}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={text => {
                setPassword(text);
                if (errors.password) setErrors(prev => ({ ...prev, password: '' }));
              }}
              secureTextEntry
              autoCapitalize="none"
              error={errors.password}
            />

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={isLoading}
              style={styles.button}
            />
          </Card>

          <Text style={styles.footerText}>
            Protected by {APP_CONFIG.NAME} Multi-Tenant Architecture
          </Text>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoImage: {
    width: 90,
    height: 90,
    marginBottom: spacing.xs,
  },
  appName: {
    ...typography.title,
    fontSize: 28,
    fontWeight: '800',
    color: colors.navy,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.xs,
    color: colors.textMuted,
  },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.navy,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  button: {
    marginTop: spacing.md,
  },
  footerText: {
    ...typography.caption,
    textAlign: 'center',
    color: colors.textMuted,
  },
});
