import { useState } from 'react';
import { Lock, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { SongRow } from '../components/SongRow';
import type { AppRoute, SongItem } from '../types';

interface LibraryPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenArtist: (slug: string) => void;
  onOpenAlbum: (slug: string) => void;
  onOpenPlaylist: (idOrSlug: string | number) => void;
  onAddToPlaylist: (song: SongItem) => void;
}

export function LibraryPage({
  onNavigate,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onAddToPlaylist,
}: LibraryPageProps) {
  const { isAuthenticated, token } = useAuth();
  const { library, refreshLibrary, createPlaylist, showToast } = useLibrary();
  const [tab, setTab] = useState<'liked' | 'artists' | 'albums' | 'playlists' | 'followed' | 'recent' | 'history'>('liked');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [plTitle, setPlTitle] = useState('');
  const [plDesc, setPlDesc] = useState('');
  const [plPublic, setPlPublic] = useState(true);
  const [plCover, setPlCover] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-8 text-center space-y-4">
        <Lock className="w-8 h-8 text-[var(--musiq-accent)] mx-auto" />
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Sign in to access My Library</h1>
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">
          Your liked songs, playlists, favourite artists, and cross-device listening history are synchronized to your MUSIQ account.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('signup')}
            className="px-5 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm"
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-sm font-semibold text-zinc-900 dark:text-white"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPlCover(reader.result);
    };
    reader.readAsDataURL(f);
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plTitle.trim() || creating) return;
    setCreating(true);
    try {
      await createPlaylist({
        title: plTitle.trim(),
        description: plDesc.trim(),
        isPublic: plPublic,
        coverUrl: plCover,
      });
      setPlTitle('');
      setPlDesc('');
      setPlCover(null);
      setShowCreateModal(false);
    } finally {
      setCreating(false);
    }
  };

  const tabs: Array<{ id: typeof tab; label: string; count: number }> = [
    { id: 'liked', label: 'Liked Songs', count: library.likedSongs.length },
    { id: 'playlists', label: 'My Playlists', count: library.myPlaylists.length },
    { id: 'followed', label: 'Followed Playlists', count: library.followedPlaylists.length },
    { id: 'artists', label: 'Favourite Artists', count: library.followedArtists.length },
    { id: 'albums', label: 'Saved Albums', count: library.savedAlbums.length },
    { id: 'recent', label: 'Recently Played', count: library.recentlyPlayed.length },
    { id: 'history', label: 'Listening History', count: library.listeningHistory.length },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">My Library</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Synchronized across your MUSIQ sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Playlist
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)]'
                : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-600 dark:text-[#A1A1AA]'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'liked' && (
        <div className="space-y-2">
          {library.likedSongs.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6">
              Tap the heart icon on any track to save it to your Liked Songs.
            </p>
          ) : (
            library.likedSongs.map((s, idx) => (
              <SongRow
                key={s.id}
                song={s}
                index={idx}
                queueContext={library.likedSongs}
                onArtistClick={onOpenArtist}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {library.myPlaylists.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6">
              You have not created any playlists yet. Click "New Playlist" to build one.
            </p>
          ) : (
            library.myPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenPlaylist(pl.id)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3.5 flex items-center gap-3.5 text-left hover:border-[var(--musiq-accent)]"
              >
                <Artwork src={pl.coverUrl} alt={pl.title} className="w-16 h-16" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{pl.title}</div>
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                    {pl.isPublic ? 'Public' : 'Private'}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'followed' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {library.followedPlaylists.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6">No followed playlists yet.</p>
          ) : (
            library.followedPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenPlaylist(pl.shareSlug)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3.5 flex items-center gap-3.5 text-left hover:border-[var(--musiq-accent)]"
              >
                <Artwork src={pl.coverUrl} alt={pl.title} className="w-16 h-16" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{pl.title}</div>
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{pl.description}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'artists' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {library.followedArtists.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6 col-span-full">No favourite artists followed yet.</p>
          ) : (
            library.followedArtists.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenArtist(a.slug)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-center hover:border-[var(--musiq-accent)]"
              >
                <Artwork src={a.avatarUrl} alt={a.name} className="w-full aspect-square mb-2.5" rounded="rounded-full" />
                <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{a.name}</div>
                <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{a.country}</div>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {library.savedAlbums.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6 col-span-full">No saved albums yet.</p>
          ) : (
            library.savedAlbums.map((al) => (
              <button
                key={al.id}
                type="button"
                onClick={() => onOpenAlbum(al.slug)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-left hover:border-[var(--musiq-accent)]"
              >
                <Artwork src={al.coverUrl} alt={al.title} className="w-full aspect-square mb-2.5" />
                <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{al.title}</div>
                <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{al.artistName}</div>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'recent' && (
        <div className="space-y-1">
          {library.recentlyPlayed.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6">Play any song to populate your recently played list.</p>
          ) : (
            library.recentlyPlayed.map((s, idx) => (
              <SongRow
                key={s.id}
                song={s}
                index={idx}
                queueContext={library.recentlyPlayed}
                onArtistClick={onOpenArtist}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          {library.listeningHistory.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/library/history', { method: 'DELETE', token });
                  await refreshLibrary();
                  showToast('Listening history cleared');
                }}
                className="text-xs text-red-500 hover:underline inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Listening History
              </button>
            </div>
          )}
          <div className="space-y-1">
            {library.listeningHistory.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-6">Listening history is empty.</p>
            ) : (
              library.listeningHistory.map((h, idx) => (
                <SongRow
                  key={h.historyId}
                  song={h}
                  index={idx}
                  queueContext={library.listeningHistory}
                  onArtistClick={onOpenArtist}
                  onAddToPlaylist={onAddToPlaylist}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Create Playlist Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePlaylist}
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Create Playlist</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-zinc-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Title</label>
              <input
                type="text"
                required
                value={plTitle}
                onChange={(e) => setPlTitle(e.target.value)}
                placeholder="Late Night Drive"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#121212] border border-zinc-300 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Description</label>
              <textarea
                rows={2}
                value={plDesc}
                onChange={(e) => setPlDesc(e.target.value)}
                placeholder="Describe this playlist..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#121212] border border-zinc-300 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-300 dark:border-[#292929] text-xs font-medium text-zinc-700 dark:text-white">
                <Upload className="w-3.5 h-3.5" />
                {plCover ? 'Cover Selected' : 'Upload Artwork'}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleCoverUpload} className="hidden" />
              </label>
              <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-[#A1A1AA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={plPublic}
                  onChange={(e) => setPlPublic(e.target.checked)}
                  className="accent-[var(--musiq-accent)]"
                />
                Public playlist
              </label>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm"
            >
              {creating ? 'Creating...' : 'Create Playlist'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
