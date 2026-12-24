const mockFiles = new Map<string, string>();
const mockUnlink = jest.fn(async (_path: string) => undefined);
const mockCp = jest.fn(async (_from: string, _to: string) => true);
const mockMkdir = jest.fn(async (_path: string) => true);
const mockClean = jest.fn(async () => undefined);

jest.mock('react-native-blob-util', () => ({
  fs: {
    dirs: {DocumentDir: '/docs', CacheDir: '/cache'},
    mkdir: (p: string) => mockMkdir(p),
    cp: (a: string, b: string) => mockCp(a, b),
    unlink: (p: string) => mockUnlink(p),
    exists: async (p: string) => mockFiles.has(p),
    readFile: async (p: string) => mockFiles.get(p),
    writeFile: async (p: string, data: string) => mockFiles.set(p, data),
  },
}));
jest.mock('../src/native/StorageAccess', () => ({
  cleanTempStorage: () => mockClean(),
  createThumbnail: async (_source: string, dest: string) => dest,
  copyFileToCache: async (_uri: string, name: string) => `/cache/move/${name}`,
  saveToFolder: async () => 'content://drive/saved',
  hasAccess: async () => true,
  deleteSavedFile: async () => true,
  describeFolder: () => 'Drive',
  StorageErrorCode: {},
}));

import {loadRecents, removeRecent} from '../src/recents/recents';
import type {RecentFile} from '../src/recents/recents';
import {moveRecent, needsMove} from '../src/recents/move';
import {
  createTempCopy,
  deleteTempCopy,
  timeLeft,
  toFileUri,
} from '../src/recents/temp';
import {projectNameError} from '../src/settings/projects';
import type {Settings} from '../src/settings/settings';

const HOUR = 60 * 60 * 1000;
const settings: Settings = {
  defaultFormat: 'pdf',
  projects: [],
  destination: {uri: 'content://drive', name: 'Drive'},
};
const temp = (id: string, expiresAt: number): RecentFile => ({
  id,
  name: 'Bolletta',
  uri: `file:///docs/temp/${expiresAt}-${id}/Bolletta%20%231.pdf`,
  mimeType: 'application/pdf',
  pageCount: 1,
  savedAt: 0,
  destination: 'Temp',
  thumbnail: `/docs/temp/${expiresAt}-${id}/.thumbnail.jpg`,
  expiresAt,
});

beforeEach(() => {
  mockFiles.clear();
  jest.clearAllMocks();
});

describe('copie temporanee', () => {
  it('scadono dopo 24 ore e la scadenza è nel nome della cartella', async () => {
    const before = Date.now();
    const copy = await createTempCopy([
      {uri: 'file:///cache/scan.pdf', name: 'Bolletta #1.pdf'},
    ]);
    expect(copy.expiresAt).toBeGreaterThanOrEqual(before + 24 * HOUR);
    expect(copy.dir).toMatch(new RegExp(`^/docs/temp/${copy.expiresAt}-`));
    expect(mockCp).toHaveBeenCalledWith(
      '/cache/scan.pdf',
      `${copy.dir}/Bolletta #1.pdf`,
    );
    expect(copy.uris).toEqual([`file://${copy.dir}/Bolletta%20%231.pdf`]);
    expect(mockClean).toHaveBeenCalled();
  });

  it('se la copia fallisce non lascia file a metà', async () => {
    mockCp.mockRejectedValueOnce(new Error('disco pieno'));
    await expect(
      createTempCopy([{uri: 'file:///cache/a.pdf', name: 'a.pdf'}]),
    ).rejects.toThrow('disco pieno');
    expect(mockUnlink).toHaveBeenCalledWith(mockMkdir.mock.calls[0][0]);
  });

  it('spariscono dall’elenco alla scadenza, le altre restano', async () => {
    const valid = temp('b', Date.now() + HOUR);
    const saved = {...temp('c', 0), expiresAt: undefined};
    mockFiles.set(
      '/docs/recents.json',
      JSON.stringify([temp('a', Date.now() - 1), valid, saved]),
    );
    expect((await loadRecents()).map(r => r.id)).toEqual(['b', 'c']);
    expect(mockClean).toHaveBeenCalled();
  });

  it('eliminate a mano cancellano anche i file', async () => {
    const entry = temp('a', Date.now() + HOUR);
    mockFiles.set('/docs/recents.json', JSON.stringify([entry]));
    expect(await removeRecent('a')).toEqual([]);
    expect(mockUnlink).toHaveBeenCalledWith(`/docs/temp/${entry.expiresAt}-a`);
  });

  it('non cancella mai fuori dalla cartella temporanea', async () => {
    const entry = temp('a', 1);
    expect(await deleteTempCopy({...entry, uri: 'content://x/1'})).toBe(false);
    expect(
      await deleteTempCopy({...entry, uri: 'file:///docs/temp/../a/b.pdf'}),
    ).toBe(false);
    expect(
      await deleteTempCopy({...entry, uri: 'file:///docs/temp/b.pdf'}),
    ).toBe(false);
    expect(mockUnlink).not.toHaveBeenCalled();
  });

  it('conservate diventano file normali, senza scadenza', async () => {
    const entry = temp('a', Date.now() + HOUR);
    expect(needsMove(entry, undefined, undefined, settings)).toBe(true);
    const {entry: kept, originalRemoved} = await moveRecent(
      entry,
      undefined,
      settings,
    );
    expect(originalRemoved).toBe(true);
    expect(kept.expiresAt).toBeUndefined();
    expect(kept.uri).toBe('content://drive/saved');
    expect(kept.thumbnail).toBe('/docs/thumbnails/a.jpg');
  });
});

describe('testi', () => {
  it('mostra ore e minuti rimasti', () => {
    expect(timeLeft(24 * HOUR, 0)).toBe('24 ore');
    expect(timeLeft(24 * HOUR, 1000)).toBe('24 ore');
    expect(timeLeft(23 * HOUR, 0)).toBe('23 ore');
    expect(timeLeft(HOUR, 0)).toBe('1 ora');
    expect(timeLeft(HOUR, 1)).toBe('59 min');
    expect(timeLeft(1000, 0)).toBe('1 min');
  });
  it('codifica i caratteri speciali del nome', () => {
    expect(toFileUri('/a/50% #2.pdf')).toBe('file:///a/50%25%20%232.pdf');
  });
  it('riserva il nome Temp', () => {
    expect(projectNameError('temp', [])).toBe('duplicate');
  });
});
