import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  albums,
  announcements,
  artists,
  genres,
  playlists,
  playlistSongs,
  songs,
  type AudioProfileJson,
} from '../db/schema.ts';

let seedPromise: Promise<void> | null = null;

const IMG_BANNER = '/src/assets/images/hero_musiq_banner_1795789383303.jpg';
const IMG_AFRO = '/src/assets/images/album_afrobeats_gold_1795789383673.jpg';
const IMG_SYNTH = '/src/assets/images/album_midnight_synth_1795789383997.jpg';
const IMG_SOUL = '/src/assets/images/album_soul_velvet_1795789384278.jpg';
const IMG_ARTIST = '/src/assets/images/artist_portrait_editorial_1795789385425.jpg';

export const ALL_15_GENRES = [
  { name: 'Afrobeats', slug: 'afrobeats', description: 'Syncopated West African grooves, percussion, and warm brass melodies.', accentColor: '#B7FF45', coverUrl: IMG_AFRO },
  { name: 'Amapiano', slug: 'amapiano', description: 'Deep South African log-drum basslines paired with lush jazz keys.', accentColor: '#D4FF70', coverUrl: IMG_AFRO },
  { name: 'Hip-Hop', slug: 'hip-hop', description: 'Heavy 808 rhythm, lyrical precision, and contemporary street anthems.', accentColor: '#B7FF45', coverUrl: IMG_SYNTH },
  { name: 'R&B', slug: 'r-and-b', description: 'Velvet vocal harmonies, warm chord progressions, and late-night soul.', accentColor: '#E4FF9E', coverUrl: IMG_SOUL },
  { name: 'Pop', slug: 'pop', description: 'Bright studio hooks, crisp vocal production, and global chart energy.', accentColor: '#B7FF45', coverUrl: IMG_ARTIST },
  { name: 'Gospel', slug: 'gospel', description: 'Uplifting choir harmonies, Hammond organ swells, and soulful praise.', accentColor: '#F5E960', coverUrl: IMG_SOUL },
  { name: 'Reggae', slug: 'reggae', description: 'Laid-back island basslines, off-beat guitar skanks, and conscious roots.', accentColor: '#9AF23A', coverUrl: IMG_AFRO },
  { name: 'Dancehall', slug: 'dancehall', description: 'High-energy riddims, crisp snare patterns, and Kingston club sound.', accentColor: '#B7FF45', coverUrl: IMG_SYNTH },
  { name: 'Electronic', slug: 'electronic', description: 'Analog synthesizers, euphoric arpeggios, and club sound design.', accentColor: '#B7FF45', coverUrl: IMG_SYNTH },
  { name: 'Classical', slug: 'classical', description: 'Acoustic chamber strings, grand piano recitals, and timeless composition.', accentColor: '#E5E7EB', coverUrl: IMG_SOUL },
  { name: 'Jazz', slug: 'jazz', description: 'Improvised brass solos, upright bass walking lines, and studio sessions.', accentColor: '#FBBF24', coverUrl: IMG_SOUL },
  { name: 'Country', slug: 'country', description: 'Acoustic storytelling, warm steel guitar chords, and open-road rhythms.', accentColor: '#F59E0B', coverUrl: IMG_BANNER },
  { name: 'Rock', slug: 'rock', description: 'Overdriven guitars, live acoustic drums, and arena-ready riffs.', accentColor: '#F87171', coverUrl: IMG_BANNER },
  { name: 'Latin', slug: 'latin', description: 'Dembow grooves, acoustic nylon guitars, and vibrant carnival energy.', accentColor: '#B7FF45', coverUrl: IMG_AFRO },
  { name: 'K-Pop', slug: 'k-pop', description: 'Precision choreography beats, layered synth hooks, and Seoul pop craft.', accentColor: '#C084FC', coverUrl: IMG_ARTIST },
];

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Database seed failed:', err);
  });
  return seedPromise;
}

