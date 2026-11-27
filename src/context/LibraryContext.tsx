import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from './AuthContext';
import { loadLocalState, parseLocalAudioFile, saveLocalState } from '../audio/localMusic';
import type {
  AlbumItem,
  ArtistItem,
  GenreItem,
  LocalPlaylist,
  LocalTrack,
  PlaylistItem,
  SongItem,
} from '../types';

interface CatalogData {
  featuredBanner: SongItem | null;
  trending: SongItem[];
  newReleases: SongItem[];
  recommendations: SongItem[];
  songs: SongItem[];
  artists: ArtistItem[];
  albums: AlbumItem[];
  genres: GenreItem[];
  playlists: PlaylistItem[];
  announcements: Array<{ id: number; title: string; body: string; createdAt: string }>;
}

interface UserLibraryData {
  likedSongIds: number[];
  savedAlbumIds: number[];
  followedArtistIds: number[];
  followedPlaylistIds: number[];
  likedSongs: SongItem[];
  savedAlbums: AlbumItem[];
  followedArtists: ArtistItem[];
  myPlaylists: PlaylistItem[];
  followedPlaylists: PlaylistItem[];
  recentlyPlayed: SongItem[];
  listeningHistory: Array<SongItem & { historyId: number; playedAt: string }>;
}

