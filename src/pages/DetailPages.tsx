import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Flag,
  Globe,
  Heart,
  Lock,
  Play,
  Share2,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { SongRow } from '../components/SongRow';
import type { AlbumItem, ArtistItem, PlaylistItem, SongItem } from '../types';

export function ArtistProfilePage({
  slug,
  onOpenAlbum,
  onAddToPlaylist,
}: {
  slug: string;
  onOpenAlbum: (slug: string) => void;
  onAddToPlaylist: (song: SongItem) => void;
}) {
  const { token, isAuthenticated } = useAuth();
  const { toggleFollow, showToast } = useLibrary();
  const { playSong } = useAudioEngine();
  const [data, setData] = useState<{
    artist: ArtistItem;
    songs: SongItem[];
    albums: AlbumItem[];
    followerCount: number;
    isFollowing: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadArtist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<NonNullable<typeof data>>(`/api/catalog/artists/${encodeURIComponent(slug)}`, { token });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [slug, token]);

  useEffect(() => {
    loadArtist();
  }, [loadArtist]);

  if (loading || !data) {
    return <div className="py-12 text-sm text-zinc-500 dark:text-[#A1A1AA]">Loading artist profile...</div>;
  }

  const { artist, songs, albums, followerCount, isFollowing } = data;

  const handleReport = async () => {
    if (!isAuthenticated || !token) {
      showToast('Sign in to report content.');
      return;
    }
    await apiFetch('/api/reports', {
      method: 'POST',
      token,
      body: JSON.stringify({ targetType: 'artist', targetId: artist.id, reason: 'Compliance Review Request' }),
    });
    showToast('Report submitted for moderation review.');
  };

  return (
    <div className="space-y-8">
      {/* Artist Header Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-[#292929] bg-[#121212]">
        <img src={artist.coverUrl} alt={artist.name} className="w-full h-56 sm:h-64 object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/70 to-transparent" />
        <div className="absolute inset-0 p-6 flex flex-col justify-end">
          <div className="flex flex-col sm:flex-row sm:items-end gap-5">
            <Artwork src={artist.avatarUrl} alt={artist.name} className="w-24 h-24 sm:w-28 sm:h-28 border-2 border-white/20" rounded="rounded-full" />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-4xl font-extrabold text-white truncate">{artist.name}</h1>
                {artist.verified && <BadgeCheck className="w-6 h-6 text-[#B7FF45] shrink-0" aria-label="Verified Artist" />}
              </div>
              <div className="text-xs text-zinc-300 flex flex-wrap items-center gap-2">
                <span>{artist.country}</span>
                <span aria-hidden="true">·</span>
                <span>{artist.genres.join(', ')}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">{artist.monthlyListeners.toLocaleString()} monthly listeners</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">{followerCount.toLocaleString()} followers</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {songs.length > 0 && (
                <button
                  type="button"
                  onClick={() => playSong(songs[0], songs)}
                  className="px-5 py-2.5 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Top
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await toggleFollow('artist', artist.id);
                  loadArtist();
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                  isFollowing
                    ? 'border-[#B7FF45] text-[#B7FF45] bg-[#B7FF45]/10'
                    : 'border-white/25 text-white hover:border-[#B7FF45]'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={handleReport}
                className="p-2.5 rounded-xl border border-white/15 text-zinc-300 hover:text-white"
                title="Report artist"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bio & Social Links */}
      <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 flex flex-col sm:flex-row justify-between gap-4">
        <p className="text-sm text-zinc-700 dark:text-zinc-300 max-w-2xl leading-relaxed">{artist.bio}</p>
        {artist.socialLinks && Object.keys(artist.socialLinks).length > 0 && (
          <div className="flex flex-wrap gap-3 items-start shrink-0">
            {Object.entries(artist.socialLinks).map(([key, url]) => (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-zinc-600 dark:text-[#B7FF45] hover:underline capitalize"
              >
                {key}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Popular Songs */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Popular Songs</h2>
        <div className="space-y-1">
          {songs.map((s, idx) => (
            <SongRow key={s.id} song={s} index={idx} queueContext={songs} onAddToPlaylist={onAddToPlaylist} />
          ))}
        </div>
      </section>

      {/* Albums & Singles */}
      {albums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Albums & Singles</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {albums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onOpenAlbum(album.slug)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-left hover:border-[var(--musiq-accent)]"
              >
                <Artwork src={album.coverUrl} alt={album.title} className="w-full aspect-square mb-2.5" />
                <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{album.title}</div>
                <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] capitalize">
                  {album.releaseType} · {album.releaseDate}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function AlbumDetailPage({
  slug,
  onOpenArtist,
  onAddToPlaylist,
}: {
  slug: string;
  onOpenArtist: (slug: string) => void;
  onAddToPlaylist: (song: SongItem) => void;
}) {
  const { library, toggleFavourite } = useLibrary();
  const { playSong } = useAudioEngine();
  const [data, setData] = useState<{ album: AlbumItem; songs: SongItem[] } | null>(null);

  useEffect(() => {
    apiFetch<{ album: AlbumItem; songs: SongItem[] }>(`/api/catalog/albums/${encodeURIComponent(slug)}`).then(setData);
  }, [slug]);

  if (!data) return <div className="py-12 text-sm text-zinc-500 dark:text-[#A1A1AA]">Loading album...</div>;

  const saved = library.savedAlbumIds.includes(data.album.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end">
        <Artwork src={data.album.coverUrl} alt={data.album.title} className="w-44 h-44" rounded="rounded-2xl" />
        <div className="space-y-2 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[var(--musiq-accent)]">
            {data.album.releaseType}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">{data.album.title}</h1>
          <div className="text-sm text-zinc-600 dark:text-[#A1A1AA] flex flex-wrap items-center gap-2">
            {data.album.artistSlug && (
              <button type="button" onClick={() => onOpenArtist(data.album.artistSlug!)} className="font-semibold hover:underline text-zinc-900 dark:text-white">
                {data.album.artistName}
              </button>
            )}
            <span aria-hidden="true">·</span>
            <span>{data.album.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{data.album.releaseDate}</span>
          </div>
          {data.album.description && (
            <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] max-w-xl">{data.album.description}</p>
          )}
          <div className="flex items-center gap-3 pt-2">
            {data.songs.length > 0 && (
              <button
                type="button"
                onClick={() => playSong(data.songs[0], data.songs)}
                className="px-5 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Album
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleFavourite('album', data.album.id)}
              className={`px-4 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                saved
                  ? 'border-[var(--musiq-accent)] text-zinc-900 dark:text-[var(--musiq-accent)]'
                  : 'border-zinc-200 dark:border-[#292929] text-zinc-700 dark:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              {saved ? 'Saved Album' : 'Save Album'}
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        {data.songs.map((song, idx) => (
          <SongRow
            key={song.id}
            song={song}
            index={idx}
            queueContext={data.songs}
            onArtistClick={onOpenArtist}
            onAddToPlaylist={onAddToPlaylist}
          />
        ))}
      </div>
    </div>
  );
}

export function PlaylistDetailPage({
  idOrSlug,
  onOpenArtist,
  onDeleted,
}: {
  idOrSlug: string | number;
  onOpenArtist: (slug: string) => void;
  onDeleted: () => void;
}) {
  const { token } = useAuth();
  const { playSong } = useAudioEngine();
  const { toggleFollow, refreshLibrary, refreshCatalog, showToast } = useLibrary();
  const [data, setData] = useState<{
    playlist: PlaylistItem;
    songs: Array<SongItem & { playlistSongId: number; position: number }>;
    isFollowing: boolean;
    isOwner: boolean;
  } | null>(null);

  const loadPlaylist = useCallback(async () => {
    const res = await apiFetch<NonNullable<typeof data>>(`/api/catalog/playlists/${encodeURIComponent(String(idOrSlug))}`, {
      token,
    });
    setData(res);
  }, [idOrSlug, token]);

  useEffect(() => {
    loadPlaylist();
  }, [loadPlaylist]);

  if (!data) return <div className="py-12 text-sm text-zinc-500 dark:text-[#A1A1AA]">Loading playlist...</div>;

  const { playlist, songs, isFollowing, isOwner } = data;

  const toggleVisibility = async () => {
    if (!token) return;
    await apiFetch(`/api/playlists/${playlist.id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ isPublic: !playlist.isPublic }),
    });
    await loadPlaylist();
    await refreshLibrary();
    showToast(playlist.isPublic ? 'Playlist is now private' : 'Playlist is now public');
  };

  const removeSong = async (songId: number) => {
    if (!token) return;
    await apiFetch(`/api/playlists/${playlist.id}/songs/${songId}`, { method: 'DELETE', token });
    await loadPlaylist();
    showToast('Song removed from playlist');
  };

  const moveSong = async (index: number, dir: -1 | 1) => {
    if (!token) return;
    const target = index + dir;
    if (target < 0 || target >= songs.length) return;
    const copy = [...songs];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await apiFetch(`/api/playlists/${playlist.id}/reorder`, {
      method: 'PUT',
      token,
      body: JSON.stringify({ playlistSongIds: copy.map((s) => s.playlistSongId) }),
    });
    await loadPlaylist();
  };

  const deletePlaylist = async () => {
    if (!token) return;
    await apiFetch(`/api/playlists/${playlist.id}`, { method: 'DELETE', token });
    await refreshLibrary();
    await refreshCatalog();
    showToast('Playlist deleted');
    onDeleted();
  };

  const shareUrl = `${window.location.origin}/?playlist=${playlist.shareSlug}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end">
        <Artwork src={playlist.coverUrl} alt={playlist.title} className="w-44 h-44" rounded="rounded-2xl" />
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-[var(--musiq-accent)]">
            {playlist.isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span>{playlist.isPublic ? 'Public Playlist' : 'Private Playlist'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">{playlist.title}</h1>
          {playlist.description && <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">{playlist.description}</p>}
          <div className="font-mono-nums text-xs text-zinc-500 dark:text-[#A1A1AA]">
            {songs.length} tracks · {playlist.followerCount.toLocaleString()} followers
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {songs.length > 0 && (
              <button
                type="button"
                onClick={() => playSong(songs[0], songs)}
                className="px-5 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" />
                Play All
              </button>
            )}
            {!isOwner && (
              <button
                type="button"
                onClick={async () => {
                  await toggleFollow('playlist', playlist.id);
                  loadPlaylist();
                }}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-800 dark:text-white"
              >
                {isFollowing ? 'Following' : 'Follow Playlist'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
                showToast('Share link copied to clipboard');
              }}
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-800 dark:text-white inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Link
            </button>
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={toggleVisibility}
                  className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-800 dark:text-white"
                >
                  Make {playlist.isPublic ? 'Private' : 'Public'}
                </button>
                <button
                  type="button"
                  onClick={deletePlaylist}
                  className="px-4 py-2.5 rounded-xl border border-red-500/40 text-xs font-semibold text-red-500 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {songs.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">
          This playlist has no tracks yet. Click the + button on any track across MUSIQ to add songs here.
        </p>
      ) : (
        <div className="space-y-1">
          {songs.map((song, idx) => (
            <div key={song.playlistSongId} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <SongRow song={song} index={idx} queueContext={songs} onArtistClick={onOpenArtist} />
              </div>
              {isOwner && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveSong(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSong(idx, 1)}
                    disabled={idx === songs.length - 1}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSong(song.id)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500"
                    title="Remove from playlist"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
