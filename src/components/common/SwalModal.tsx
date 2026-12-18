import React, { useEffect, useState } from 'react';
import {
  Alert,
  AlertButton,
  AlertOptions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  XCircle,
} from 'lucide-react-native';
import { colors } from '../../theme';

export type SwalType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface SwalButton {
  text?: string;
  onPress?: (value?: string) => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface SwalConfig {
  type?: SwalType;
  title: string;
  message?: string;
  buttons?: SwalButton[];
  cancelable?: boolean;
  onDismiss?: () => void;
}

type Listener = (config: SwalConfig) => void;

let activeListener: Listener | null = null;

function inferSwalType(title: string, buttons?: SwalButton[]): SwalType {
  if (buttons?.some(b => b.style === 'destructive')) {
    return 'warning';
  }
  const lower = (title || '').toLowerCase();
  if (
    /error|fail|invalid|denied|cannot|unable|conflict|limit|quota|full|blocked|expired|required/.test(
      lower
    )
  ) {
    return 'error';
  }
  if (
    /success|created|updated|saved|deleted|restored|completed|done|copied|sent|assigned|approved/.test(
      lower
    )
  ) {
    return 'success';
  }
  if (/warning|caution|protected|exit|sign out|logout|remove|archive|deactivate/.test(lower)) {
    return 'warning';
  }
  if (buttons && buttons.length >= 2) {
    return 'confirm';
  }
  return 'info';
}

/**
 * Global SweetAlert-style dialog controller.
 * Drop-in replacement for React Native's `Alert.alert` plus typed helpers.
 */
export const Swal = {
  fire(config: SwalConfig) {
    if (activeListener) {
      activeListener(config);
      return;
    }
    // Safe fallback if SwalHost is not yet mounted
    Alert.alert(
      config.title,
      config.message,
      config.buttons?.map(b => ({
        text: b.text,
        onPress: b.onPress ? () => b.onPress?.() : undefined,
        style: b.style,
      })),
      { cancelable: config.cancelable, onDismiss: config.onDismiss }
    );
  },

  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions
  ) {
    const mappedButtons: SwalButton[] | undefined = buttons?.map(b => ({
      text: b.text,
      style: b.style,
      onPress: b.onPress ? () => b.onPress?.() : undefined,
    }));

    Swal.fire({
      type: inferSwalType(title, mappedButtons),
      title,
      message,
      buttons: mappedButtons,
      cancelable: options?.cancelable,
      onDismiss: options?.onDismiss,
    });
  },

  success(title: string, message?: string, onOk?: () => void) {
    Swal.fire({
      type: 'success',
      title,
      message,
      buttons: [{ text: 'OK', style: 'default', onPress: onOk }],
    });
  },

  error(title: string, message?: string, onOk?: () => void) {
    Swal.fire({
      type: 'error',
      title,
      message,
      buttons: [{ text: 'OK', style: 'default', onPress: onOk }],
    });
  },

  info(title: string, message?: string, onOk?: () => void) {
    Swal.fire({
      type: 'info',
      title,
      message,
      buttons: [{ text: 'OK', style: 'default', onPress: onOk }],
    });
  },

  confirm(
    title: string,
    message: string,
    onConfirm: () => void,
    options?: {
      confirmText?: string;
      cancelText?: string;
      destructive?: boolean;
      onCancel?: () => void;
    }
  ) {
    Swal.fire({
      type: options?.destructive ? 'warning' : 'confirm',
      title,
      message,
      cancelable: true,
      buttons: [
        { text: options?.cancelText || 'Cancel', style: 'cancel', onPress: options?.onCancel },
        {
          text: options?.confirmText || 'Confirm',
          style: options?.destructive ? 'destructive' : 'default',
          onPress: onConfirm,
        },
      ],
    });
  },
};

const TYPE_STYLES: Record<
  SwalType,
  { bg: string; border: string; iconColor: string; confirmBg: string }
> = {
  success: {
    bg: '#ECFDF5',
    border: '#A7F3D0',
    iconColor: '#10B981',
    confirmBg: '#0D9488',
  },
  error: {
    bg: '#FEF2F2',
    border: '#FECACA',
    iconColor: '#EF4444',
    confirmBg: '#DC2626',
  },
  warning: {
    bg: '#FFFBEB',
    border: '#FDE68A',
    iconColor: '#F59E0B',
    confirmBg: '#DC2626',
  },
  confirm: {
    bg: '#F0FDFA',
    border: '#99F6E4',
    iconColor: colors.primary,
    confirmBg: colors.primary,
  },
  info: {
    bg: '#EFF6FF',
    border: '#BFDBFE',
    iconColor: '#2563EB',
    confirmBg: colors.primary,
  },
};

