import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface UserSettingsJson {
  playback?: {
    audioQuality?: 'standard' | 'high' | 'lossless';
    crossfadeSeconds?: number;
    gapless?: boolean;
    shuffle?: boolean;
    repeat?: 'off' | 'all' | 'one';
    playbackSpeed?: number;
    normalizeVolume?: boolean;
    playWithOtherApps?: boolean;
  };
  equalizer?: {
    enabled?: boolean;
    preset?: string;
    bass?: number;
    treble?: number;
    bands?: number[];
  };
  background?: {
    backgroundPlayback?: boolean;
    mediaNotifications?: boolean;
    lockScreenControls?: boolean;
    headphoneControls?: boolean;
  };
  appearance?: {
    theme?: 'dark' | 'light' | 'system';
    accentColor?: string;
    visualizer?: boolean;
    density?: 'comfortable' | 'compact';
  };
  notifications?: {
    newMusic?: boolean;
    artistUpdates?: boolean;
    newAlbums?: boolean;
    playlistUpdates?: boolean;
    releaseAlerts?: boolean;
  };
  privacy?: {
    privateSession?: boolean;
    saveHistory?: boolean;
    publicProfile?: boolean;
  };
  data?: {
    dataSaver?: boolean;
    streamingQuality?: 'auto' | 'low' | 'normal' | 'high';
  };
}

export interface OnboardingPrefsJson {
  genres?: string[];
  artists?: number[];
  categories?: string[];
  regions?: string[];
}

