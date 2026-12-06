import React, {useCallback, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {t} from '../i18n';
import {useSettings} from '../settings/SettingsContext';
import FormatSelector from '../components/FormatSelector';
import TabBar from '../components/TabBar';
import {
  pickFolder,
  describeFolder,
  StorageErrorCode,
} from '../native/StorageAccess';
import {getErrorCode} from '../native/DocumentScanner';
import type {RootStackParamList} from '../App';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export default function SettingsScreen({navigation}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {settings, update} = useSettings();

  const handlePickFolder = useCallback(async () => {
    try {
      // Il permesso sulla cartella precedente non viene rilasciato: i file
      // già salvati lì devono restare apribili dagli ultimi file.
      await update({destination: await pickFolder()});
    } catch (error: unknown) {
      if (getErrorCode(error) !== StorageErrorCode.Cancelled) {
        Alert.alert(t('error'), t('folderPickError'));
      }
    }
  }, [update]);

  const handleUseDownload = useCallback(async () => {
    await update({destination: undefined});
  }, [update]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('settings')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>{t('defaultDestination')}</Text>
        <View style={styles.card}>
          <Text style={styles.value} numberOfLines={2}>
            {settings.destination
              ? describeFolder(settings.destination)
              : t('downloadFolder')}
          </Text>
          <Text style={styles.hint}>{t('defaultDestinationHint')}</Text>
          <Text style={styles.hint}>{t('folderPickerHint')}</Text>
          <View style={styles.buttons}>
            <TouchableOpacity
              style={styles.button}
              onPress={handlePickFolder}
              accessibilityRole="button">
              <Text style={styles.buttonText}>{t('chooseFolder')}</Text>
            </TouchableOpacity>
            {settings.destination && (
              <TouchableOpacity
                style={styles.buttonSecondary}
                onPress={handleUseDownload}
                accessibilityRole="button">
                <Text style={styles.buttonSecondaryText}>
                  {t('useDownloadFolder')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('projects')}</Text>
        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('Projects')}
          accessibilityRole="button">
          <Text style={styles.value}>
            {settings.projects.length === 0
              ? t('noProjects')
              : settings.projects.map(p => p.name).join(', ')}
          </Text>
          <Text style={styles.hint}>{t('manageProjects')}</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>{t('defaultFormat')}</Text>
        <View style={styles.card}>
          <FormatSelector
            formats={['pdf', 'jpg', 'gallery']}
            value={settings.defaultFormat}
            onChange={f => update({defaultFormat: f})}
          />
        </View>

        <Text style={styles.sectionTitle}>{t('captureMode')}</Text>
        <View style={styles.card}>
          <Text style={styles.hint}>{t('captureModeHint')}</Text>
        </View>
      </ScrollView>
      <TabBar current="Settings" />
    </SafeAreaView>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    container: {flex: 1, backgroundColor: theme.background},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 8,
      gap: 12,
    },
    title: {fontFamily: fonts.bold, fontSize: 26, color: theme.text, flex: 1},
    content: {paddingHorizontal: 24, paddingBottom: 40},
    sectionTitle: {
      fontFamily: fonts.mono,
      fontSize: 11,
      letterSpacing: 2,
      color: theme.textMuted,
      textTransform: 'uppercase',
      marginTop: 20,
      marginBottom: 8,
    },
    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.medium,
      padding: 16,
      gap: 8,
    },
    value: {fontFamily: fonts.medium, fontSize: 15, color: theme.text},
    hint: {
      fontFamily: fonts.regular,
      fontSize: 12,
      color: theme.textMuted,
      lineHeight: 18,
    },
    buttons: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
    button: {
      backgroundColor: theme.primary,
      borderRadius: radius.small,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    buttonText: {fontFamily: fonts.bold, color: theme.onPrimary},
    buttonSecondary: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.small,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    buttonSecondaryText: {fontFamily: fonts.medium, color: theme.primary},
  });
