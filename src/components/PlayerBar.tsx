import {
  ChevronDown,
  Heart,
  ListMusic,
  ListPlus,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from './Artwork';
import { EqualizerPanel } from './EqualizerPanel';
import { formatDuration } from './SongRow';
import { VisualizerCanvas } from './VisualizerCanvas';
import type { SongItem } from '../types';

interface PlayerBarProps {
  onAddToPlaylist: (song: SongItem) => void;
  onNavigateArtist: (slug: string) => void;
}

export function PlayerBar({ onAddToPlaylist, onNavigateArtist }: PlayerBarProps) {
  const {
    currentTrack,
    queue,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    expandedPlayer,
    setExpandedPlayer,
    showQueueDrawer,
    setShowQueueDrawer,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    removeFromQueue,
    playSong,
    playLocalTrack,
  } = useAudioEngine();

  const { library, toggleFavourite, localFavouriteIds, toggleLocalFavourite } = useLibrary();
  const [expandedTab, setExpandedTab] = useState<'lyrics' | 'equalizer' | 'queue'>('lyrics');

  if (!currentTrack) return null;

  const isLiked =
    currentTrack.kind === 'online'
      ? library.likedSongIds.includes(currentTrack.id)
      : localFavouriteIds.includes(currentTrack.localId);

  const handleToggleLike = () => {
    if (currentTrack.kind === 'online') {
      toggleFavourite('song', currentTrack.id);
    } else {
      toggleLocalFavourite(currentTrack.localId);
    }
  };

  return (
    <>
      {/* Persistent Bottom Music Player */}
      <div className="fixed bottom-14 lg:bottom-0 left-0 right-0 z-40 border-t border-zinc-200 dark:border-[#292929] bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl px-3 sm:px-6 py-2.5">
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between gap-3 sm:gap-6">
          {/* Left: Track Info */}
          <div className="flex items-center gap-3 min-w-0 w-1/3">
            <button
              type="button"
              onClick={() => setExpandedPlayer(true)}
              className="w-11 h-11 rounded-lg overflow-hidden shrink-0 hover:opacity-90 transition-opacity"
              aria-label="Open now playing view"
            >
              <Artwork src={currentTrack.coverUrl} alt={currentTrack.title} className="w-11 h-11" />
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => setExpandedPlayer(true)}
                className="block text-sm font-semibold text-zinc-900 dark:text-white truncate text-left hover:underline"
              >
                {currentTrack.title}
              </button>
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                {currentTrack.kind === 'online' && currentTrack.artistSlug ? (
                  <button
                    type="button"
                    onClick={() => onNavigateArtist(currentTrack.artistSlug!)}
                    className="hover:underline truncate"
                  >
                    {currentTrack.artist}
                  </button>
                ) : (
                  <span className="truncate">{currentTrack.artist}</span>
                )}
                {currentTrack.kind === 'local' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>On Device</span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleLike}
              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${
                isLiked ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              aria-label="Toggle favourite"
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Center: Controls & Scrub Bar */}
          <div className="flex flex-col items-center gap-1.5 flex-1 max-w-xl">
            <div className="flex items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${
                  shuffle ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
                aria-label="Toggle shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={playPrevious}
                className="p-1.5 text-zinc-700 dark:text-zinc-200 hover:text-black dark:hover:text-white"
                aria-label="Previous track"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                className="w-9 h-9 rounded-full bg-[var(--musiq-accent)] text-[#090909] flex items-center justify-center hover:scale-105 transition-transform"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={playNext}
                className="p-1.5 text-zinc-700 dark:text-zinc-200 hover:text-black dark:hover:text-white"
                aria-label="Next track"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${
                  repeat !== 'off' ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
                aria-label={`Repeat mode: ${repeat}`}
              >
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            <div className="w-full hidden sm:flex items-center gap-2">
              <span className="font-mono-nums text-[11px] text-zinc-500 dark:text-[#A1A1AA] w-9 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek audio position"
                className="flex-1 musiq-range"
              />
              <span className="font-mono-nums text-[11px] text-zinc-500 dark:text-[#A1A1AA] w-9">
                {formatDuration(duration)}
              </span>
            </div>
          </div>

          {/* Right: Live Visualizer, Volume, Queue, Expand */}
          <div className="flex items-center justify-end gap-2 sm:gap-3 sm:w-1/3">
            <button
              type="button"
              onClick={() => {
                setExpandedTab('equalizer');
                setExpandedPlayer(true);
              }}
              title="Open Equalizer & Audio Spectrum"
              aria-label="Open equalizer and audio spectrum"
              className="hidden sm:flex items-center w-24 md:w-32 h-8 px-2 rounded-lg border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] hover:border-[var(--musiq-accent)] transition-colors shrink-0 overflow-hidden"
            >
              <VisualizerCanvas height={22} bars={18} gap={2} showPeaks={false} />
            </button>

            <button
              type="button"
              onClick={() => {
                setExpandedTab('equalizer');
                setExpandedPlayer(true);
              }}
              aria-label="Open equalizer and audio spectrum"
              className="flex sm:hidden items-center w-12 h-7 px-1 rounded-md border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] shrink-0 overflow-hidden"
            >
              <VisualizerCanvas height={18} bars={8} gap={1.5} showPeaks={false} />
            </button>

            {currentTrack.kind === 'online' && (
              <button
                type="button"
                onClick={() => onAddToPlaylist(currentTrack.raw)}
                className="hidden md:inline-flex p-2 rounded-lg text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
                aria-label="Add current song to playlist"
              >
                <ListPlus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQueueDrawer(!showQueueDrawer)}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors ${
                showQueueDrawer ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white'
              }`}
              aria-label="Toggle playback queue"
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <div className="hidden md:flex items-center gap-2 w-24">
              <button
                type="button"
                onClick={toggleMute}
                className="text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="w-full musiq-range"
              />
            </div>
            <button
              type="button"
              onClick={() => setExpandedPlayer(true)}
              className="p-2 rounded-lg text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
              aria-label="Expand now playing"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Queue Drawer */}
      {showQueueDrawer && !expandedPlayer && (
        <div className="fixed bottom-24 right-4 z-40 w-80 max-h-96 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-[#292929] flex items-center justify-between">
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">Up Next ({queue.length})</h4>
            <button
              type="button"
              onClick={() => setShowQueueDrawer(false)}
              className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto p-2 space-y-1">
            {queue.map((item, idx) => {
              const active = item.key === currentTrack.key;
              return (
                <div
                  key={`${item.key}-${idx}`}
                  className={`flex items-center gap-2.5 p-2 rounded-lg ${
                    active ? 'bg-[var(--musiq-accent)]/15' : 'hover:bg-zinc-100 dark:hover:bg-[#121212]'
                  }`}
                >
                  <Artwork src={item.coverUrl} alt={item.title} className="w-9 h-9" />
                  <button
                    type="button"
                    onClick={() =>
                      item.kind === 'online' ? playSong(item.raw) : playLocalTrack(item.raw)
                    }
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className={`text-xs font-semibold truncate ${active ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-900 dark:text-white'}`}>
                      {item.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] truncate">{item.artist}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    className="p-1 text-zinc-400 hover:text-red-500"
                    aria-label="Remove from queue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expanded Now-Playing Full Screen Overlay */}
      {expandedPlayer && (
        <div className="fixed inset-0 z-50 bg-zinc-50 dark:bg-[#090909] flex flex-col overflow-y-auto">
          <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-[#292929]">
            <button
              type="button"
              onClick={() => setExpandedPlayer(false)}
              className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
            >
              <ChevronDown className="w-5 h-5" />
              Minimize Player
            </button>
            <div className="text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">
              {currentTrack.kind === 'local' ? 'Local Device Audio' : currentTrack.album || 'MUSIQ Studio Stream'}
            </div>
            <div className="w-24" />
          </div>

          <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Artwork & Controls */}
            <div className="lg:col-span-6 space-y-6">
              <div className="aspect-square max-w-md mx-auto rounded-2xl overflow-hidden border border-zinc-200 dark:border-[#292929] shadow-2xl">
                <Artwork src={currentTrack.coverUrl} alt={currentTrack.title} className="w-full h-full" rounded="rounded-2xl" />
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-white truncate">{currentTrack.title}</h2>
                    <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] truncate">{currentTrack.artist}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    className={`p-2 rounded-lg ${isLiked ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-400'}`}
                  >
                    <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Live Audio Frequency Visualizer */}
                <VisualizerCanvas height={48} bars={44} />

                {/* Scrub */}
                <div className="space-y-1.5">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={Math.min(currentTime, duration || 1)}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="w-full musiq-range"
                  />
                  <div className="flex justify-between font-mono-nums text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    <span>{formatDuration(currentTime)}</span>
                    <span>{formatDuration(duration)}</span>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    className={`p-2 rounded-lg ${shuffle ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-500'}`}
                  >
                    <Shuffle className="w-5 h-5" />
                  </button>
                  <button type="button" onClick={playPrevious} className="p-2 text-zinc-800 dark:text-white">
                    <SkipBack className="w-6 h-6 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    className="w-14 h-14 rounded-full bg-[var(--musiq-accent)] text-[#090909] flex items-center justify-center"
                  >
                    {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
                  </button>
                  <button type="button" onClick={playNext} className="p-2 text-zinc-800 dark:text-white">
                    <SkipForward className="w-6 h-6 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    className={`p-2 rounded-lg ${repeat !== 'off' ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-500'}`}
                  >
                    {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Lyrics / Live EQ / Queue Tabs */}
            <div className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-[#292929] pb-3">
                <button
                  type="button"
                  onClick={() => setExpandedTab('lyrics')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    expandedTab === 'lyrics'
                      ? 'bg-[var(--musiq-accent)] text-[#090909]'
                      : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Lyrics
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedTab('equalizer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    expandedTab === 'equalizer'
                      ? 'bg-[var(--musiq-accent)] text-[#090909]'
                      : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Equalizer
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedTab('queue')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    expandedTab === 'queue'
                      ? 'bg-[var(--musiq-accent)] text-[#090909]'
                      : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Queue ({queue.length})
                </button>
              </div>

              {expandedTab === 'lyrics' && (
                <div className="space-y-4 min-h-[260px]">
                  {currentTrack.kind === 'online' && currentTrack.lyrics ? (
                    <pre className="whitespace-pre-wrap font-display text-lg leading-relaxed text-zinc-800 dark:text-zinc-100">
                      {currentTrack.lyrics}
                    </pre>
                  ) : (
                    <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">
                      No synchronized or licensed lyrics are attached to this track.
                    </p>
                  )}
                  {currentTrack.kind === 'online' && currentTrack.raw.licenseType && (
                    <p className="text-xs text-zinc-400 dark:text-[#A1A1AA] pt-4 border-t border-zinc-200 dark:border-[#292929]">
                      License: {currentTrack.raw.licenseType}
                    </p>
                  )}
                </div>
              )}

              {expandedTab === 'equalizer' && <EqualizerPanel />}

              {expandedTab === 'queue' && (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {queue.map((item, idx) => (
                    <div
                      key={`${item.key}-${idx}`}
                      className={`flex items-center gap-3 p-2.5 rounded-xl ${
                        item.key === currentTrack.key
                          ? 'bg-[var(--musiq-accent)]/10 border border-[var(--musiq-accent)]/30'
                          : 'hover:bg-zinc-100 dark:hover:bg-[#191919]'
                      }`}
                    >
                      <Artwork src={item.coverUrl} alt={item.title} className="w-10 h-10" />
                      <button
                        type="button"
                        onClick={() =>
                          item.kind === 'online' ? playSong(item.raw) : playLocalTrack(item.raw)
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{item.title}</div>
                        <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{item.artist}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromQueue(idx)}
                        className="p-1.5 text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
