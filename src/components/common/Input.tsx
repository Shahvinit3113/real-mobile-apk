import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
  ViewStyle,
  TextStyle,
  StyleProp,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { colors, spacing } from '../../theme';
import { Icon } from './Icon';
import { useKeyboardAware } from './KeyboardAwareScrollView';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
  inputStyle?: StyleProp<TextStyle>;
  isPassword?: boolean;
  rightIcon?: React.ReactNode;
  onRightIconPress?: () => void;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  containerStyle,
  inputStyle,
  style,
  secureTextEntry,
  isPassword,
  rightIcon,
  onRightIconPress,
  onFocus,
  onBlur,
  ...props
}) => {
  const isPasswordField = !!secureTextEntry || !!isPassword;
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<View>(null);
  const inputRef = useRef<TextInput>(null);
  const keyboardAware = useKeyboardAware();

  return (
    <View ref={containerRef} style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.inputWrapperFocused,
          !!error && styles.inputWrapperError,
          style as ViewStyle,
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            props.multiline && { textAlignVertical: 'top', minHeight: 60 },
            inputStyle,
          ]}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPasswordField ? !showPassword : false}
          numberOfLines={props.multiline ? (props.numberOfLines || 3) : 1}
          textAlignVertical={props.multiline ? 'top' : 'center'}
          onFocus={e => {
            setIsFocused(true);
            keyboardAware?.scrollToInput(containerRef.current || inputRef.current, 20);
            onFocus?.(e);
          }}
          onBlur={e => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {isPasswordField && (
          <TouchableOpacity
            style={styles.rightAction}
            onPress={() => setShowPassword(prev => !prev)}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            <Icon
              name={showPassword ? 'eye-off' : 'eye'}
              size={20}
              color={showPassword ? colors.primary : colors.textMuted}
            />
          </TouchableOpacity>
        )}
        {rightIcon && !isPasswordField && (
          <TouchableOpacity
            style={styles.rightAction}
            onPress={onRightIconPress}
            disabled={!onRightIconPress}
            activeOpacity={onRightIconPress ? 0.7 : 1}
          >
            {rightIcon}
          </TouchableOpacity>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  inputWrapperFocused: {
    borderColor: colors.primary,
  },
  inputWrapperError: {
    borderColor: colors.error,
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'android' ? 10 : 12,
    fontSize: 14,
    color: colors.text,
    paddingHorizontal: 0,
    includeFontPadding: false,
  },
  rightAction: {
    paddingLeft: spacing.sm,
    paddingVertical: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
    marginTop: spacing.xs,
  },
});

