import React, {useState, useCallback, useEffect, useRef, useMemo} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  Alert,
} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {t} from '../i18n';
import {
  defaultFileName,
  sanitizeFileName,
  saveToDevice,
  saveToGallery,
  cleanTempFiles,
} from '../utils/files';
import {visiblePageWindow} from '../utils/pageWindow';
import FormatSelector from '../components/FormatSelector';
import {useSettings} from '../settings/SettingsContext';
import type {OutputFormat} from '../settings/settings';
import {
  pickFolder,
  hasAccess,
  saveToFolder,
  deleteSavedFile,
  describeFolder,
  shareFiles,
  StorageErrorCode,
} from '../native/StorageAccess';
import type {FolderDestination} from '../native/StorageAccess';
import {getErrorCode} from '../native/DocumentScanner';
import {addRecent} from '../recents/recents';
import {createTempCopy, timeLeft} from '../recents/temp';
import type {TempCopy} from '../recents/temp';
import {releaseFolderIfUnused} from '../settings/grants';
import {
  findProject,
  projectFolderName,
  projectSubFolders,
  resolveDestination,
} from '../settings/projects';
import type {RootStackParamList} from '../App';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';
import Icon from '../components/Icon';

type Props = NativeStackScreenProps<RootStackParamList, 'Preview'>;

/** Nome del file della pagina `index` (0-based): suffisso "_N" solo se le pagine sono più di una. */
function pageFileName(baseName: string, index: number, total: number): string {
  return total > 1 ? `${baseName}_${index + 1}` : baseName;
}

