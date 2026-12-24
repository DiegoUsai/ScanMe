import React, {useState, useCallback, useMemo} from 'react';
import {
  View,
  FlatList,
  Image,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {removeRecent, updateRecent} from '../recents/recents';
import {isTemporary, timeLeft, TEMP_PROJECT_ID} from '../recents/temp';
import {useRecents} from '../recents/useRecents';
import ProjectFilter from '../components/ProjectFilter';
import TabBar from '../components/TabBar';
import {moveRecent, needsMove, describeLocation} from '../recents/move';
import ActionSheet from '../components/ActionSheet';
import type {SheetOption} from '../components/ActionSheet';
import type {Project} from '../settings/settings';
import type {RecentFile} from '../recents/recents';
import {shareFiles, StorageErrorCode} from '../native/StorageAccess';
import {useSettings} from '../settings/SettingsContext';
import {pickPdf, loadPdf, PdfErrorCode} from '../native/PdfEditor';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {getErrorCode} from '../native/DocumentScanner';
import {t, LOCALE} from '../i18n';
import type {RootStackParamList} from '../App';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';
import Icon from '../components/Icon';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Files'>;

/** Tutti gli ultimi file salvati, filtrabili per progetto. */
export default function FilesScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const {recents, setRecents, missing, open: handleOpen, now} = useRecents();
  const {settings} = useSettings();
  // Filtro per progetto: undefined = tutti i file.
  const [filter, setFilter] = useState<string | undefined>(undefined);
  // Il progetto "Temp" compare da solo quando contiene qualcosa.
  const filterProjects = useMemo(
    () =>
      recents.some(isTemporary)
        ? [{id: TEMP_PROJECT_ID, name: t('tempProject')}, ...settings.projects]
        : settings.projects,
    [recents, settings.projects],
  );
  const activeFilter = filterProjects.some(p => p.id === filter)
    ? filter
    : undefined;
  const visibleRecents = activeFilter
    ? recents.filter(r =>
        activeFilter === TEMP_PROJECT_ID
          ? isTemporary(r)
          : r.projectId === activeFilter,
      )
    : recents;
  /** Apre l'editor su un PDF scelto ora o già presente negli ultimi file. */
  const openEditor = useCallback(
    async (uri?: string) => {
      try {
        const pdf = uri ? await loadPdf(uri) : await pickPdf();
        navigation.navigate('EditPdf', {pdf});
      } catch (error: unknown) {
        const code = getErrorCode(error);
        if (code === PdfErrorCode.Cancelled) {
          return;
        }
        Alert.alert(
          t('error'),
          code === PdfErrorCode.Protected
            ? t('pdfProtected')
            : t('pdfOpenError'),
        );
      }
    },
    [navigation],
  );

  const [sheet, setSheet] = useState<{
    title: string;
    subtitle?: string;
    options: SheetOption[];
  } | null>(null);
  const [moving, setMoving] = useState(false);
  const projectName = (item: RecentFile) =>
    isTemporary(item)
      ? t('tempProject')
      : settings.projects.find(p => p.id === item.projectId)?.name;

  /** Sposta il file nella posizione del progetto scelto: è il progetto che comanda. */
  const moveTo = useCallback(
    async (item: RecentFile, target: Project | undefined) => {
      const from = settings.projects.find(p => p.id === item.projectId);
      if (!needsMove(item, from, target, settings)) {
        return;
      }
      setMoving(true);
      try {
        const {entry, originalRemoved} = await moveRecent(
          item,
          target,
          settings,
        );
        setRecents(await updateRecent(entry));
        if (!originalRemoved) {
          Alert.alert(t('movedCopyOnly'), t('movedCopyOnlyHint'));
        }
      } catch (error: unknown) {
        Alert.alert(
          t('error'),
          getErrorCode(error) === StorageErrorCode.PermissionDenied
            ? t('folderAccessLost')
            : t('moveError'),
        );
      } finally {
        setMoving(false);
      }
    },
    [settings, setRecents],
  );

  const chooseProject = useCallback(
    (item: RecentFile) => {
      setSheet({
        title: isTemporary(item) ? t('keepFile') : t('moveToProject'),
        subtitle: isTemporary(item)
          ? t('keepFileHint')
          : t('moveToProjectHint'),
        options: [undefined, ...settings.projects].map(p => ({
          label: p ? p.name : t('noProject'),
          detail: describeLocation(p, settings),
          selected: !isTemporary(item) && p?.id === item.projectId,
          onPress: () => moveTo(item, p),
        })),
      });
    },
    [settings, moveTo],
  );

  const handleMore = useCallback(
    (item: RecentFile) => {
      const isMissing = missing.has(item.id);
      const isPdf = item.mimeType === 'application/pdf';
      const options: SheetOption[] = [];
      if (!isMissing) {
        options.push({
          label: isTemporary(item) ? t('keepFile') : t('moveToProject'),
          onPress: () => chooseProject(item),
        });
        if (isPdf) {
          options.push({
            label: t('editPages'),
            onPress: () => openEditor(item.uri),
          });
        }
        options.push({
          label: t('share'),
          onPress: () =>
            shareFiles(item.uris ?? [item.uri], item.mimeType).catch(() =>
              Alert.alert(t('error'), t('shareError')),
            ),
        });
      }
      options.push({
        label: isTemporary(item) ? t('deleteNow') : t('removeFromList'),
        destructive: true,
        onPress: async () => setRecents(await removeRecent(item.id)),
      });
      setSheet({title: item.name, subtitle: item.destination, options});
    },
    [missing, openEditor, chooseProject, setRecents],
  );
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('filesAndProjects')}</Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.navigate('Projects')}
          accessibilityRole="button"
          accessibilityLabel={t('projects')}
          hitSlop={8}>
          <Icon name="folder" color={theme.primary} size={18} />
          <Text style={styles.headerButtonText}>{t('projects')}</Text>
        </TouchableOpacity>
      </View>
      {recents.length === 0 ? (
        <View style={styles.body}>
          <Text style={styles.emptyText}>{t('noScans')}</Text>
        </View>
      ) : (
        <FlatList
          style={styles.list}
          data={visibleRecents}
          keyExtractor={item => item.id}
          ListHeaderComponent={
            <View>
              {filterProjects.length > 0 && (
                <View style={styles.filter}>
                  <ProjectFilter
                    projects={filterProjects}
                    value={activeFilter}
                    onChange={setFilter}
                    onManage={() => navigation.navigate('Projects')}
                  />
                </View>
              )}
              {activeFilter === TEMP_PROJECT_ID && (
                <Text style={styles.tempInfo}>{t('tempInfo')}</Text>
              )}
            </View>
          }
          ListEmptyComponent={
            <Text style={styles.emptyFilter}>{t('noScansInProject')}</Text>
          }
          renderItem={({item}) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => handleOpen(item)}
              onLongPress={() => handleMore(item)}
              accessibilityRole="button"
              accessibilityHint={t('recentHint')}>
              {item.thumbnail ? (
                <Image
                  source={{uri: `file://${item.thumbnail}`}}
                  style={styles.thumb}
                />
              ) : (
                <View style={[styles.thumb, styles.thumbEmpty]} />
              )}
              <View style={styles.rowText}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {item.name}
                </Text>
                {projectName(item) ? (
                  <View style={styles.projectBadge}>
                    <Text style={styles.projectBadgeText} numberOfLines={1}>
                      {projectName(item)}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.rowMeta} numberOfLines={1}>
                  {new Date(item.savedAt).toLocaleDateString(LOCALE)} ·{' '}
                  {item.pageCount}{' '}
                  {item.pageCount === 1 ? t('page') : t('pages')} ·{' '}
                  {item.mimeType === 'application/pdf' ? 'PDF' : 'JPG'}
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
                    ? t('tempExpires').replace(
                        '{time}',
                        timeLeft(item.expiresAt, now),
                      )
                    : item.destination}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleMore(item)}
                accessibilityRole="button"
                accessibilityLabel={t('moreActions')}
                hitSlop={12}>
                <View style={styles.more}>
                  <Icon name="more" color={theme.textMuted} size={20} />
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}
      <TabBar current="Files" />
      <ActionSheet
        visible={sheet !== null}
        title={sheet?.title}
        subtitle={sheet?.subtitle}
        options={sheet?.options ?? []}
        onClose={() => setSheet(null)}
      />
      {moving && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.overlayText}>{t('moving')}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    container: {flex: 1, backgroundColor: theme.background},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 16,
      paddingHorizontal: 24,
      paddingBottom: 8,
      gap: 12,
    },
    title: {fontFamily: fonts.bold, fontSize: 26, color: theme.text, flex: 1},
    filter: {paddingTop: 12},
    headerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: radius.small,
      borderWidth: 1,
      borderColor: theme.border,
    },
    headerButtonText: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: theme.text,
    },
    body: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 40,
    },
    list: {flex: 1},
    emptyFilter: {
      fontFamily: fonts.regular,
      textAlign: 'center',
      color: theme.textMuted,
      padding: 32,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 24,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 12,
      borderRadius: radius.medium,
      backgroundColor: theme.surface,
    },
    thumb: {
      width: 44,
      height: 58,
      borderRadius: radius.small,
      backgroundColor: theme.border,
    },
    thumbEmpty: {borderWidth: 1, borderColor: theme.border},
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
    tempInfo: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 19,
      color: theme.textMuted,
      marginHorizontal: 24,
      marginBottom: 12,
    },
    projectBadge: {
      alignSelf: 'flex-start',
      borderRadius: radius.chip,
      borderWidth: 1,
      borderColor: theme.tertiary,
      paddingHorizontal: 8,
      paddingVertical: 1,
      marginTop: 3,
    },
    projectBadgeText: {
      fontFamily: fonts.medium,
      fontSize: 12,
      color: theme.tertiary,
    },
    overlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 12,
    },
    overlayText: {fontFamily: fonts.bold, color: '#FFFFFF', fontSize: 16},
    more: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      fontFamily: fonts.regular,
      fontSize: 16,
      color: theme.textMuted,
      textAlign: 'center',
      lineHeight: 24,
    },
  });