async function runSeed() {
  const existingGenres = await db.select({ total: count() }).from(genres);
  if (existingGenres[0].total > 0) {
    return;
  }

  // 1. Seed all 15 genres
  await db.insert(genres).values(ALL_15_GENRES).onConflictDoNothing();

  // 2. Seed original verified MUSIQ artists
  const insertedArtists = await db
    .insert(artists)
    .values([
      {
        name: 'Kofi & The Horizon',
        slug: 'kofi-and-the-horizon',
        bio: 'Accra and London collective blending sun-drenched Afrobeats percussion with analog Rhodes harmonies and brass arrangements.',
        country: 'Ghana',
        genres: ['Afrobeats', 'Amapiano'],
        avatarUrl: IMG_ARTIST,
        coverUrl: IMG_AFRO,
        verified: true,
        monthlyListeners: 1420000,
        socialLinks: { instagram: 'https://instagram.com/musiq', website: 'https://musiq.audio/kofi' },
      },
      {
        name: 'Nadia Vance',
        slug: 'nadia-vance',
        bio: 'Electronic producer and vocal architect crafting refractive dark-room synth soundscapes and club minimalism.',
        country: 'United Kingdom',
        genres: ['Electronic', 'Pop'],
        avatarUrl: IMG_ARTIST,
        coverUrl: IMG_SYNTH,
        verified: true,
        monthlyListeners: 980000,
        socialLinks: { instagram: 'https://instagram.com/musiq' },
      },
      {
        name: 'Julian Mercer Quartet',
        slug: 'julian-mercer-quartet',
        bio: 'Analog tape jazz and neo-soul ensemble recording live straight to 2-inch ribbon microphones.',
        country: 'United States',
        genres: ['Jazz', 'R&B', 'Classical'],
        avatarUrl: IMG_SOUL,
        coverUrl: IMG_SOUL,
        verified: true,
        monthlyListeners: 640000,
        socialLinks: { website: 'https://musiq.audio/mercer' },
      },
      {
        name: 'Thabo Mokoena',
        slug: 'thabo-mokoena',
        bio: 'Johannesburg log-drum pioneer bringing warm Amapiano chords and late-night groove sessions worldwide.',
        country: 'South Africa',
        genres: ['Amapiano', 'Afrobeats'],
        avatarUrl: IMG_AFRO,
        coverUrl: IMG_BANNER,
        verified: true,
        monthlyListeners: 1180000,
        socialLinks: { instagram: 'https://instagram.com/musiq' },
      },
      {
        name: 'Sora & Pulse',
        slug: 'sora-and-pulse',
        bio: 'Seoul and Toronto songwriting duo fusing crisp K-Pop hooks with modern R&B production.',
        country: 'South Korea',
        genres: ['K-Pop', 'Pop', 'R&B'],
        avatarUrl: IMG_ARTIST,
        coverUrl: IMG_BANNER,
        verified: true,
        monthlyListeners: 1650000,
        socialLinks: { instagram: 'https://instagram.com/musiq' },
      },
      {
        name: 'Devon Cole',
        slug: 'devon-cole',
        bio: 'Independent lyricist and producer crafting textured Hip-Hop drums and soulful sampled hooks.',
        country: 'Canada',
        genres: ['Hip-Hop', 'R&B'],
        avatarUrl: IMG_SYNTH,
        coverUrl: IMG_BANNER,
        verified: true,
        monthlyListeners: 890000,
        socialLinks: { instagram: 'https://instagram.com/musiq' },
      },
    ])
    .returning();

  const artistMap = new Map(insertedArtists.map((a) => [a.slug, a]));

  // 3. Seed Albums & Singles
  const insertedAlbums = await db
    .insert(albums)
    .values([
      {
        artistId: artistMap.get('kofi-and-the-horizon')!.id,
        title: 'Sungeometry',
        slug: 'sungeometry',
        releaseType: 'album',
        genre: 'Afrobeats',
        coverUrl: IMG_AFRO,
        releaseDate: '2026-10-14',
        description: 'Recorded across Accra and London, Sungeometry pairs acoustic percussion with warm analog synthesis.',
      },
      {
        artistId: artistMap.get('nadia-vance')!.id,
        title: 'Refraction',
        slug: 'refraction',
        releaseType: 'album',
        genre: 'Electronic',
        coverUrl: IMG_SYNTH,
        releaseDate: '2026-11-02',
        description: 'Architectural electronic compositions sculpted on modular hardware.',
      },
      {
        artistId: artistMap.get('julian-mercer-quartet')!.id,
        title: 'Session Notes Vol. 1',
        slug: 'session-notes-vol-1',
        releaseType: 'album',
        genre: 'Jazz',
        coverUrl: IMG_SOUL,
        releaseDate: '2026-09-20',
        description: 'Late-night live studio recordings captured with vintage ribbon microphones.',
      },
      {
        artistId: artistMap.get('thabo-mokoena')!.id,
        title: 'Soweto Daylight',
        slug: 'soweto-daylight',
        releaseType: 'ep',
        genre: 'Amapiano',
        coverUrl: IMG_AFRO,
        releaseDate: '2026-11-12',
        description: 'Four uplifting Amapiano journeys built around deep log-drum grooves.',
      },
      {
        artistId: artistMap.get('sora-and-pulse')!.id,
        title: 'Neon Meridian',
        slug: 'neon-meridian',
        releaseType: 'single',
        genre: 'K-Pop',
        coverUrl: IMG_ARTIST,
        releaseDate: '2026-11-18',
        description: 'Crisp high-energy pop single recorded in Seoul.',
      },
      {
        artistId: artistMap.get('devon-cole')!.id,
        title: 'Midnight Ledger',
        slug: 'midnight-ledger',
        releaseType: 'album',
        genre: 'Hip-Hop',
        coverUrl: IMG_BANNER,
        releaseDate: '2026-10-28',
        description: 'Boom-bap roots meet modern sub-bass precision.',
      },
    ])
    .returning();

  const albumMap = new Map(insertedAlbums.map((a) => [a.slug, a]));

  // 4. Seed Authorized Original MUSIQ Songs across Genres
  const songSeedData: Array<{
    artistSlug: string;
    albumSlug: string;
    title: string;
    slug: string;
    genre: string;
    region: string;
    durationSeconds: number;
    coverUrl: string;
    bpm: number;
    isTrending: boolean;
    isFeatured: boolean;
    playCount: number;
    lyrics: string;
    audioProfile: AudioProfileJson;
  }> = [
    {
      artistSlug: 'kofi-and-the-horizon',
      albumSlug: 'sungeometry',
      title: 'Golden Meridian',
      slug: 'golden-meridian',
      genre: 'Afrobeats',
      region: 'West Africa',
      durationSeconds: 30,
      coverUrl: IMG_AFRO,
      bpm: 108,
      isTrending: true,
      isFeatured: true,
      playCount: 482100,
      lyrics: 'Sunlight across the harbour stone\nEvery rhythm brings us home\nHands up to the evening sky\nWatch the golden hours fly',
      audioProfile: { keyFreq: 220, tempoBpm: 108, style: 'afrobeats', chordDegrees: [0, 5, 7, 3] },
    },
    {
      artistSlug: 'kofi-and-the-horizon',
      albumSlug: 'sungeometry',
      title: 'Accra Coastline',
      slug: 'accra-coastline',
      genre: 'Afrobeats',
      region: 'West Africa',
      durationSeconds: 28,
      coverUrl: IMG_AFRO,
      bpm: 112,
      isTrending: true,
      isFeatured: false,
      playCount: 319400,
      lyrics: 'Ocean breeze on open strings\nListen to the tide it brings\nMoving steady through the night\nChasing down the morning light',
      audioProfile: { keyFreq: 246.94, tempoBpm: 112, style: 'afrobeats', chordDegrees: [0, 7, 5, 2] },
    },
    {
      artistSlug: 'thabo-mokoena',
      albumSlug: 'soweto-daylight',
      title: 'Log Drum Horizon',
      slug: 'log-drum-horizon',
      genre: 'Amapiano',
      region: 'Southern Africa',
      durationSeconds: 32,
      coverUrl: IMG_AFRO,
      bpm: 114,
      isTrending: true,
      isFeatured: true,
      playCount: 540200,
      lyrics: 'Deep bass rolling down the avenue\nEvery chord is shining through\nPiano keys under city lights\nWe dance until the morning arrives',
      audioProfile: { keyFreq: 196, tempoBpm: 114, style: 'amapiano', chordDegrees: [0, 3, 7, 5] },
    },
    {
      artistSlug: 'nadia-vance',
      albumSlug: 'refraction',
      title: 'Prism State',
      slug: 'prism-state',
      genre: 'Electronic',
      region: 'Europe',
      durationSeconds: 30,
      coverUrl: IMG_SYNTH,
      bpm: 124,
      isTrending: true,
      isFeatured: true,
      playCount: 412800,
      lyrics: 'Light bends through obsidian glass\nSeconds turn to hours fast\nPulse inside the quiet room\nAnalog circuits start to bloom',
      audioProfile: { keyFreq: 261.63, tempoBpm: 124, style: 'electronic', chordDegrees: [0, 8, 5, 7] },
    },
    {
      artistSlug: 'nadia-vance',
      albumSlug: 'refraction',
      title: 'Lime Wavelength',
      slug: 'lime-wavelength',
      genre: 'Electronic',
      region: 'Europe',
      durationSeconds: 28,
      coverUrl: IMG_SYNTH,
      bpm: 126,
      isTrending: false,
      isFeatured: false,
      playCount: 198300,
      lyrics: 'Frequency rising in stereo space\nSteady heartbeat setting the pace',
      audioProfile: { keyFreq: 293.66, tempoBpm: 126, style: 'electronic', chordDegrees: [0, 5, 8, 10] },
    },
    {
      artistSlug: 'julian-mercer-quartet',
      albumSlug: 'session-notes-vol-1',
      title: 'Velvet Ribbon',
      slug: 'velvet-ribbon',
      genre: 'Jazz',
      region: 'North America',
      durationSeconds: 30,
      coverUrl: IMG_SOUL,
      bpm: 88,
      isTrending: true,
      isFeatured: false,
      playCount: 274500,
      lyrics: 'Instrumental studio session recorded live in Room B.',
      audioProfile: { keyFreq: 174.61, tempoBpm: 88, style: 'jazz', chordDegrees: [0, 5, 10, 7] },
    },
    {
      artistSlug: 'julian-mercer-quartet',
      albumSlug: 'session-notes-vol-1',
      title: 'Late Night Tape',
      slug: 'late-night-tape',
      genre: 'R&B',
      region: 'North America',
      durationSeconds: 30,
      coverUrl: IMG_SOUL,
      bpm: 92,
      isTrending: false,
      isFeatured: false,
      playCount: 229100,
      lyrics: 'Warm Rhodes floating in the dark\nEvery note leaves a quiet spark',
      audioProfile: { keyFreq: 207.65, tempoBpm: 92, style: 'rnb', chordDegrees: [0, 5, 3, 7] },
    },
    {
      artistSlug: 'sora-and-pulse',
      albumSlug: 'neon-meridian',
      title: 'Starlight Cue',
      slug: 'starlight-cue',
      genre: 'K-Pop',
      region: 'East Asia',
      durationSeconds: 28,
      coverUrl: IMG_ARTIST,
      bpm: 120,
      isTrending: true,
      isFeatured: false,
      playCount: 615900,
      lyrics: 'Turn the tempo up tonight\nCity neon burning bright\nStep in time to every beat\nFeel the rhythm at your feet',
      audioProfile: { keyFreq: 261.63, tempoBpm: 120, style: 'kpop', chordDegrees: [0, 7, 9, 5] },
    },
    {
      artistSlug: 'sora-and-pulse',
      albumSlug: 'neon-meridian',
      title: 'Clear Signal',
      slug: 'clear-signal',
      genre: 'Pop',
      region: 'East Asia',
      durationSeconds: 28,
      coverUrl: IMG_ARTIST,
      bpm: 118,
      isTrending: false,
      isFeatured: false,
      playCount: 344000,
      lyrics: 'Crystal clear across the airwaves\nMusic stays through all the changing days',
      audioProfile: { keyFreq: 246.94, tempoBpm: 118, style: 'pop', chordDegrees: [0, 5, 7, 9] },
    },
    {
      artistSlug: 'devon-cole',
      albumSlug: 'midnight-ledger',
      title: 'Concrete Echoes',
      slug: 'concrete-echoes',
      genre: 'Hip-Hop',
      region: 'North America',
      durationSeconds: 30,
      coverUrl: IMG_BANNER,
      bpm: 94,
      isTrending: true,
      isFeatured: false,
      playCount: 389000,
      lyrics: 'From the basement studio out to the world\nEvery snare hits crisp as the story unfolds',
      audioProfile: { keyFreq: 164.81, tempoBpm: 94, style: 'hiphop', chordDegrees: [0, 3, 5, 7] },
    },
    {
      artistSlug: 'kofi-and-the-horizon',
      albumSlug: 'sungeometry',
      title: 'Morning Praise',
      slug: 'morning-praise',
      genre: 'Gospel',
      region: 'West Africa',
      durationSeconds: 28,
      coverUrl: IMG_SOUL,
      bpm: 96,
      isTrending: false,
      isFeatured: false,
      playCount: 185400,
      lyrics: 'Lift every voice in harmony\nGrace and gratitude set us free',
      audioProfile: { keyFreq: 220, tempoBpm: 96, style: 'gospel', chordDegrees: [0, 5, 7, 0] },
    },
    {
      artistSlug: 'thabo-mokoena',
      albumSlug: 'soweto-daylight',
      title: 'Island Breeze',
      slug: 'island-breeze',
      genre: 'Reggae',
      region: 'Caribbean',
      durationSeconds: 28,
      coverUrl: IMG_AFRO,
      bpm: 84,
      isTrending: false,
      isFeatured: false,
      playCount: 162000,
      lyrics: 'Roots and bassline keeping steady pace\nWarm horizon in a peaceful place',
      audioProfile: { keyFreq: 196, tempoBpm: 84, style: 'reggae', chordDegrees: [0, 5, 7, 5] },
    },
    {
      artistSlug: 'devon-cole',
      albumSlug: 'midnight-ledger',
      title: 'Kingston Pulse',
      slug: 'kingston-pulse',
      genre: 'Dancehall',
      region: 'Caribbean',
      durationSeconds: 28,
      coverUrl: IMG_SYNTH,
      bpm: 104,
      isTrending: false,
      isFeatured: false,
      playCount: 204500,
      lyrics: 'Heavy riddim moving through the floor\nSpeakers shaking open every door',
      audioProfile: { keyFreq: 185, tempoBpm: 104, style: 'afrobeats', chordDegrees: [0, 3, 7, 10] },
    },
    {
      artistSlug: 'julian-mercer-quartet',
      albumSlug: 'session-notes-vol-1',
      title: 'Chamber Etude No. 4',
      slug: 'chamber-etude-no-4',
      genre: 'Classical',
      region: 'Europe',
      durationSeconds: 30,
      coverUrl: IMG_SOUL,
      bpm: 76,
      isTrending: false,
      isFeatured: false,
      playCount: 148900,
      lyrics: 'Acoustic studio composition for harmonic strings and keys.',
      audioProfile: { keyFreq: 220, tempoBpm: 76, style: 'jazz', chordDegrees: [0, 4, 7, 12] },
    },
    {
      artistSlug: 'nadia-vance',
      albumSlug: 'refraction',
      title: 'Solstice Fuego',
      slug: 'solstice-fuego',
      genre: 'Latin',
      region: 'Latin America',
      durationSeconds: 28,
      coverUrl: IMG_AFRO,
      bpm: 106,
      isTrending: true,
      isFeatured: false,
      playCount: 291000,
      lyrics: 'Rhythm burning bright under summer stars\nDancing to acoustic and electric guitars',
      audioProfile: { keyFreq: 233.08, tempoBpm: 106, style: 'latin', chordDegrees: [0, 5, 7, 3] },
    },
  ];

  const insertedSongs = await db
    .insert(songs)
    .values(
      songSeedData.map((s) => ({
        artistId: artistMap.get(s.artistSlug)!.id,
        albumId: albumMap.get(s.albumSlug)!.id,
        title: s.title,
        slug: s.slug,
        genre: s.genre,
        region: s.region,
        durationSeconds: s.durationSeconds,
        audioUrl: `/api/audio/${s.slug}`,
        coverUrl: s.coverUrl,
        lyrics: s.lyrics,
        bpm: s.bpm,
        isTrending: s.isTrending,
        isFeatured: s.isFeatured,
        playCount: s.playCount,
        approvalStatus: 'approved',
        licenseType: 'MUSIQ Original Studio Master',
        audioProfile: s.audioProfile,
      }))
    )
    .returning();

  const songMap = new Map(insertedSongs.map((s) => [s.slug, s]));

  // 5. Seed Editorial Playlists
  const insertedPlaylists = await db
    .insert(playlists)
    .values([
      {
        title: 'Global Pulse 2026',
        description: 'The sharpest worldwide Afrobeats, Amapiano, K-Pop, and Electronic releases.',
        coverUrl: IMG_AFRO,
        isPublic: true,
        isEditorial: true,
        followerCount: 84200,
        shareSlug: 'global-pulse-2026',
      },
      {
        title: 'Obsidian Electronic',
        description: 'Precision hardware synth cuts, late-night club waves, and deep grooves.',
        coverUrl: IMG_SYNTH,
        isPublic: true,
        isEditorial: true,
        followerCount: 51900,
        shareSlug: 'obsidian-electronic',
      },
      {
        title: 'After Hours Studio',
        description: 'Warm analog Jazz, R&B, and late-night vocal sessions.',
        coverUrl: IMG_SOUL,
        isPublic: true,
        isEditorial: true,
        followerCount: 38400,
        shareSlug: 'after-hours-studio',
      },
    ])
    .returning();

  const plMap = new Map(insertedPlaylists.map((p) => [p.shareSlug, p]));

  await db.insert(playlistSongs).values([
    { playlistId: plMap.get('global-pulse-2026')!.id, songId: songMap.get('golden-meridian')!.id, position: 0 },
    { playlistId: plMap.get('global-pulse-2026')!.id, songId: songMap.get('log-drum-horizon')!.id, position: 1 },
    { playlistId: plMap.get('global-pulse-2026')!.id, songId: songMap.get('starlight-cue')!.id, position: 2 },
    { playlistId: plMap.get('global-pulse-2026')!.id, songId: songMap.get('solstice-fuego')!.id, position: 3 },
    { playlistId: plMap.get('obsidian-electronic')!.id, songId: songMap.get('prism-state')!.id, position: 0 },
    { playlistId: plMap.get('obsidian-electronic')!.id, songId: songMap.get('lime-wavelength')!.id, position: 1 },
    { playlistId: plMap.get('obsidian-electronic')!.id, songId: songMap.get('concrete-echoes')!.id, position: 2 },
    { playlistId: plMap.get('after-hours-studio')!.id, songId: songMap.get('velvet-ribbon')!.id, position: 0 },
    { playlistId: plMap.get('after-hours-studio')!.id, songId: songMap.get('late-night-tape')!.id, position: 1 },
    { playlistId: plMap.get('after-hours-studio')!.id, songId: songMap.get('chamber-etude-no-4')!.id, position: 2 },
  ]);

  // 6. Seed Platform Announcement
  await db.insert(announcements).values({
    title: 'Welcome to MUSIQ Worldwide Studio',
    body: 'Stream original lossless-ready tracks, customize your 5-band Web Audio equalizer, or load local MP3/WAV/M4A/FLAC files straight from your device.',
    active: true,
  });
}
