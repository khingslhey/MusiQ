import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { LocalTrack, PlayableTrack, SongItem } from '../types';

export const EQ_PRESETS: Record<string, { bass: number; treble: number; bands: number[] }> = {
  Normal: { bass: 0, treble: 0, bands: [0, 0, 0, 0, 0] },
  'Bass Boost': { bass: 6, treble: 1, bands: [6, 4, 0, 0, 1] },
  Pop: { bass: 2, treble: 3, bands: [-1, 2, 4, 3, 2] },
  Rock: { bass: 4, treble: 4, bands: [4, 2, -1, 3, 5] },
  Classical: { bass: 1, treble: 3, bands: [2, 1, 0, 2, 4] },
  Jazz: { bass: 3, treble: 2, bands: [3, 2, 1, 2, 3] },
};

export const EQ_BAND_FREQUENCIES = [60, 230, 910, 3600, 14000];

interface AudioEngineContextValue {
  currentTrack: PlayableTrack | null;
  queue: PlayableTrack[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  playbackSpeed: number;
  expandedPlayer: boolean;
  setExpandedPlayer: (open: boolean) => void;
  showQueueDrawer: boolean;
  setShowQueueDrawer: (open: boolean) => void;
  playSong: (song: SongItem, queueSongs?: SongItem[]) => void;
  playLocalTrack: (track: LocalTrack, queueTracks?: LocalTrack[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (song: SongItem) => void;
  removeFromQueue: (index: number) => void;
  getFrequencyData: (targetArray: Uint8Array<ArrayBuffer>) => void;
  webAudioSupported: boolean;
}

const AudioEngineContext = createContext<AudioEngineContextValue | null>(null);

export function songToPlayable(song: SongItem): PlayableTrack {
  return {
    kind: 'online',
    key: `online-${song.id}`,
    id: song.id,
    title: song.title,
    artist: song.artistName,
    artistSlug: song.artistSlug,
    album: song.albumTitle || undefined,
    coverUrl: song.coverUrl,
    audioUrl: song.audioUrl,
    durationSeconds: song.durationSeconds,
    lyrics: song.lyrics,
    genre: song.genre,
    bpm: song.bpm,
    raw: song,
  };
}

export function localToPlayable(track: LocalTrack): PlayableTrack {
  return {
    kind: 'local',
    key: `local-${track.localId}`,
    localId: track.localId,
    title: track.title,
    artist: track.artist,
    album: track.album,
    coverUrl: track.coverUrl,
    audioUrl: track.objectUrl,
    durationSeconds: track.durationSeconds,
    raw: track,
  };
}

export function AudioEngineProvider({ children }: { children: React.ReactNode }) {
  const { settings, token, updateSettings } = useAuth();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const trebleFilterRef = useRef<BiquadFilterNode | null>(null);
  const bandFiltersRef = useRef<BiquadFilterNode[]>([]);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const [currentTrack, setCurrentTrack] = useState<PlayableTrack | null>(null);
  const [queue, setQueue] = useState<PlayableTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [expandedPlayer, setExpandedPlayer] = useState(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [webAudioSupported, setWebAudioSupported] = useState(true);

  const shuffle = settings.playback.shuffle;
  const repeat = settings.playback.repeat;
  const playbackSpeed = settings.playback.playbackSpeed;

  // Ensure HTMLAudioElement exists once
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  const ensureWebAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || ctxRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setWebAudioSupported(false);
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);

      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 100;

      const bands = EQ_BAND_FREQUENCIES.map((freq) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.2;
        return filter;
      });

      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 9500;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.ratio.value = 1; // 1 = bypass unless normalizeVolume enabled

      const gain = ctx.createGain();
      gain.gain.value = 1;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;

      source.connect(bass);
      let prev: AudioNode = bass;
      for (const b of bands) {
        prev.connect(b);
        prev = b;
      }
      prev.connect(treble);
      treble.connect(compressor);
      compressor.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);

      ctxRef.current = ctx;
      sourceRef.current = source;
      bassFilterRef.current = bass;
      bandFiltersRef.current = bands;
      trebleFilterRef.current = treble;
      compressorRef.current = compressor;
      gainRef.current = gain;
      analyserRef.current = analyser;
    } catch {
      setWebAudioSupported(false);
    }
  }, []);

  // Sync Equalizer, Volume Normalization & Playback Speed live to Web Audio DSP nodes
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.playbackRate = playbackSpeed || 1;
      audio.volume = isMuted ? 0 : volume;
    }

    const eq = settings.equalizer;
    if (bassFilterRef.current && trebleFilterRef.current) {
      bassFilterRef.current.gain.value = eq.enabled ? eq.bass : 0;
      trebleFilterRef.current.gain.value = eq.enabled ? eq.treble : 0;
    }
    bandFiltersRef.current.forEach((node, idx) => {
      node.gain.value = eq.enabled ? eq.bands[idx] || 0 : 0;
    });
    if (compressorRef.current) {
      compressorRef.current.ratio.value = settings.playback.normalizeVolume ? 6 : 1;
    }
  }, [settings.equalizer, settings.playback.normalizeVolume, playbackSpeed, volume, isMuted]);

  const startTrack = useCallback(
    async (track: PlayableTrack) => {
      const audio = audioRef.current;
      if (!audio) return;
      ensureWebAudioGraph();
      if (ctxRef.current && ctxRef.current.state === 'suspended') {
        await ctxRef.current.resume().catch(() => undefined);
      }

      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(track.durationSeconds || 0);

      audio.src = track.audioUrl;
      audio.playbackRate = settings.playback.playbackSpeed || 1;
      audio.volume = isMuted ? 0 : volume;

      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }

      // Record online play history
      if (track.kind === 'online') {
        apiFetch('/api/library/history', {
          method: 'POST',
          token,
          body: JSON.stringify({ songId: track.id, progressSeconds: 0 }),
        }).catch(() => undefined);
      }
    },
    [ensureWebAudioGraph, isMuted, settings.playback.playbackSpeed, token, volume]
  );

  const playSong = useCallback(
    (song: SongItem, queueSongs?: SongItem[]) => {
      const target = songToPlayable(song);
      const nextQueue = queueSongs?.length
        ? queueSongs.map(songToPlayable)
        : [target];
      setQueue(nextQueue);
      startTrack(target);
    },
    [startTrack]
  );

  const playLocalTrack = useCallback(
    (track: LocalTrack, queueTracks?: LocalTrack[]) => {
      const target = localToPlayable(track);
      const nextQueue = queueTracks?.length
        ? queueTracks.map(localToPlayable)
        : [target];
      setQueue(nextQueue);
      startTrack(target);
    },
    [startTrack]
  );

  const playNext = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (repeat === 'one') {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => undefined);
      }
      return;
    }

    if (shuffle && queue.length > 1) {
      const candidates = queue.filter((t) => t.key !== currentTrack.key);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) startTrack(next);
      return;
    }

    const idx = queue.findIndex((t) => t.key === currentTrack.key);
    if (idx >= 0 && idx + 1 < queue.length) {
      startTrack(queue[idx + 1]);
    } else if (repeat === 'all' && queue.length > 0) {
      startTrack(queue[0]);
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, queue, repeat, shuffle, startTrack]);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.key === currentTrack.key);
    if (idx > 0) {
      startTrack(queue[idx - 1]);
    } else if (repeat === 'all') {
      startTrack(queue[queue.length - 1]);
    }
  }, [currentTrack, queue, repeat, startTrack]);

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    ensureWebAudioGraph();
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      await ctxRef.current.resume().catch(() => undefined);
    }
    if (audio.paused) {
      await audio.play().catch(() => undefined);
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureWebAudioGraph]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, seconds);
    setCurrentTime(audio.currentTime);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => {
    updateSettings({ playback: { ...settings.playback, shuffle: !shuffle } });
  }, [settings.playback, shuffle, updateSettings]);

  const cycleRepeat = useCallback(() => {
    const next = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
    updateSettings({ playback: { ...settings.playback, repeat: next } });
  }, [repeat, settings.playback, updateSettings]);

  const addToQueue = useCallback((song: SongItem) => {
    const item = songToPlayable(song);
    setQueue((prev) => [...prev, item]);
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const getFrequencyData = useCallback((targetArray: Uint8Array<ArrayBuffer>) => {
    if (analyserRef.current) {
      analyserRef.current.getByteFrequencyData(targetArray);
    }
  }, []);

  // Wire HTML5 audio events + Crossfade envelope
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      const d = Number.isFinite(audio.duration) ? audio.duration : currentTrack?.durationSeconds || 0;
      setDuration(d);

      // Smooth crossfade volume envelope near end of track if enabled
      const cf = settings.playback.crossfadeSeconds || 0;
      if (cf > 0 && d > cf && gainRef.current) {
        const remaining = d - audio.currentTime;
        if (remaining < cf) {
          gainRef.current.gain.value = Math.max(0.05, remaining / cf);
        } else {
          gainRef.current.gain.value = 1;
        }
      } else if (gainRef.current) {
        gainRef.current.gain.value = 1;
      }
    };

    const onEnded = () => {
      playNext();
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [currentTrack, playNext, settings.playback.crossfadeSeconds]);

  // Media Session API for Lock-Screen, Media Notifications & Headphone Controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!currentTrack || !settings.background.lockScreenControls) return;

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'MUSIQ',
        artwork: currentTrack.coverUrl
          ? [{ src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: '/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png', sizes: '512x512', type: 'image/png' }],
      });

      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrevious());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => seekTo((audioRef.current?.currentTime || 0) - 10));
      navigator.mediaSession.setActionHandler('seekforward', () => seekTo((audioRef.current?.currentTime || 0) + 10));
    } catch {
      // Ignore MediaSession errors in restricted frames
    }
  }, [currentTrack, isPlaying, playNext, playPrevious, seekTo, settings.background.lockScreenControls, togglePlayPause]);

  // Keyboard Media Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space' && currentTrack) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        playNext();
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        playPrevious();
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, playNext, playPrevious, toggleMute, togglePlayPause]);

  return (
    <AudioEngineContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        shuffle,
        repeat,
        playbackSpeed,
        expandedPlayer,
        setExpandedPlayer,
        showQueueDrawer,
        setShowQueueDrawer,
        playSong,
        playLocalTrack,
        togglePlayPause,
        playNext,
        playPrevious,
        seekTo,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        addToQueue,
        removeFromQueue,
        getFrequencyData,
        webAudioSupported,
      }}
    >
      {children}
    </AudioEngineContext.Provider>
  );
}

export function useAudioEngine() {
  const ctx = useContext(AudioEngineContext);
  if (!ctx) throw new Error('useAudioEngine must be used inside AudioEngineProvider');
  return ctx;
}
