import React, {useMemo} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {t} from '../i18n';
import type {StringKey} from '../i18n';
import type {OutputFormat} from '../settings/settings';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';

const FORMAT_LABEL: Record<OutputFormat, StringKey> = {
  pdf: 'formatPdf',
  jpg: 'formatJpg',
  gallery: 'formatGallery',
};

const FORMAT_HINT: Record<OutputFormat, StringKey> = {
  pdf: 'formatPdfHint',
  jpg: 'formatJpgHint',
  gallery: 'formatGalleryHint',
};

interface Props {
  formats: OutputFormat[];
  value: OutputFormat;
  onChange: (format: OutputFormat) => void;
  disabled?: boolean;
}

/** Selettore a segmenti PDF | JPG | Galleria, con una riga che spiega la scelta. */
export default function FormatSelector({
  formats,
  value,
  onChange,
  disabled,
}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View>
      <View style={styles.segmented} accessibilityRole="radiogroup">
        {formats.map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.segment, f === value && styles.segmentActive]}
            onPress={() => onChange(f)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{checked: f === value}}>
            <Text
              style={[
                styles.segmentText,
                f === value && styles.segmentTextActive,
              ]}>
              {t(FORMAT_LABEL[f])}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.hint}>{t(FORMAT_HINT[value])}</Text>
    </View>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    segmented: {flexDirection: 'row', gap: 8},
    segment: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: radius.small,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
    },
    segmentActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    segmentText: {fontFamily: fonts.regular, fontSize: 14, color: theme.text},
    segmentTextActive: {fontFamily: fonts.bold, color: theme.onPrimary},
    hint: {
      fontFamily: fonts.regular,
      fontSize: 12,
      color: theme.textMuted,
      marginTop: 6,
    },
  });