export const SwalHost: React.FC = () => {
  const [queue, setQueue] = useState<SwalConfig[]>([]);

  const current = queue[0] ?? null;

  useEffect(() => {
    const handler: Listener = config => {
      setQueue(prev => [...prev, config]);
    };
    activeListener = handler;
    return () => {
      if (activeListener === handler) {
        activeListener = null;
      }
    };
  }, []);

  const dismissCurrent = (callback?: () => void) => {
    setQueue(prev => prev.slice(1));
    callback?.();
  };

  const swalType: SwalType = current
    ? current.type || inferSwalType(current.title, current.buttons)
    : 'info';
  const palette = TYPE_STYLES[swalType];
  const buttons: SwalButton[] =
    current?.buttons && current.buttons.length > 0
      ? current.buttons
      : [{ text: 'OK', style: 'default' }];

  const isCancelable = current ? (current.cancelable ?? buttons.length === 1) : true;
  const isTwoButtons = buttons.length === 2;

  const renderIcon = () => {
    switch (swalType) {
      case 'success':
        return <CheckCircle2 size={32} color={palette.iconColor} strokeWidth={2.2} />;
      case 'error':
        return <XCircle size={32} color={palette.iconColor} strokeWidth={2.2} />;
      case 'warning':
        return <AlertTriangle size={32} color={palette.iconColor} strokeWidth={2.2} />;
      case 'confirm':
        return <HelpCircle size={32} color={palette.iconColor} strokeWidth={2.2} />;
      default:
        return <Info size={32} color={palette.iconColor} strokeWidth={2.2} />;
    }
  };

  return (
    <Modal
      visible={Boolean(current)}
      transparent={true}
      animationType="fade"
      hardwareAccelerated={true}
      statusBarTranslucent={true}
      onRequestClose={() => {
        if (current && isCancelable) {
          const cancelBtn = buttons.find(b => b.style === 'cancel');
          dismissCurrent(() => {
            cancelBtn?.onPress?.();
            current.onDismiss?.();
          });
        }
      }}
    >
      {current ? (
        <TouchableWithoutFeedback
          onPress={() => {
            if (isCancelable) {
              const cancelBtn = buttons.find(b => b.style === 'cancel');
              dismissCurrent(() => {
                cancelBtn?.onPress?.();
                current.onDismiss?.();
              });
            }
          }}
        >
          <View style={styles.backdrop}>
            <TouchableWithoutFeedback>
              <View style={styles.dialogCard}>
                {/* Centered SweetAlert Icon Circle */}
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: palette.bg, borderColor: palette.border },
                  ]}
                >
                  {renderIcon()}
                </View>

                {/* Title & Message */}
                <Text style={styles.title}>{current.title}</Text>
                {current.message ? (
                  <Text style={styles.message}>{current.message}</Text>
                ) : null}

                {/* Action Buttons */}
                <View
                  style={[
                    styles.actionsContainer,
                    isTwoButtons ? styles.actionsRow : styles.actionsColumn,
                  ]}
                >
                  {buttons.map((btn, index) => {
                    const isCancel = btn.style === 'cancel';
                    const isDestructive = btn.style === 'destructive';
                    const bgColor = isCancel
                      ? '#F1F5F9'
                      : isDestructive
                      ? '#EF4444'
                      : palette.confirmBg;
                    const textColor = isCancel ? '#334155' : '#FFFFFF';

                    return (
                      <TouchableOpacity
                        key={`${btn.text || 'btn'}-${index}`}
                        activeOpacity={0.82}
                        style={[
                          styles.button,
                          isTwoButtons && styles.buttonHalf,
                          { backgroundColor: bgColor },
                        ]}
                        onPress={() => dismissCurrent(() => btn.onPress?.())}
                      >
                        <Text style={[styles.buttonText, { color: textColor }]}>
                          {btn.text || 'OK'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      ) : null}
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 20,
    alignItems: 'center',
    elevation: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 24,
  },
  message: {
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  actionsContainer: {
    width: '100%',
    marginTop: 22,
    gap: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionsColumn: {
    flexDirection: 'column',
  },
  button: {
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  buttonHalf: {
    flex: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
