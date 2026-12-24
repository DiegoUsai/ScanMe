import React, {useState, useCallback, useMemo, useRef} from 'react';
import {
  View,
  Image,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
  ScrollView,
  LayoutChangeEvent,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useRecents} from '../recents/useRecents';
import {timeLeft} from '../recents/temp';
import TabBar from '../components/TabBar';
import Icon from '../components/Icon';
import RetroSun from '../components/RetroSun';
import {dark, fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';
import {useSettings} from '../settings/SettingsContext';
import {pickPdf, PdfErrorCode} from '../native/PdfEditor';
import {scan, getErrorCode, ScanErrorCode} from '../native/DocumentScanner';
import {t, LOCALE} from '../i18n';
import type {RootStackParamList} from '../App';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Home'>;

/** Quanti file recenti mostrare in home; gli altri sono nella schermata File. */
const HOME_RECENTS = 3;

/**
 * Home: la scansione è l'azione principale, la modifica di un PDF la seconda.
 * Gli ultimi file restano a portata di mano, l'elenco completo è in "File".
 */
export default function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const [scanning, setScanning] = useState(false);
  const {recents, missing, open, now} = useRecents();
  const {settings} = useSettings();
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [heroWidth, setHeroWidth] = useState(0);
  const onHeroLayout = useCallback(
    (e: LayoutChangeEvent) => setHeroWidth(e.nativeEvent.layout.width),
    [],
  );
  const projectName = (id?: string) =>
    settings.projects.find(p => p.id === id)?.name;

  /** Apre l'editor su un PDF scelto ora. */
  const openEditor = useCallback(async () => {
    try {
      navigation.navigate('EditPdf', {pdf: await pickPdf()});
    } catch (error: unknown) {
      const code = getErrorCode(error);
      if (code === PdfErrorCode.Cancelled) {
        return;
      }
      Alert.alert(
        t('error'),
        code === PdfErrorCode.Protected ? t('pdfProtected') : t('pdfOpenError'),
      );
    }
  }, [navigation]);

  // Il ref blocca i doppi tap prima che lo stato `scanning` venga aggiornato.
  const scanningRef = useRef(false);

  const handleScan = useCallback(async () => {
    if (scanningRef.current) {
      return;
    }
    scanningRef.current = true;
    setScanning(true);
    try {
      const result = await scan();
      if (result.pages.length > 0) {
        navigation.navigate('Preview', {
          pages: result.pages,
          pageSizes: result.pageSizes,
          pdfUri: result.pdfUri,
        });
      }
    } catch (error: unknown) {
      const code = getErrorCode(error);
      if (code === ScanErrorCode.Unavailable) {
        Alert.alert(t('error'), t('scannerUnavailable'));
      } else if (code !== ScanErrorCode.Cancelled) {
        Alert.alert(t('error'), t('scanError'));
      }
    } finally {
      scanningRef.current = false;
      setScanning(false);
    }
  }, [navigation]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme.statusBar} />
      <View style={styles.header}>
        <Text style={styles.kicker}>{t('scanSubtitle').toUpperCase()}</Text>
        <Text style={styles.title}>{t('appName')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={styles.scanCard}
          onLayout={onHeroLayout}
          onPress={handleScan}
          activeOpacity={0.85}
          disabled={scanning}
          accessibilityRole="button"
          accessibilityLabel={t('scanDocument')}
          accessibilityState={{busy: scanning, disabled: scanning}}>
          {heroWidth > 0 && (
            <RetroSun
              width={heroWidth}
              height={HERO_HEIGHT}
              background={theme.hero}
              gridColor={dark.tertiary}
            />
          )}
          <View style={styles.scanFooter}>
            <View style={styles.scanTexts}>
              <Text style={styles.scanTitle}>{t('scan')}</Text>
              <Text style={styles.scanSubtitle}>{t('scanTagline')}</Text>
            </View>
            <View style={styles.scanButton}>
              {scanning ? (
                <ActivityIndicator color={dark.onPrimary} />
              ) : (
                <Icon
                  name="scan"
                  color={dark.onPrimary}
                  size={24}
                  strokeWidth={2.2}
                />
              )}
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.editCard}
          onPress={openEditor}
          disabled={scanning}
          accessibilityRole="button">
          <Icon name="edit" color={theme.tertiary} size={20} />
          <Text style={styles.editText}>{t('editPdf')}</Text>
        </TouchableOpacity>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>
            {t('lastFiles').toUpperCase()}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Files')}
            accessibilityRole="button"
            hitSlop={12}>
            <Text style={styles.seeAll}>{t('seeAll')}</Text>
          </TouchableOpacity>
        </View>

        {recents.length === 0 ? (
          <Text style={styles.empty}>{t('noScans')}</Text>
        ) : (
          recents.slice(0, HOME_RECENTS).map(item => {
            const isPdf = item.mimeType === 'application/pdf';
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.row}
                onPress={() => open(item)}
                onLongPress={() => navigation.navigate('Files')}
                accessibilityRole="button"
                accessibilityHint={t('recentHint')}>
                {item.thumbnail ? (
                  <Image
                    source={{uri: `file://${item.thumbnail}`}}
                    style={styles.thumb}
                  />
                ) : (
                  <View
                    style={[
                      styles.thumb,
                      styles.badge,
                      {
                        backgroundColor: isPdf
                          ? theme.primary
                          : theme.secondary,
                      },
                    ]}>
                    <Text style={styles.badgeText}>
                      {isPdf ? 'PDF' : 'JPG'}
                    </Text>
                  </View>
                )}
                <View style={styles.rowText}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.rowMeta,
                      item.expiresAt !== undefined && styles.rowExpiring,
                      missing.has(item.id) && styles.rowMissing,
                    ]}
                    numberOfLines={1}>
                    {missing.has(item.id)
                      ? t('fileMissing')
                      : item.expiresAt !== undefined
                      ? `${t('tempProject')} · ${t('tempExpires').replace(
                          '{time}',
                          timeLeft(item.expiresAt, now),
                        )}`
                      : [
                          new Date(item.savedAt).toLocaleDateString(LOCALE),
                          projectName(item.projectId),
                          isPdf ? 'PDF' : 'JPG',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
      <TabBar current="Home" />
    </SafeAreaView>
  );
}

const HERO_HEIGHT = 210;

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    container: {flex: 1, backgroundColor: theme.background},
    header: {paddingTop: 16, paddingHorizontal: 24, paddingBottom: 4},
    kicker: {
      fontFamily: fonts.mono,
      fontSize: 11,
      letterSpacing: 2,
      color: theme.textMuted,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 28,
      letterSpacing: -0.5,
      color: theme.text,
    },
    content: {padding: 24, paddingTop: 16, gap: 12},
    // La card resta scura anche nel tema chiaro (colori di `dark`): è il
    // "marchio" della home.
    scanCard: {
      height: HERO_HEIGHT,
      borderRadius: radius.hero,
      backgroundColor: theme.hero,
      borderWidth: 1,
      borderColor: theme.heroBorder,
      overflow: 'hidden',
      justifyContent: 'flex-end',
    },
    scanFooter: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      padding: 18,
      gap: 12,
    },
    scanTexts: {flex: 1},
    scanTitle: {fontFamily: fonts.bold, fontSize: 24, color: theme.heroText},
    scanSubtitle: {fontFamily: fonts.mono, fontSize: 11, color: dark.textMuted},
    scanButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: dark.primary,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 0 24px rgba(255, 138, 76, 0.6)',
    },
    editCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 56,
      borderRadius: radius.medium,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 16,
    },
    editText: {fontFamily: fonts.medium, fontSize: 15, color: theme.text},
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginTop: 10,
    },
    sectionTitle: {
      flex: 1,
      fontFamily: fonts.mono,
      fontSize: 12,
      letterSpacing: 3,
      color: theme.textMuted,
    },
    seeAll: {fontFamily: fonts.medium, fontSize: 13, color: theme.primary},
    empty: {
      fontFamily: fonts.regular,
      color: theme.textMuted,
      textAlign: 'center',
      paddingVertical: 16,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.medium,
      backgroundColor: theme.surface,
    },
    thumb: {width: 40, height: 52, borderRadius: radius.small},
    badge: {alignItems: 'center', justifyContent: 'center'},
    badgeText: {
      fontFamily: fonts.monoBold,
      fontSize: 10,
      color: theme.onPrimary,
    },
    rowText: {flex: 1},
    rowName: {fontFamily: fonts.medium, fontSize: 15, color: theme.text},
    rowMeta: {
      fontFamily: fonts.mono,
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
    },
    rowExpiring: {color: theme.primary},
    rowMissing: {color: theme.danger},
  });
