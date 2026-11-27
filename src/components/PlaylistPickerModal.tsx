import { useState } from 'react';
import { ListPlus, Plus, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useAuth } from '../context/AuthContext';
import type { SongItem } from '../types';

interface PlaylistPickerModalProps {
  song: SongItem | null;
  onClose: () => void;
}

export function PlaylistPickerModal({ song, onClose }: PlaylistPickerModalProps) {
  const { isAuthenticated } = useAuth();
  const { library, addSongToPlaylist, createPlaylist } = useLibrary();
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);

  if (!song) return null;

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || busy) return;
    setBusy(true);
    try {
      const pl = await createPlaylist({ title: newTitle.trim(), isPublic: true });
      await addSongToPlaylist(pl.id, song.id);
      setNewTitle('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Add to Playlist</h3>
            <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate max-w-xs">
              {song.title} · {song.artistName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isAuthenticated ? (
          <p className="text-sm text-zinc-600 dark:text-[#A1A1AA]">
            Sign in or create a MUSIQ account to save tracks into personal playlists.
          </p>
        ) : (
          <>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {library.myPlaylists.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-2">
                  You have no playlists yet. Create one below.
                </p>
              ) : (
                library.myPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={async () => {
                      await addSongToPlaylist(pl.id, song.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] hover:border-[var(--musiq-accent)] text-left transition-colors"
                  >
                    <span className="text-sm font-medium text-zinc-900 dark:text-white truncate">{pl.title}</span>
                    <ListPlus className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA] shrink-0" />
                  </button>
                ))
              )}
            </div>

            <form onSubmit={handleCreateAndAdd} className="pt-3 border-t border-zinc-200 dark:border-[#292929] flex gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New playlist name..."
                className="flex-1 px-3 py-2 rounded-lg text-sm bg-zinc-100 dark:bg-[#121212] border border-zinc-300 dark:border-[#292929] text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--musiq-accent)]"
              />
              <button
                type="submit"
                disabled={busy || !newTitle.trim()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--musiq-accent)] text-[#090909] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Create
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