export interface AudioProfileJson {
  keyFreq: number;
  tempoBpm: number;
  style: 'afrobeats' | 'amapiano' | 'hiphop' | 'rnb' | 'electronic' | 'jazz' | 'pop' | 'gospel' | 'reggae' | 'rock' | 'latin' | 'kpop';
  chordDegrees: number[];
}

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  fullName: text('full_name').notNull(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('password'),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  role: text('role').notNull().default('listener'),
  emailVerified: boolean('email_verified').notNull().default(false),
  verificationCode: text('verification_code'),
  resetToken: text('reset_token'),
  resetTokenExpiresAt: timestamp('reset_token_expires_at'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  onboardingPreferences: jsonb('onboarding_preferences').$type<OnboardingPrefsJson>().default({}),
  subscriptionTier: text('subscription_tier').notNull().default('free'),
  settings: jsonb('settings').$type<UserSettingsJson>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull().default('Web Browser'),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genres = pgTable('genres', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  accentColor: text('accent_color').notNull().default('#B7FF45'),
  coverUrl: text('cover_url').notNull(),
});

export const artists = pgTable('artists', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  bio: text('bio').notNull(),
  country: text('country').notNull(),
  genres: jsonb('genres').$type<string[]>().notNull().default([]),
  avatarUrl: text('avatar_url').notNull(),
  coverUrl: text('cover_url').notNull(),
  verified: boolean('verified').notNull().default(false),
  socialLinks: jsonb('social_links').$type<Record<string, string>>().default({}),
  monthlyListeners: integer('monthly_listeners').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const artistApplications = pgTable('artist_applications', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  artistName: text('artist_name').notNull(),
  country: text('country').notNull(),
  genres: jsonb('genres').$type<string[]>().notNull().default([]),
  bio: text('bio').notNull(),
  portfolioUrl: text('portfolio_url'),
  sampleTitle: text('sample_title'),
  status: text('status').notNull().default('pending'),
  reviewNotes: text('review_notes'),
  reviewedBy: integer('reviewed_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const albums = pgTable('albums', {
  id: serial('id').primaryKey(),
  artistId: integer('artist_id')
    .references(() => artists.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  releaseType: text('release_type').notNull().default('album'),
  genre: text('genre').notNull(),
  coverUrl: text('cover_url').notNull(),
  releaseDate: text('release_date').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const songs = pgTable('songs', {
  id: serial('id').primaryKey(),
  artistId: integer('artist_id')
    .references(() => artists.id, { onDelete: 'cascade' })
    .notNull(),
  albumId: integer('album_id').references(() => albums.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  genre: text('genre').notNull(),
  region: text('region').notNull().default('Global'),
  durationSeconds: integer('duration_seconds').notNull().default(32),
  audioUrl: text('audio_url').notNull(),
  coverUrl: text('cover_url').notNull(),
  lyrics: text('lyrics'),
  bpm: integer('bpm').notNull().default(112),
  isTrending: boolean('is_trending').notNull().default(false),
  isFeatured: boolean('is_featured').notNull().default(false),
  playCount: integer('play_count').notNull().default(0),
  approvalStatus: text('approval_status').notNull().default('approved'),
  licenseType: text('license_type').notNull().default('MUSIQ Original Studio Master'),
  audioProfile: jsonb('audio_profile').$type<AudioProfileJson>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const playlists = pgTable('playlists', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').references(() => profiles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  coverUrl: text('cover_url').notNull(),
  isPublic: boolean('is_public').notNull().default(true),
  isEditorial: boolean('is_editorial').notNull().default(false),
  followerCount: integer('follower_count').notNull().default(0),
  shareSlug: text('share_slug').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playlistSongs = pgTable('playlist_songs', {
  id: serial('id').primaryKey(),
  playlistId: integer('playlist_id')
    .references(() => playlists.id, { onDelete: 'cascade' })
    .notNull(),
  songId: integer('song_id')
    .references(() => songs.id, { onDelete: 'cascade' })
    .notNull(),
  position: integer('position').notNull().default(0),
  addedAt: timestamp('added_at').defaultNow().notNull(),
});

export const favourites = pgTable('favourites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  itemType: text('item_type').notNull(),
  songId: integer('song_id').references(() => songs.id, { onDelete: 'cascade' }),
  albumId: integer('album_id').references(() => albums.id, { onDelete: 'cascade' }),
  playlistId: integer('playlist_id').references(() => playlists.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const follows = pgTable('follows', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  targetType: text('target_type').notNull(),
  artistId: integer('artist_id').references(() => artists.id, { onDelete: 'cascade' }),
  playlistId: integer('playlist_id').references(() => playlists.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const listeningHistory = pgTable('listening_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  songId: integer('song_id')
    .references(() => songs.id, { onDelete: 'cascade' })
    .notNull(),
  progressSeconds: integer('progress_seconds').notNull().default(0),
  playedAt: timestamp('played_at').defaultNow().notNull(),
});

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  tier: text('tier').notNull().default('free'),
  status: text('status').notNull().default('active'),
  provider: text('provider').notNull().default('pending_gateway'),
  externalReference: text('external_reference'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => profiles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('release'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id').references(() => profiles.id, { onDelete: 'set null' }),
  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details'),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  active: boolean('active').notNull().default(true),
  createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const artistsRelations = relations(artists, ({ many }) => ({
  albums: many(albums),
  songs: many(songs),
}));

export const albumsRelations = relations(albums, ({ one, many }) => ({
  artist: one(artists, { fields: [albums.artistId], references: [artists.id] }),
  songs: many(songs),
}));

export const songsRelations = relations(songs, ({ one }) => ({
  artist: one(artists, { fields: [songs.artistId], references: [artists.id] }),
  album: one(albums, { fields: [songs.albumId], references: [albums.id] }),
}));

export const playlistsRelations = relations(playlists, ({ one, many }) => ({
  owner: one(profiles, { fields: [playlists.ownerId], references: [profiles.id] }),
  items: many(playlistSongs),
}));

export const playlistSongsRelations = relations(playlistSongs, ({ one }) => ({
  playlist: one(playlists, { fields: [playlistSongs.playlistId], references: [playlists.id] }),
  song: one(songs, { fields: [playlistSongs.songId], references: [songs.id] }),
}));
