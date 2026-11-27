import { useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  HardDrive,
  Heart,
  ListPlus,
  Pause,
  Play,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { formatDuration } from '../components/SongRow';

export function LocalMusicPage() {
  const {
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
    showToast,
  } = useLibrary();

  const { currentTrack, isPlaying, playLocalTrack, togglePlayPause } = useAudioEngine();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'favourites' | 'recent' | 'playlists'>('all');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [pickerTrackId, setPickerTrackId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const count = await addLocalFiles(files);
    showToast(count > 0 ? `Loaded ${count} local audio file(s) from device` : 'No supported MP3/WAV/M4A/FLAC files found');
  };

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base = localTracks;
    if (activeTab === 'favourites') {
      base = localTracks.filter((t) => localFavouriteIds.includes(t.localId));
    } else if (activeTab === 'recent') {
      base = localRecentIds
        .map((id) => localTracks.find((t) => t.localId === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t));
    }
    if (!q) return base;
    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [activeTab, localFavouriteIds, localRecentIds, localTracks, search]);

  const handlePlayLocal = (track: (typeof localTracks)[number], context: typeof localTracks) => {
    const isCurrent = currentTrack?.kind === 'local' && currentTrack.localId === track.localId;
    if (isCurrent) {
      togglePlayPause();
    } else {
      recordLocalPlay(track.localId);
      playLocalTrack(track, context);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-[var(--musiq-accent)]">
            <HardDrive className="w-4 h-4" />
            On-Device Audio Player · Separate from Online Library
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white mt-1">Local Music</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1 max-w-2xl">
            Play MP3, WAV, M4A, and FLAC files directly from your device. Files play locally in your browser without uploading to any server.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".mp3,.wav,.m4a,.flac,.ogg,.aac,audio/*"
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Select Audio Files
          </button>
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs font-semibold text-zinc-800 dark:text-white inline-flex items-center gap-2 whitespace-nowrap hover:border-[var(--musiq-accent)]"
          >
            <FolderOpen className="w-4 h-4" />
            Choose Folder
          </button>
          {localTracks.length > 0 && (
            <button
              type="button"
              onClick={clearLocalTracks}
              className="px-3.5 py-2.5 rounded-xl border border-red-500/30 text-xs font-semibold text-red-500 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Browser Security & Future Native Android Info */}
      <div className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#121212] p-4 flex items-start gap-3 text-xs text-zinc-600 dark:text-[#A1A1AA]">
        <Smartphone className="w-4 h-4 text-[var(--musiq-accent)] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-zinc-900 dark:text-white">Browser File Access & Android Readiness: </span>
          Web browsers restrict automatic background scanning of device folders for your privacy. Use <strong>Select Audio Files</strong> or <strong>Choose Folder</strong> above to load files immediately. In the upcoming React Native / Expo Android build, MUSIQ connects directly to Android <code className="font-mono-nums">MediaStore</code> with user permission.
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `All Local (${localTracks.length})`],
              ['favourites', `Favourites (${localFavouriteIds.length})`],
              ['recent', 'Recently Played'],
              ['playlists', `Local Playlists (${localPlaylists.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                activeTab === id
                  ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)]'
                  : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-600 dark:text-[#A1A1AA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search local songs..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--musiq-accent)]"
          />
        </div>
      </div>

      {/* Local Playlists Tab */}
      {activeTab === 'playlists' ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPlaylistName.trim()) return;
              createLocalPlaylist(newPlaylistName);
              setNewPlaylistName('');
              showToast('Local playlist created');
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="New local playlist name..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs text-zinc-900 dark:text-white"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          </form>

          {localPlaylists.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">No local playlists created yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {localPlaylists.map((pl) => {
                const tracksInPl = pl.trackIds
                  .map((id) => localTracks.find((t) => t.localId === id))
                  .filter((t): t is NonNullable<typeof t> => Boolean(t));
                return (
                  <div
                    key={pl.id}
                    className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{pl.name}</h3>
                        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                          {pl.trackIds.length} track(s) · {tracksInPl.length} currently loaded
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {tracksInPl.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handlePlayLocal(tracksInPl[0], tracksInPl)}
                            className="p-2 rounded-lg bg-[var(--musiq-accent)] text-[#090909]"
                            aria-label="Play local playlist"
                          >
                            <Play className="w-4 h-4 fill-current" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteLocalPlaylist(pl.id)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-500"
                          aria-label="Delete local playlist"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : filteredTracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-[#292929] p-12 text-center space-y-3">
          <Upload className="w-8 h-8 text-zinc-400 mx-auto" />
          <h3 className="text-base font-bold text-zinc-900 dark:text-white">No local audio loaded</h3>
          <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] max-w-md mx-auto">
            Select MP3, WAV, M4A, or FLAC files from your computer or phone storage to extract tags, album artwork, and listen offline through the MUSIQ equalizer.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs"
          >
            Browse Device Audio
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {filteredTracks.map((track, idx) => {
            const isCurrent = currentTrack?.kind === 'local' && currentTrack.localId === track.localId;
            const isFav = localFavouriteIds.includes(track.localId);
            return (
              <div
                key={track.localId}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                  isCurrent
                    ? 'bg-[var(--musiq-accent)]/10 border border-[var(--musiq-accent)]/40'
                    : 'hover:bg-zinc-100 dark:hover:bg-[#191919] border border-transparent'
                }`}
              >
                <span className="w-6 text-right font-mono-nums text-xs text-zinc-400">{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => handlePlayLocal(track, filteredTracks)}
                  className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0"
                >
                  <Artwork src={track.coverUrl} alt={track.title} className="w-11 h-11" />
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    {isCurrent && isPlaying ? (
                      <Pause className="w-4 h-4 text-[var(--musiq-accent)] fill-current" />
                    ) : (
                      <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                    )}
                  </div>
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handlePlayLocal(track, filteredTracks)}
                    className={`block text-left text-sm font-semibold truncate w-full ${
                      isCurrent ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-900 dark:text-white'
                    }`}
                  >
                    {track.title}
                  </button>
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                    {track.artist} · {track.album} · {(track.fileSize / (1024 * 1024)).toFixed(1)} MB
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleLocalFavourite(track.localId)}
                    className={`p-2 rounded-lg ${isFav ? 'text-[var(--musiq-accent)]' : 'text-zinc-400 hover:text-white'}`}
                    aria-label="Favourite local track"
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTrackId(pickerTrackId === track.localId ? null : track.localId)}
                    className="p-2 rounded-lg text-zinc-400 hover:text-white"
                    aria-label="Add to local playlist"
                  >
                    <ListPlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLocalTrack(track.localId)}
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-500"
                    aria-label="Remove local track"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <span className="w-11 text-right font-mono-nums text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    {formatDuration(track.durationSeconds)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Local Playlist Picker */}
      {pickerTrackId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Add to Local Playlist</h3>
              <button type="button" onClick={() => setPickerTrackId(null)} className="text-xs text-zinc-500">
                Close
              </button>
            </div>
            {localPlaylists.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                Switch to the Local Playlists tab first to create a local playlist.
              </p>
            ) : (
              <div className="space-y-2">
                {localPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addTrackToLocalPlaylist(pl.id, pickerTrackId);
                      setPickerTrackId(null);
                      showToast(`Added to ${pl.name}`);
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-900 dark:text-white hover:border-[var(--musiq-accent)]"
                  >
                    {pl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
