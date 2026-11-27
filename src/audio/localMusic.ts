import type { LocalPlaylist, LocalTrack } from '../types';

const DB_NAME = 'musiq_local_library_v1';
const DB_VERSION = 1;
const STORE_PLAYLISTS = 'local_playlists';
const STORE_META = 'local_meta';

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalState(
  playlists: LocalPlaylist[],
  favouriteIds: string[],
  recentIds: string[]
): Promise<void> {
  try {
    const db = await openLocalDb();
    const tx = db.transaction([STORE_PLAYLISTS, STORE_META], 'readwrite');
    const plStore = tx.objectStore(STORE_PLAYLISTS);
    plStore.clear();
    for (const pl of playlists) plStore.put(pl);
    const metaStore = tx.objectStore(STORE_META);
    metaStore.put({ key: 'favourites', value: favouriteIds });
    metaStore.put({ key: 'recents', value: recentIds });
    db.close();
  } catch {
    // Ignore IndexedDB quota/privacy errors
  }
}

export async function loadLocalState(): Promise<{
  playlists: LocalPlaylist[];
  favouriteIds: string[];
  recentIds: string[];
}> {
  try {
    const db = await openLocalDb();
    const tx = db.transaction([STORE_PLAYLISTS, STORE_META], 'readonly');
    const plReq = tx.objectStore(STORE_PLAYLISTS).getAll();
    const favReq = tx.objectStore(STORE_META).get('favourites');
    const recReq = tx.objectStore(STORE_META).get('recents');

    return await new Promise((resolve) => {
      tx.oncomplete = () => {
        db.close();
        resolve({
          playlists: (plReq.result as LocalPlaylist[]) || [],
          favouriteIds: ((favReq.result as { value?: string[] })?.value) || [],
          recentIds: ((recReq.result as { value?: string[] })?.value) || [],
        });
      };
      tx.onerror = () => {
        db.close();
        resolve({ playlists: [], favouriteIds: [], recentIds: [] });
      };
    });
  } catch {
    return { playlists: [], favouriteIds: [], recentIds: [] };
  }
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeId3Text(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const content = bytes.subarray(1);
  let decoder: TextDecoder;
  if (encoding === 1 || encoding === 2) {
    decoder = new TextDecoder(encoding === 1 ? 'utf-16' : 'utf-16be');
  } else if (encoding === 3) {
    decoder = new TextDecoder('utf-8');
  } else {
    decoder = new TextDecoder('latin1');
  }
  return decoder.decode(content).replace(/\0/g, '').trim();
}

function parseId3v2(buffer: ArrayBuffer): { title?: string; artist?: string; album?: string; coverUrl?: string } {
  const view = new DataView(buffer);
  if (
    view.byteLength < 10 ||
    view.getUint8(0) !== 0x49 ||
    view.getUint8(1) !== 0x44 ||
    view.getUint8(2) !== 0x33
  ) {
    return {};
  }

  const version = view.getUint8(3);
  const tagSize = readSynchsafeInt(view, 6);
  const maxOffset = Math.min(view.byteLength, 10 + tagSize);
  let offset = 10;
  const result: { title?: string; artist?: string; album?: string; coverUrl?: string } = {};

  while (offset + 10 <= maxOffset) {
    const frameId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize = version >= 4 ? readSynchsafeInt(view, offset + 4) : view.getUint32(offset + 4, false);
    if (frameSize <= 0 || offset + 10 + frameSize > maxOffset) break;

    const frameBytes = new Uint8Array(buffer, offset + 10, frameSize);
    if (frameId === 'TIT2') result.title = decodeId3Text(frameBytes);
    else if (frameId === 'TPE1') result.artist = decodeId3Text(frameBytes);
    else if (frameId === 'TALB') result.album = decodeId3Text(frameBytes);
    else if (frameId === 'APIC' && !result.coverUrl && frameBytes.length > 12) {
      let i = 1; // skip encoding byte
      while (i < frameBytes.length && frameBytes[i] !== 0) i++;
      const mime = new TextDecoder('latin1').decode(frameBytes.subarray(1, i)) || 'image/jpeg';
      i += 2; // skip null terminator + picture type byte
      const enc = frameBytes[0];
      if (enc === 1 || enc === 2) {
        while (i + 1 < frameBytes.length && !(frameBytes[i] === 0 && frameBytes[i + 1] === 0)) i += 2;
        i += 2;
      } else {
        while (i < frameBytes.length && frameBytes[i] !== 0) i++;
        i += 1;
      }
      if (i < frameBytes.length) {
        const imgBlob = new Blob([frameBytes.subarray(i)], { type: mime });
        result.coverUrl = URL.createObjectURL(imgBlob);
      }
    }
    offset += 10 + frameSize;
  }

  return result;
}

function getAudioDuration(objectUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = () => {
      audio.src = '';
    };
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
    audio.src = objectUrl;
  });
}

export async function parseLocalAudioFile(file: File): Promise<LocalTrack> {
  const objectUrl = URL.createObjectURL(file);
  const headBuffer = await file.slice(0, 512 * 1024).arrayBuffer();
  const id3 = parseId3v2(headBuffer);
  const durationSeconds = await getAudioDuration(objectUrl);

  const cleanFileTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  let fallbackTitle = cleanFileTitle;
  let fallbackArtist = 'Unknown Artist';
  if (cleanFileTitle.includes(' - ')) {
    const parts = cleanFileTitle.split(' - ');
    fallbackArtist = parts[0].trim() || 'Unknown Artist';
    fallbackTitle = parts.slice(1).join(' - ').trim() || cleanFileTitle;
  }

  return {
    localId: `${file.name}:${file.size}:${file.lastModified}`,
    title: id3.title || fallbackTitle,
    artist: id3.artist || fallbackArtist,
    album: id3.album || 'Local Device Library',
    durationSeconds,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || 'audio/mpeg',
    objectUrl,
    coverUrl: id3.coverUrl,
    addedAt: Date.now(),
  };
}