export default function PreviewScreen({route, navigation}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {pages, pageSizes, pdfUri, projectId: initialProjectId} = route.params;
  const [currentPage, setCurrentPage] = useState(0);
  const size = pageSizes?.[currentPage];
  // Larghezza dell'area di anteprima: ogni pagina del carosello la occupa tutta.
  const [pageWidth, setPageWidth] = useState(0);
  const listRef = useRef<FlatList<string>>(null);
  const [fileName, setFileName] = useState(defaultFileName);
  const [saving, setSaving] = useState(false);
  const {settings} = useSettings();
  // Formato iniziale dalle impostazioni; senza PDF di ML Kit si ripiega su JPG.
  const [format, setFormat] = useState<OutputFormat>(
    settings.defaultFormat === 'pdf' && !pdfUri
      ? 'jpg'
      : settings.defaultFormat,
  );
  // Progetto del salvataggio: se la home è filtrata su un progetto, parte da quello.
  const [projectId, setProjectId] = useState<string | undefined>(
    findProject(settings, initialProjectId)?.id,
  );
  const project = findProject(settings, projectId);
  // Destinazione di questo salvataggio: parte da quella predefinita e si può
  // cambiare qui senza toccare le impostazioni. undefined = Download/ScanMe.
  const [destination, setDestination] = useState<FolderDestination | undefined>(
    settings.destination,
  );
  const formats: OutputFormat[] = pdfUri
    ? ['pdf', 'jpg', 'gallery']
    : ['jpg', 'gallery'];
  // Il ref evita salvataggi doppi se l'utente tocca due volte prima del re-render.
  const savingRef = useRef(false);
  // Cartella scelta solo per questo salvataggio: il suo permesso persistente
  // va rilasciato all'uscita, altrimenti si accumulano (Android ne tiene al
  // massimo 512 per app). Android però tiene un solo permesso per cartella:
  // si rilascia solo se nessun progetto, la predefinita o un file salvato
  // la usa ancora, altrimenti anche loro perderebbero l'accesso.
  const oneOffFolder = useRef<string | undefined>(undefined);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(
    () => () => {
      const uri = oneOffFolder.current;
      if (uri) {
        releaseFolderIfUnused(uri, settingsRef.current);
      }
    },
    [],
  );
  // Sempre l'ultima versione di handleShare, per "Condividi di nuovo".
  const shareRef = useRef<() => void>(() => undefined);
  // Copia temporanea dell'ultima condivisione: condividendo di nuovo lo stesso
  // documento si riusa, invece di riempire "Temp" di doppioni.
  const tempCopy = useRef<(TempCopy & {key: string}) | undefined>(undefined);

  // Le scansioni restano nella cache dell'app finché non vengono rimosse:
  // uscendo dall'anteprima si cancellano pagine JPEG e PDF di ML Kit, per non
  // lasciare documenti personali sul dispositivo. Le copie condivise restano
  // nel progetto "Temp" fino alla scadenza.
  useEffect(() => {
    return () => {
      cleanTempFiles([...pages, ...(pdfUri ? [pdfUri] : [])]);
    };
  }, [pages, pdfUri]);

  /**
   * Esegue un'operazione di salvataggio mostrando l'esito all'utente.
   * Centralizza guardia anti-doppio-tap, gestione errori e ritorno alla Home.
   */
  const runSave = useCallback(
    async (save: (baseName: string) => Promise<void>) => {
      if (savingRef.current) {
        return;
      }
      savingRef.current = true;
      setSaving(true);
      try {
        await save(sanitizeFileName(fileName));
        Alert.alert(t('saved'));
        navigation.goBack();
      } catch (error: unknown) {
        Alert.alert(
          t('error'),
          getErrorCode(error) === StorageErrorCode.PermissionDenied
            ? t('folderAccessLost')
            : t('saveError'),
        );
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [fileName, navigation],
  );

  const handleSave = useCallback(() => {
    runSave(async baseName => {
      let savedUri: string;
      let allUris: string[] = [];
      let mimeType = 'image/jpeg';
      let where: string;
      // Con un progetto i file vanno nella sua posizione: una sottocartella
      // con il suo nome, oppure direttamente la cartella scelta per il progetto.
      // In galleria si usa sempre la sottocartella (Pictures/ScanMe/<nome>).
      const gallerySub = project ? projectFolderName(project) : undefined;
      const subFolders = projectSubFolders(project);
      const target = project
        ? resolveDestination(project, settings.destination)
        : destination;
      // File già scritti: se uno successivo fallisce si cancellano, così un
      // nuovo tentativo non lascia pagine duplicate nella destinazione.
      const created: string[] = [];
      const track = async (pending: Promise<string>) => {
        const uri = await pending;
        created.push(uri);
        return uri;
      };
      try {
        if (format === 'gallery') {
          const uris: string[] = [];
          for (let i = 0; i < pages.length; i++) {
            uris.push(
              await track(
                saveToGallery(
                  pages[i],
                  pageFileName(baseName, i, pages.length),
                  gallerySub,
                ),
              ),
            );
          }
          savedUri = uris[0];
          allUris = uris;
          where = t('galleryFolder');
          if (gallerySub) {
            where = `${where} › ${gallerySub}`;
          }
        } else {
          if (target && !(await hasAccess(target.uri))) {
            throw Object.assign(new Error('Folder access lost'), {
              code: StorageErrorCode.PermissionDenied,
            });
          }
          // Salva un file nella cartella scelta (SAF) o, senza cartella, in Download/ScanMe.
          const write = (source: string, name: string, mime: string) =>
            target
              ? saveToFolder(target, subFolders, name, mime, source)
              : saveToDevice(source, name, mime, subFolders[0]);
          where = [
            target ? describeFolder(target) : t('downloadFolder'),
            ...subFolders,
          ].join(' › ');
          if (format === 'pdf' && pdfUri) {
            mimeType = 'application/pdf';
            savedUri = await track(write(pdfUri, `${baseName}.pdf`, mimeType));
          } else {
            const uris: string[] = [];
            for (let i = 0; i < pages.length; i++) {
              const name = pageFileName(baseName, i, pages.length);
              uris.push(await track(write(pages[i], `${name}.jpg`, mimeType)));
            }
            savedUri = uris[0];
            allUris = uris;
          }
        }
      } catch (error) {
        await Promise.all(created.map(deleteSavedFile));
        throw error;
      }
      // Il file salvato sta nella cartella scelta qui: il permesso va tenuto,
      // altrimenti non si potrebbe più aprirlo dagli ultimi file.
      oneOffFolder.current = undefined;
      // L'elenco degli ultimi file è un di più: se fallisce, il salvataggio resta valido.
      try {
        await addRecent(
          {
            name: baseName,
            uri: savedUri,
            uris: allUris.length > 1 ? allUris : undefined,
            mimeType,
            pageCount: pages.length,
            destination: where,
            projectId: project?.id,
          },
          pages[0],
        );
      } catch {
        // Ignorato.
      }
    });
  }, [
    destination,
    format,
    pages,
    pdfUri,
    project,
    settings.destination,
    runSave,
  ]);

  /** Cambia la destinazione solo per questo salvataggio. */
  const handleChangeDestination = useCallback(() => {
    Alert.alert(t('whereToSave'), undefined, [
      {text: t('cancel'), style: 'cancel'},
      {
        text: t('downloadFolder'),
        onPress: () => setDestination(undefined),
      },
      {
        text: t('chooseFolder'),
        onPress: async () => {
          try {
            const folder = await pickFolder();
            const previous = oneOffFolder.current;
            if (previous && previous !== folder.uri) {
              releaseFolderIfUnused(previous, settingsRef.current);
            }
            oneOffFolder.current = folder.uri;
            setDestination(folder);
          } catch (error: unknown) {
            if (getErrorCode(error) !== StorageErrorCode.Cancelled) {
              Alert.alert(t('error'), t('folderPickError'));
            }
          }
        },
      },
    ]);
  }, []);

  /**
   * Condivide il documento nel formato scelto senza salvarlo in una cartella.
   * Prima ne mette una copia nel progetto "Temp": se l'altra app perde il
   * file, si può condividere di nuovo senza rifare la scansione.
   */
  const handleShare = useCallback(async () => {
    if (savingRef.current) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const baseName = sanitizeFileName(fileName);
    const isPdf = format === 'pdf' && pdfUri !== undefined;
    const mimeType = isPdf ? 'application/pdf' : 'image/jpeg';
    try {
      const key = `${mimeType}/${baseName}`;
      let copy = tempCopy.current;
      if (!copy || copy.key !== key || copy.expiresAt <= Date.now()) {
        const created = await createTempCopy(
          isPdf
            ? [{uri: pdfUri, name: `${baseName}.pdf`}]
            : pages.map((uri, i) => ({
                uri,
                name: `${pageFileName(baseName, i, pages.length)}.jpg`,
              })),
        );
        await addRecent(
          {
            name: baseName,
            uri: created.uris[0],
            uris: created.uris.length > 1 ? created.uris : undefined,
            mimeType,
            pageCount: pages.length,
            destination: t('tempProject'),
            expiresAt: created.expiresAt,
          },
          pages[0],
          // Il punto iniziale evita conflitti: sanitizeFileName lo toglie dai nomi.
          `${created.dir}/.thumbnail.jpg`,
        );
        copy = {...created, key};
        tempCopy.current = copy;
      }
      await shareFiles(copy.uris, mimeType);
      Alert.alert(
        t('tempKept'),
        t('tempKeptHint').replace(
          '{time}',
          timeLeft(copy.expiresAt, Date.now()),
        ),
        [
          {text: t('keepEditing'), style: 'cancel'},
          // WhatsApp con il blocco biometrico può perdere il file mentre si
          // sblocca: a quel punto è aperto e il secondo invio arriva.
          {text: t('shareAgain'), onPress: () => shareRef.current()},
          {text: t('done'), onPress: () => navigation.goBack()},
        ],
      );
    } catch {
      Alert.alert(t('error'), t('shareError'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [fileName, format, pages, pdfUri, navigation]);
  shareRef.current = handleShare;

  const destinationLabel = (() => {
    if (format === 'gallery') {
      const sub = project ? ` › ${projectFolderName(project)}` : '';
      return `${t('galleryFolder')}${sub}`;
    }
    const target = project
      ? resolveDestination(project, settings.destination)
      : destination;
    return [
      target ? describeFolder(target) : t('downloadFolder'),
      ...projectSubFolders(project),
    ].join(' › ');
  })();

  const handlePreviewLayout = useCallback((e: LayoutChangeEvent) => {
    setPageWidth(e.nativeEvent.layout.width);
  }, []);

  // Aggiorna la pagina corrente quando lo swipe si ferma su una nuova pagina.
  const handleScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth <= 0) {
        return;
      }
      const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
      setCurrentPage(Math.min(Math.max(index, 0), pages.length - 1));
    },
    [pageWidth, pages.length],
  );

  const goToPage = useCallback((index: number) => {
    setCurrentPage(index);
    listRef.current?.scrollToIndex({index, animated: true});
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          hitSlop={12}>
          <View style={styles.backButton}>
            <Icon name="back" color={theme.text} />
          </View>
        </TouchableOpacity>
        <Text style={styles.title}>{t('preview')}</Text>
        <View style={styles.headerInfo}>
          <Text style={styles.pageCount}>
            {pages.length} {pages.length === 1 ? t('page') : t('pages')}
          </Text>
          {size?.width && size?.height ? (
            <Text style={styles.pageSize}>
              {size.width} × {size.height} px
            </Text>
          ) : null}
        </View>
      </View>

      {/* Anteprima: carosello orizzontale, una pagina per schermata */}
      <View style={styles.previewContainer} onLayout={handlePreviewLayout}>
        {pageWidth > 0 && (
          <FlatList
            ref={listRef}
            data={pages}
            keyExtractor={(uri, i) => `${i}-${uri}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleScrollEnd}
            getItemLayout={(_, index) => ({
              length: pageWidth,
              offset: pageWidth * index,
              index,
            })}
            // Ogni pagina è un'immagine a piena risoluzione: se ne tengono in
            // memoria poche alla volta per non esaurire la RAM con molte pagine.
            initialNumToRender={1}
            windowSize={3}
            maxToRenderPerBatch={2}
            removeClippedSubviews
            renderItem={({item, index}) => (
              <Image
                source={{uri: item}}
                style={[styles.previewImage, {width: pageWidth}]}
                resizeMode="contain"
                // Con il valore predefinito ("auto") Android ricampiona l'immagine
                // a una risoluzione più bassa prima di mostrarla, e l'anteprima
                // sembra sgranata anche quando il file è nitido.
                resizeMethod="scale"
                accessibilityLabel={`${t('page')} ${index + 1} / ${
                  pages.length
                }`}
              />
            )}
          />
        )}
      </View>

      {/* Indicatore pagine: al massimo 5, centrate sulla pagina corrente */}
      {pages.length > 1 && (
        <View style={styles.dotsContent}>
          {visiblePageWindow(currentPage, pages.length).map(i => (
            <TouchableOpacity
              key={i}
              style={[styles.dot, i === currentPage && styles.dotActive]}
              onPress={() => goToPage(i)}
              accessibilityRole="button"
              accessibilityState={{selected: i === currentPage}}
              accessibilityLabel={`${t('page')} ${i + 1}`}>
              <Text
                style={[
                  styles.dotText,
                  i === currentPage && styles.dotTextActive,
                ]}>
                {i + 1}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* File name input */}
      <View style={styles.fileNameContainer}>
        <Text style={styles.label}>{t('fileName')}</Text>
        <TextInput
          style={styles.fileNameInput}
          value={fileName}
          onChangeText={setFileName}
          selectTextOnFocus
        />
      </View>

      {/* Formato di uscita */}
      <View style={styles.formatContainer}>
        <Text style={styles.label}>{t('exportFormat')}</Text>
        <FormatSelector
          formats={formats}
          value={format}
          onChange={setFormat}
          disabled={saving}
        />
      </View>

      {/* Progetto: sempre visibile, con la scorciatoia per crearne uno */}
      <View style={styles.projectContainer}>
        <Text style={[styles.label, styles.projectLabel]}>{t('project')}</Text>
        <View style={styles.chips}>
          {[undefined, ...settings.projects].map(p => {
            const selected = p?.id === projectId;
            return (
              <TouchableOpacity
                key={p?.id ?? 'none'}
                style={[styles.chip, selected && styles.chipActive]}
                onPress={() => setProjectId(p?.id)}
                disabled={saving}
                accessibilityRole="radio"
                accessibilityState={{checked: selected}}>
                <Text
                  style={[styles.chipText, selected && styles.chipTextActive]}>
                  {p ? p.name : t('noProject')}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[styles.chip, styles.chipAdd]}
            onPress={() => navigation.navigate('Projects')}
            disabled={saving}
            accessibilityRole="button">
            <Text style={styles.chipAddText}>{t('newProject')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Destinazione: la Galleria ha una posizione fissa, un progetto la sua */}
      <View style={styles.destinationRow}>
        <View style={styles.destinationText}>
          <Text style={styles.label}>{t('whereToSave')}</Text>
          <Text style={styles.destinationName} numberOfLines={1}>
            {destinationLabel}
          </Text>
        </View>
        {format !== 'gallery' && !project && (
          <TouchableOpacity
            onPress={handleChangeDestination}
            disabled={saving}
            accessibilityRole="button"
            hitSlop={8}>
            <Text style={styles.changeLink}>{t('change')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Azioni: salva oppure condividi (con copia temporanea) */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.primaryButton, saving && styles.buttonDisabled]}
          onPress={handleSave}
          disabled={saving}
          accessibilityRole="button">
          <Text style={styles.primaryButtonText}>{t('save')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.secondaryButton, saving && styles.buttonDisabled]}
          onPress={handleShare}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={t('shareWithTemp')}>
          <Text style={styles.secondaryButtonText}>{t('share')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    container: {flex: 1, backgroundColor: theme.background},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 16,
      paddingBottom: 8,
      gap: 6,
    },
    backButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {fontFamily: fonts.bold, fontSize: 22, color: theme.text, flex: 1},
    headerInfo: {alignItems: 'flex-end', paddingRight: 12},
    pageCount: {fontFamily: fonts.mono, fontSize: 12, color: theme.textMuted},
    pageSize: {fontFamily: fonts.mono, fontSize: 10, color: theme.textMuted},
    previewContainer: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      marginHorizontal: 24,
      marginVertical: 12,
      borderRadius: radius.medium,
      overflow: 'hidden',
    },
    previewImage: {
      height: '100%',
    },
    dotsContent: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 16,
      gap: 8,
      height: 48,
    },
    dot: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    dotActive: {backgroundColor: theme.primary, borderColor: theme.primary},
    dotText: {fontFamily: fonts.mono, fontSize: 13, color: theme.textMuted},
    dotTextActive: {fontFamily: fonts.monoBold, color: theme.onPrimary},
    fileNameContainer: {
      paddingHorizontal: 24,
      paddingVertical: 12,
    },
    label: {
      fontFamily: fonts.mono,
      fontSize: 11,
      letterSpacing: 2,
      textTransform: 'uppercase',
      color: theme.textMuted,
      marginBottom: 6,
    },
    fileNameInput: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: radius.small,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 15,
      fontFamily: fonts.regular,
      color: theme.text,
    },
    formatContainer: {paddingHorizontal: 24, paddingBottom: 12},
    projectContainer: {paddingBottom: 12},
    projectLabel: {paddingHorizontal: 24},
    // A capo invece dello scorrimento: così si vedono tutti i progetti.
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 24,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.chip,
      borderWidth: 1,
      borderColor: theme.border,
    },
    chipActive: {
      backgroundColor: theme.chipSelected,
      borderColor: theme.chipSelected,
    },
    chipAdd: {
      borderColor: theme.tertiary,
      borderStyle: 'dashed',
    },
    chipAddText: {fontFamily: fonts.bold, fontSize: 13, color: theme.tertiary},
    chipText: {fontFamily: fonts.regular, fontSize: 13, color: theme.text},
    chipTextActive: {fontFamily: fonts.bold, color: theme.chipSelectedText},
    destinationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 24,
      marginBottom: 16,
      padding: 14,
      gap: 12,
      borderRadius: radius.medium,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    destinationText: {flex: 1},
    destinationName: {
      fontFamily: fonts.medium,
      fontSize: 15,
      color: theme.text,
    },
    changeLink: {fontFamily: fonts.bold, fontSize: 14, color: theme.primary},
    actions: {
      flexDirection: 'row',
      gap: 12,
      paddingHorizontal: 24,
      paddingBottom: 24,
    },
    // Il pulsante principale ha il tramonto in entrambi i temi.
    primaryButton: {
      flex: 1,
      borderRadius: radius.medium,
      paddingVertical: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundImage: 'linear-gradient(90deg, #FF8A4C, #FF4F9A)',
      boxShadow: '0 0 20px rgba(255, 79, 154, 0.35)',
    },
    primaryButtonText: {
      fontFamily: fonts.bold,
      color: '#120E2E',
      fontSize: 16,
      textAlign: 'center',
    },
    secondaryButton: {
      flex: 1,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.medium,
      paddingVertical: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryButtonText: {
      fontFamily: fonts.medium,
      color: theme.text,
      fontSize: 15,
      textAlign: 'center',
    },
    buttonDisabled: {opacity: 0.5},
  });
