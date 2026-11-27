export interface AudioSettings {
  playback: {
    audioQuality: 'standard' | 'high' | 'lossless';
    crossfadeSeconds: number;
    gapless: boolean;
    shuffle: boolean;
    repeat: 'off' | 'all' | 'one';
    playbackSpeed: number;
    normalizeVolume: boolean;
    playWithOtherApps: boolean;
  };
  equalizer: {
    enabled: boolean;
    preset: string;
    bass: number;
    treble: number;
    bands: number[]; // [60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz] in dB (-12 to +12)
  };
  background: {
    backgroundPlayback: boolean;
    mediaNotifications: boolean;
    lockScreenControls: boolean;
    headphoneControls: boolean;
  };
  appearance: {
    theme: 'dark' | 'light' | 'system';
    accentColor: string;
    visualizer: boolean;
    density: 'comfortable' | 'compact';
  };
  notifications: {
    newMusic: boolean;
    artistUpdates: boolean;
    newAlbums: boolean;
    playlistUpdates: boolean;
    releaseAlerts: boolean;
  };
  privacy: {
    privateSession: boolean;
    saveHistory: boolean;
    publicProfile: boolean;
  };
  data: {
    dataSaver: boolean;
    streamingQuality: 'auto' | 'low' | 'normal' | 'high';
  };
}

export const DEFAULT_SETTINGS: AudioSettings = {
  playback: {
    audioQuality: 'high',
    crossfadeSeconds: 0,
    gapless: true,
    shuffle: false,
    repeat: 'off',
    playbackSpeed: 1,
    normalizeVolume: false,
    playWithOtherApps: false,
  },
  equalizer: {
    enabled: true,
    preset: 'Normal',
    bass: 0,
    treble: 0,
    bands: [0, 0, 0, 0, 0],
  },
  background: {
    backgroundPlayback: true,
    mediaNotifications: true,
    lockScreenControls: true,
    headphoneControls: true,
  },
  appearance: {
    theme: 'dark',
    accentColor: '#B7FF45',
    visualizer: true,
    density: 'comfortable',
  },
  notifications: {
    newMusic: true,
    artistUpdates: true,
    newAlbums: true,
    playlistUpdates: true,
    releaseAlerts: true,
  },
  privacy: {
    privateSession: false,
    saveHistory: true,
    publicProfile: true,
  },
  data: {
    dataSaver: false,
    streamingQuality: 'auto',
  },
};

export interface UserProfile {
  id: number;
  uid?: string | null;
  fullName: string;
  username: string;
  email: string;
  authProvider: string;
  avatarUrl?: string | null;
  bio?: string | null;
  role: 'listener' | 'artist' | 'admin' | string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  onboardingPreferences: {
    genres?: string[];
    artists?: number[];
    categories?: string[];
    regions?: string[];
  };
  subscriptionTier: 'free' | 'premium' | string;
  settings: Partial<AudioSettings>;
  createdAt: string;
}

export interface SongItem {
  id: number;
  artistId: number;
  albumId?: number | null;
  title: string;
  slug: string;
  genre: string;
  region?: string;
  durationSeconds: number;
  audioUrl: string;
  coverUrl: string;
  lyrics?: string | null;
  bpm: number;
  isTrending?: boolean;
  isFeatured?: boolean;
  playCount: number;
  licenseType?: string;
  approvalStatus?: string;
  artistName: string;
  artistSlug: string;
  artistVerified?: boolean;
  albumTitle?: string | null;
  createdAt?: string;
}

export interface ArtistItem {
  id: number;
  profileId?: number | null;
  name: string;
  slug: string;
  bio: string;
  country: string;
  genres: string[];
  avatarUrl: string;
  coverUrl: string;
  verified: boolean;
  socialLinks?: Record<string, string>;
  monthlyListeners: number;
}

export interface AlbumItem {
  id: number;
  artistId: number;
  title: string;
  slug: string;
  releaseType: string;
  genre: string;
  coverUrl: string;
  releaseDate: string;
  description?: string | null;
  artistName?: string;
  artistSlug?: string;
  artistVerified?: boolean;
}

export interface GenreItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  accentColor: string;
  coverUrl: string;
}

export interface PlaylistItem {
  id: number;
  ownerId?: number | null;
  title: string;
  description: string;
  coverUrl: string;
  isPublic: boolean;
  isEditorial: boolean;
  followerCount: number;
  shareSlug: string;
}

export interface LocalTrack {
  localId: string;
  title: string;
  artist: string;
  album: string;
  durationSeconds: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  objectUrl: string;
  coverUrl?: string;
  addedAt: number;
}

export interface LocalPlaylist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export type PlayableTrack =
  | {
      kind: 'online';
      key: string;
      id: number;
      title: string;
      artist: string;
      artistSlug?: string;
      album?: string;
      coverUrl: string;
      audioUrl: string;
      durationSeconds: number;
      lyrics?: string | null;
      genre?: string;
      bpm?: number;
      raw: SongItem;
    }
  | {
      kind: 'local';
      key: string;
      localId: string;
      title: string;
      artist: string;
      album?: string;
      coverUrl?: string;
      audioUrl: string;
      durationSeconds: number;
      raw: LocalTrack;
    };

export type AppRoute =
  | 'welcome'
  | 'signup'
  | 'login'
  | 'verify-email'
  | 'forgot-password'
  | 'reset-password'
  | 'onboarding'
  | 'home'
  | 'explore'
  | 'search'
  | 'trending'
  | 'new-releases'
  | 'genres'
  | 'artists'
  | 'albums'
  | 'playlists'
  | 'library'
  | 'local-music'
  | 'artist-profile'
  | 'album-detail'
  | 'playlist-detail'
  | 'artist-studio'
  | 'settings'
  | 'subscriptions'
  | 'admin';
