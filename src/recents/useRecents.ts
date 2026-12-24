import {useCallback, useEffect, useState} from 'react';
import {Alert} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {loadRecents} from './recents';
import type {RecentFile} from './recents';
import {isExpired, isTemporary} from './temp';
import {fileExists, openFile} from '../native/StorageAccess';
import {t} from '../i18n';

/**
 * Ultimi file salvati, ricaricati ogni volta che la schermata torna in primo
 * piano (es. dopo un salvataggio), con l'elenco di quelli non più trovati.
 */
export function useRecents() {
  const [recents, setRecents] = useState<RecentFile[]>([]);
  // id dei file che non esistono più nella destinazione (cancellati o spostati).
  const [missing, setMissing] = useState<Set<string>>(new Set());

  // Ora corrente per il tempo rimasto alle copie temporanee: si aggiorna ogni
  // minuto e toglie dall'elenco quelle che scadono a schermata aperta.
  const [now, setNow] = useState(Date.now);
  const hasTemporary = recents.some(isTemporary);
  useEffect(() => {
    if (!hasTemporary) {
      return;
    }
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      setRecents(list =>
        list.some(r => isExpired(r, time))
          ? list.filter(r => !isExpired(r, time))
          : list,
      );
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [hasTemporary]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadRecents().then(async list => {
        if (!active) {
          return;
        }
        setNow(Date.now());
        setRecents(list);
        const checks = await Promise.all(list.map(r => fileExists(r.uri)));
        if (active) {
          setMissing(new Set(list.filter((_, i) => !checks[i]).map(r => r.id)));
        }
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const open = useCallback(
    async (item: RecentFile) => {
      if (missing.has(item.id)) {
        Alert.alert(t('fileMissing'), t('fileMissingHint'));
        return;
      }
      try {
        await openFile(item.uri, item.mimeType);
      } catch {
        Alert.alert(t('error'), t('openError'));
      }
    },
    [missing],
  );

  return {recents, setRecents, missing, open, now};
}