interface LibraryContextValue {
  catalog: CatalogData;
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  library: UserLibraryData;
  refreshLibrary: () => Promise<void>;
  toggleFavourite: (itemType: 'song' | 'album' | 'playlist', targetId: number) => Promise<boolean>;
  toggleFollow: (targetType: 'artist' | 'playlist', targetId: number) => Promise<boolean>;
  createPlaylist: (payload: { title: string; description?: string; isPublic?: boolean; coverUrl?: string | null }) => Promise<PlaylistItem>;
  addSongToPlaylist: (playlistId: number, songId: number) => Promise<void>;
  // Local device music (strictly separate from online streaming library)
  localTracks: LocalTrack[];
  localPlaylists: LocalPlaylist[];
  localFavouriteIds: string[];
  localRecentIds: string[];
  addLocalFiles: (files: FileList | File[]) => Promise<number>;
  removeLocalTrack: (localId: string) => void;
  clearLocalTracks: () => void;
  toggleLocalFavourite: (localId: string) => void;
  recordLocalPlay: (localId: string) => void;
  createLocalPlaylist: (name: string) => void;
  addTrackToLocalPlaylist: (playlistId: string, localId: string) => void;
  deleteLocalPlaylist: (playlistId: string) => void;
  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const EMPTY_CATALOG: CatalogData = {
  featuredBanner: null,
  trending: [],
  newReleases: [],
  recommendations: [],
  songs: [],
  artists: [],
  albums: [],
  genres: [],
  playlists: [],
  announcements: [],
};

const EMPTY_LIBRARY: UserLibraryData = {
  likedSongIds: [],
  savedAlbumIds: [],
  followedArtistIds: [],
  followedPlaylistIds: [],
  likedSongs: [],
  savedAlbums: [],
  followedArtists: [],
  myPlaylists: [],
  followedPlaylists: [],
  recentlyPlayed: [],
  listeningHistory: [],
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { token, isAuthenticated } = useAuth();
  const [catalog, setCatalog] = useState<CatalogData>(EMPTY_CATALOG);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [library, setLibrary] = useState<UserLibraryData>(EMPTY_LIBRARY);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Local device library state
  const [localTracks, setLocalTracks] = useState<LocalTrack[]>([]);
  const [localPlaylists, setLocalPlaylists] = useState<LocalPlaylist[]>([]);
  const [localFavouriteIds, setLocalFavouriteIds] = useState<string[]>([]);
  const [localRecentIds, setLocalRecentIds] = useState<string[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await apiFetch<CatalogData>('/api/catalog/home', { token });
      setCatalog(data);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog');
    } finally {
      setCatalogLoading(false);
    }
  }, [token]);

  const refreshLibrary = useCallback(async () => {
    if (!token || !isAuthenticated) {
      setLibrary(EMPTY_LIBRARY);
      return;
    }
    try {
      const data = await apiFetch<UserLibraryData>('/api/library', { token });
      setLibrary(data);
    } catch {
      // Ignore silent failure
    }
  }, [token, isAuthenticated]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  // Load persisted local playlists & local favs metadata from IndexedDB
  useEffect(() => {
    loadLocalState().then((res) => {
      setLocalPlaylists(res.playlists);
      setLocalFavouriteIds(res.favouriteIds);
      setLocalRecentIds(res.recentIds);
    });
  }, []);

  useEffect(() => {
    saveLocalState(localPlaylists, localFavouriteIds, localRecentIds);
  }, [localPlaylists, localFavouriteIds, localRecentIds]);

  const toggleFavourite = useCallback(
    async (itemType: 'song' | 'album' | 'playlist', targetId: number) => {
      if (!token) {
        showToast('Sign in to save favourites to your MUSIQ library.');
        return false;
      }
      const res = await apiFetch<{ favourited: boolean }>('/api/library/favourite', {
        method: 'POST',
        token,
        body: JSON.stringify({ itemType, targetId }),
      });
      await refreshLibrary();
      showToast(res.favourited ? 'Added to Favourites' : 'Removed from Favourites');
      return res.favourited;
    },
    [token, refreshLibrary, showToast]
  );

  const toggleFollow = useCallback(
    async (targetType: 'artist' | 'playlist', targetId: number) => {
      if (!token) {
        showToast('Sign in to follow artists and playlists.');
        return false;
      }
      const res = await apiFetch<{ following: boolean }>('/api/library/follow', {
        method: 'POST',
        token,
        body: JSON.stringify({ targetType, targetId }),
      });
      await refreshLibrary();
      showToast(res.following ? 'Added to your followed library' : 'Unfollowed');
      return res.following;
    },
    [token, refreshLibrary, showToast]
  );

  const createPlaylist = useCallback(
    async (payload: { title: string; description?: string; isPublic?: boolean; coverUrl?: string | null }) => {
      if (!token) throw new Error('Sign in required to create playlists.');
      const res = await apiFetch<{ playlist: PlaylistItem }>('/api/playlists', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      await refreshLibrary();
      await refreshCatalog();
      showToast(`Playlist "${res.playlist.title}" created`);
      return res.playlist;
    },
    [token, refreshLibrary, refreshCatalog, showToast]
  );

  const addSongToPlaylist = useCallback(
    async (playlistId: number, songId: number) => {
      if (!token) {
        showToast('Sign in to add songs to playlists.');
        return;
      }
      await apiFetch(`/api/playlists/${playlistId}/songs`, {
        method: 'POST',
        token,
        body: JSON.stringify({ songId }),
      });
      await refreshLibrary();
      showToast('Track added to playlist');
    },
    [token, refreshLibrary, showToast]
  );

  // Local device music handlers
  const addLocalFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) =>
      /\.(mp3|wav|m4a|flac|aac|ogg)$/i.test(f.name) || f.type.startsWith('audio/')
    );
    const parsed: LocalTrack[] = [];
    for (const file of fileArray) {
      try {
        parsed.push(await parseLocalAudioFile(file));
      } catch {
        // Skip unreadable files
      }
    }
    setLocalTracks((prev) => {
      const existing = new Set(prev.map((t) => t.localId));
      const fresh = parsed.filter((p) => !existing.has(p.localId));
      return [...fresh, ...prev];
    });
    return parsed.length;
  }, []);

  const removeLocalTrack = useCallback((localId: string) => {
    setLocalTracks((prev) => {
      const found = prev.find((t) => t.localId === localId);
      if (found?.objectUrl) URL.revokeObjectURL(found.objectUrl);
      if (found?.coverUrl) URL.revokeObjectURL(found.coverUrl);
      return prev.filter((t) => t.localId !== localId);
    });
  }, []);

  const clearLocalTracks = useCallback(() => {
    setLocalTracks((prev) => {
      prev.forEach((t) => {
        if (t.objectUrl) URL.revokeObjectURL(t.objectUrl);
        if (t.coverUrl) URL.revokeObjectURL(t.coverUrl);
      });
      return [];
    });
  }, []);

  const toggleLocalFavourite = useCallback((localId: string) => {
    setLocalFavouriteIds((prev) =>
      prev.includes(localId) ? prev.filter((id) => id !== localId) : [localId, ...prev]
    );
  }, []);

  const recordLocalPlay = useCallback((localId: string) => {
    setLocalRecentIds((prev) => [localId, ...prev.filter((id) => id !== localId)].slice(0, 30));
  }, []);

  const createLocalPlaylist = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setLocalPlaylists((prev) => [
      { id: `lpl_${Date.now()}`, name: clean, trackIds: [], createdAt: Date.now() },
      ...prev,
    ]);
  }, []);

  const addTrackToLocalPlaylist = useCallback((playlistId: string, localId: string) => {
    setLocalPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId && !pl.trackIds.includes(localId)
          ? { ...pl, trackIds: [...pl.trackIds, localId] }
          : pl
      )
    );
  }, []);

  const deleteLocalPlaylist = useCallback((playlistId: string) => {
    setLocalPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
  }, []);

  return (
    <LibraryContext.Provider
      value={{
        catalog,
        catalogLoading,
        catalogError,
        refreshCatalog,
        library,
        refreshLibrary,
        toggleFavourite,
        toggleFollow,
        createPlaylist,
        addSongToPlaylist,
        localTracks,
        localPlaylists,
        localFavouriteIds,
        localRecentIds,
        addLocalFiles,
        removeLocalTrack,
        clearLocalTracks,
        toggleLocalFavourite,
        recordLocalPlay,
        createLocalPlaylist,
        addTrackToLocalPlaylist,
        deleteLocalPlaylist,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}
