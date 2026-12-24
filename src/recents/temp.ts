import ReactNativeBlobUtil from 'react-native-blob-util';
import {cleanTempStorage} from '../native/StorageAccess';
import {t} from '../i18n';
import type {RecentFile} from './recents';

/**
 * Progetto "Temp": copie dei documenti condivisi, tenute per qualche ora così
 * se l'altra app perde il file non serve rifare la scansione.
 */

/** Per quante ore resta una copia temporanea. */
export const TEMP_HOURS = 24;
/** id del progetto nei filtri: non sta nelle impostazioni, non si può modificare. */
export const TEMP_PROJECT_ID = 'temp';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

function tempRoot(): string {
  return `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/temp`;
}

export function isTemporary(entry: RecentFile): boolean {
  return entry.expiresAt !== undefined;
}

export function isExpired(entry: RecentFile, now: number): boolean {
  return entry.expiresAt !== undefined && entry.expiresAt <= now;
}

/** Tempo rimasto, all'ora più vicina o in minuti nell'ultima ora: "23 ore", "40 min". */
export function timeLeft(expiresAt: number, now: number): string {
  const left = Math.max(0, expiresAt - now);
  if (left >= HOUR) {
    const hours = Math.round(left / HOUR);
    return `${hours} ${hours === 1 ? t('hour') : t('hours')}`;
  }
  return `${Math.max(1, Math.floor(left / MINUTE))} min`;
}

/** Percorso locale come URI `file://`, con i caratteri speciali codificati. */
export function toFileUri(path: string): string {
  return `file://${path.split('/').map(encodeURIComponent).join('/')}`;
}

export interface TempCopy {
  /** Cartella della copia: contiene i file e la miniatura. */
  dir: string;
  uris: string[];
  expiresAt: number;
}

/**
 * Copia i file in una nuova cartella temporanea. La scadenza è nel nome della
 * cartella: è da lì che la legge la pulizia nativa (vedi TempStore.kt).
 */
export async function createTempCopy(
  sources: Array<{uri: string; name: string}>,
): Promise<TempCopy> {
  const expiresAt = Date.now() + TEMP_HOURS * HOUR;
  const random = Math.random().toString(36).slice(2, 8);
  const dir = `${tempRoot()}/${expiresAt}-${random}`;
  await ReactNativeBlobUtil.fs.mkdir(dir);
  try {
    const uris: string[] = [];
    for (const {uri, name} of sources) {
      const path = `${dir}/${name}`;
      await ReactNativeBlobUtil.fs.cp(uri.replace(/^file:\/\//, ''), path);
      uris.push(toFileUri(path));
    }
    // Programma la cancellazione anche ad app chiusa.
    await cleanTempStorage();
    return {dir, uris, expiresAt};
  } catch (error) {
    await deleteDir(dir);
    throw error;
  }
}

/** Cancella subito una copia temporanea; false se non ci si riesce. */
export async function deleteTempCopy(entry: RecentFile): Promise<boolean> {
  const path = decodeURIComponent(entry.uri.replace(/^file:\/\//, ''));
  return deleteDir(path.slice(0, path.lastIndexOf('/')));
}

async function deleteDir(dir: string): Promise<boolean> {
  // Mai cancellare fuori dalla cartella delle copie temporanee.
  if (!dir.startsWith(`${tempRoot()}/`) || dir.includes('..')) {
    return false;
  }
  try {
    await ReactNativeBlobUtil.fs.unlink(dir);
    return true;
  } catch {
    return false;
  }
}
