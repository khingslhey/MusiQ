import { Heart, ListMusic, ListPlus, Pause, Play } from 'lucide-react';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from './Artwork';
import type { SongItem } from '../types';

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

interface SongRowProps {
  song: SongItem;
  index?: number;
  queueContext?: SongItem[];
  onArtistClick?: (slug: string) => void;
  onAddToPlaylist?: (song: SongItem) => void;
  compact?: boolean;
}

export function SongRow({
  song,
  index,
  queueContext,
  onArtistClick,
  onAddToPlaylist,
  compact = false,
}: SongRowProps) {
  const { currentTrack, isPlaying, playSong, togglePlayPause, addToQueue } = useAudioEngine();
  const { library, toggleFavourite, showToast } = useLibrary();

  const isCurrent = currentTrack?.kind === 'online' && currentTrack.id === song.id;
  const isLiked = library.likedSongIds.includes(song.id);

  const handlePlay = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playSong(song, queueContext || [song]);
    }
  };

  return (
    <div
      className={`group flex items-center gap-3 sm:gap-4 rounded-xl transition-colors ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2.5'
      } ${
        isCurrent
          ? 'bg-[var(--musiq-accent)]/10 border border-[var(--musiq-accent)]/40'
          : 'hover:bg-zinc-100 dark:hover:bg-[#191919] border border-transparent'
      }`}
    >
      {typeof index === 'number' && (
        <span className="w-6 text-right font-mono-nums text-xs text-zinc-400 dark:text-[#A1A1AA] shrink-0">
          {index + 1}
        </span>
      )}

      <button
        type="button"
        onClick={handlePlay}
        className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--musiq-accent)]"
        aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
      >
        <Artwork src={song.coverUrl} alt={song.title} className="w-11 h-11" />
        <div
          className={`absolute inset-0 bg-black/55 flex items-center justify-center transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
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
          onClick={handlePlay}
          className={`block text-left text-sm font-semibold truncate w-full ${
            isCurrent ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-900 dark:text-white'
          }`}
        >
          {song.title}
        </button>
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
          <button
            type="button"
            onClick={() => onArtistClick?.(song.artistSlug)}
            className="hover:underline truncate"
          >
            {song.artistName}
          </button>
          <span aria-hidden="true">·</span>
          <span className="truncate">{song.genre}</span>
          {song.albumTitle && (
            <>
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className="hidden md:inline truncate">{song.albumTitle}</span>
            </>
          )}
        </div>
      </div>

      <span className="hidden sm:inline font-mono-nums text-xs text-zinc-400 dark:text-[#A1A1AA] shrink-0">
        {song.playCount.toLocaleString()} plays
      </span>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => toggleFavourite('song', song.id)}
          className={`p-2 rounded-lg transition-colors ${
            isLiked
              ? 'text-zinc-900 dark:text-[var(--musiq-accent)]'
              : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
          aria-label={isLiked ? 'Remove from favourites' : 'Add to favourites'}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
        {onAddToPlaylist && (
          <button
            type="button"
            onClick={() => onAddToPlaylist(song)}
            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            aria-label="Add to playlist"
          >
            <ListPlus className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            addToQueue(song);
            showToast(`Queued "${song.title}"`);
          }}
          className="hidden sm:inline-flex p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          aria-label="Add to queue"
          title="Add to queue"
        >
          <ListMusic className="w-4 h-4" />
        </button>
        <span className="w-11 text-right font-mono-nums text-xs text-zinc-500 dark:text-[#A1A1AA]">
          {formatDuration(song.durationSeconds)}
        </span>
      </div>
    </div>
  );
}
