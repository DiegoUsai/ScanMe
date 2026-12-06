import React, {useMemo} from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {t} from '../i18n';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';

export interface SheetOption {
  label: string;
  /** Riga secondaria sotto l'etichetta (es. la posizione di un progetto). */
  detail?: string;
  onPress: () => void;
  destructive?: boolean;
  /** Evidenzia l'opzione corrente (es. il progetto in cui sta già il file). */
  selected?: boolean;
}

interface Props {
  visible: boolean;
  title?: string;
  subtitle?: string;
  options: SheetOption[];
  onClose: () => void;
}

/**
 * Menu dal basso. Sostituisce Alert.alert, che su Android mostra al massimo
 * tre pulsanti: qui le opzioni possono essere quante servono.
 */
export default function ActionSheet({
  visible,
  title,
  subtitle,
  options,
  onClose,
}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        {title ? (
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
        <ScrollView style={styles.list}>
          {options.map(option => (
            <TouchableOpacity
              key={option.label}
              style={styles.option}
              onPress={() => {
                onClose();
                option.onPress();
              }}
              accessibilityRole="button"
              accessibilityState={{selected: option.selected}}>
              <Text
                style={[
                  styles.optionText,
                  option.destructive && styles.destructive,
                  option.selected && styles.selected,
                ]}>
                {option.selected ? '✓ ' : ''}
                {option.label}
              </Text>
              {option.detail ? (
                <Text style={styles.detail} numberOfLines={1}>
                  {option.detail}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button">
          <Text style={styles.cancelText}>{t('cancel')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    backdrop: {flex: 1, backgroundColor: 'rgba(0,0,0,0.5)'},
    sheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: radius.large,
      borderTopRightRadius: radius.large,
      borderWidth: 1,
      borderColor: theme.border,
      paddingTop: 20,
      maxHeight: '70%',
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 17,
      color: theme.text,
      paddingHorizontal: 24,
    },
    subtitle: {
      fontFamily: fonts.regular,
      fontSize: 13,
      color: theme.textMuted,
      paddingHorizontal: 24,
      marginTop: 2,
    },
    list: {marginTop: 8},
    option: {
      paddingHorizontal: 24,
      paddingVertical: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    optionText: {fontFamily: fonts.regular, fontSize: 16, color: theme.text},
    destructive: {color: theme.danger},
    selected: {fontFamily: fonts.bold, color: theme.primary},
    detail: {
      fontFamily: fonts.regular,
      fontSize: 12,
      color: theme.textMuted,
      marginTop: 2,
    },
    cancel: {
      paddingVertical: 16,
      alignItems: 'center',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    cancelText: {fontFamily: fonts.bold, fontSize: 16, color: theme.primary},
  });
