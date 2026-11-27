import { Play, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { SongRow } from '../components/SongRow';
import { VisualizerCanvas } from '../components/VisualizerCanvas';
import type { AppRoute, SongItem } from '../types';

interface HomeAndDiscoveryProps {
  route: 'home' | 'explore' | 'trending' | 'new-releases' | 'genres' | 'artists' | 'albums' | 'playlists';
  onNavigate: (route: AppRoute) => void;
  onOpenArtist: (slug: string) => void;
  onOpenAlbum: (slug: string) => void;
  onOpenPlaylist: (idOrSlug: string | number) => void;
  onAddToPlaylist: (song: SongItem) => void;
}

export function HomeAndDiscoveryPages({
  route,
  onNavigate,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onAddToPlaylist,
}: HomeAndDiscoveryProps) {
  const { user, isAuthenticated, settings } = useAuth();
  const { catalog, catalogLoading, catalogError, refreshCatalog, library } = useLibrary();
  const { playSong } = useAudioEngine();
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const compact = settings.appearance.density === 'compact';

  if (catalogLoading && catalog.songs.length === 0) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-64 rounded-2xl bg-zinc-200 dark:bg-[#191919]" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 rounded-xl bg-zinc-200 dark:bg-[#191919]" />
          ))}
        </div>
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center space-y-3">
        <p className="text-sm text-red-600 dark:text-red-300">{catalogError}</p>
        <button
          type="button"
          onClick={refreshCatalog}
          className="px-4 py-2 rounded-lg bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold"
        >
          Retry Loading Catalog
        </button>
      </div>
    );
  }

  const featured = catalog.featuredBanner;
  const filteredByGenre =
    selectedGenre === 'All'
      ? catalog.songs
      : catalog.songs.filter((s) => s.genre.toLowerCase() === selectedGenre.toLowerCase());

  if (route === 'trending') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Trending Worldwide</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Most-played original releases across global listeners on MUSIQ.
          </p>
        </div>
        <div className="space-y-1">
          {catalog.trending.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              queueContext={catalog.trending}
              onArtistClick={onOpenArtist}
              onAddToPlaylist={onAddToPlaylist}
              compact={compact}
            />
          ))}
        </div>
      </div>
    );
  }

  if (route === 'new-releases') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">New Releases</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Fresh singles, EPs, and studio albums from verified MUSIQ creators.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {catalog.albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onOpenAlbum(album.slug)}
              className="group text-left rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 hover:border-[var(--musiq-accent)] transition-colors"
            >
              <div className="aspect-square rounded-xl overflow-hidden mb-3">
                <Artwork src={album.coverUrl} alt={album.title} className="w-full h-full group-hover:scale-105 transition-transform duration-300" />
              </div>
              <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{album.title}</div>
              <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                {album.artistName} · {album.releaseDate}
              </div>
            </button>
          ))}
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Latest Tracks</h2>
          <div className="space-y-1">
            {catalog.newReleases.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                queueContext={catalog.newReleases}
                onArtistClick={onOpenArtist}
                onAddToPlaylist={onAddToPlaylist}
                compact={compact}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (route === 'genres') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Browse by Genre</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Explore 15 curated global sound categories.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['All', ...catalog.genres.map((g) => g.name)].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedGenre(name)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                selectedGenre === name
                  ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)]'
                  : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-700 dark:text-[#A1A1AA]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {catalog.genres.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGenre(g.name)}
              className={`group relative rounded-2xl overflow-hidden border text-left p-4 h-36 flex flex-col justify-between transition-all ${
                selectedGenre === g.name
                  ? 'border-[var(--musiq-accent)] ring-1 ring-[var(--musiq-accent)]'
                  : 'border-zinc-200 dark:border-[#292929]'
              }`}
            >
              <img
                src={g.coverUrl}
                alt={g.name}
                className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30" />
              <div className="relative z-10 mt-auto">
                <div className="text-base font-bold text-white">{g.name}</div>
                <p className="text-[11px] text-zinc-300 line-clamp-2 mt-0.5">{g.description}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-2 pt-2">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            {selectedGenre === 'All' ? 'All Genre Tracks' : `${selectedGenre} Tracks`}
          </h2>
          {filteredByGenre.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] py-4">
              No tracks uploaded under {selectedGenre} yet. Artists can submit tracks in Artist Studio.
            </p>
          ) : (
            <div className="space-y-1">
              {filteredByGenre.map((song, idx) => (
                <SongRow
                  key={song.id}
                  song={song}
                  index={idx}
                  queueContext={filteredByGenre}
                  onArtistClick={onOpenArtist}
                  onAddToPlaylist={onAddToPlaylist}
                  compact={compact}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (route === 'artists') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Artists on MUSIQ</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Verified creators shaping global sound across continents.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {catalog.artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onOpenArtist(artist.slug)}
              className="group rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-4 text-left hover:border-[var(--musiq-accent)] transition-colors"
            >
              <div className="aspect-square rounded-full overflow-hidden mb-4 border border-zinc-200 dark:border-[#292929]">
                <Artwork src={artist.avatarUrl} alt={artist.name} className="w-full h-full" rounded="rounded-full" />
              </div>
              <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{artist.name}</div>
              <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                {artist.country} · {artist.genres.slice(0, 2).join(', ')}
              </div>
              <div className="font-mono-nums text-[11px] text-zinc-400 dark:text-[#A1A1AA] mt-1">
                {artist.monthlyListeners.toLocaleString()} monthly listeners
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (route === 'albums') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Albums & EPs</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">Full studio records and curated singles.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {catalog.albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onOpenAlbum(album.slug)}
              className="group rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3.5 text-left hover:border-[var(--musiq-accent)] transition-colors"
            >
              <div className="aspect-square rounded-xl overflow-hidden mb-3">
                <Artwork src={album.coverUrl} alt={album.title} className="w-full h-full" />
              </div>
              <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{album.title}</div>
              <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                {album.artistName} · {album.genre}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (route === 'playlists') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Public Playlists</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">Editorial selections and community mixes.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {catalog.playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenPlaylist(pl.shareSlug)}
              className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-4 text-left hover:border-[var(--musiq-accent)] transition-colors flex items-center gap-4"
            >
              <Artwork src={pl.coverUrl} alt={pl.title} className="w-20 h-20" />
              <div className="min-w-0">
                <div className="text-base font-bold text-zinc-900 dark:text-white truncate">{pl.title}</div>
                <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] line-clamp-2 mt-1">{pl.description}</p>
                <div className="font-mono-nums text-[11px] text-zinc-400 dark:text-[#A1A1AA] mt-1.5">
                  {pl.followerCount.toLocaleString()} followers
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // HOME & EXPLORE VIEW
  return (
    <div className="space-y-10">
      {/* Personalized Greeting & Announcements */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-zinc-600 dark:text-[var(--musiq-accent)]">
            {route === 'explore' ? 'Global Discovery' : isAuthenticated ? `Welcome back, ${user?.fullName.split(' ')[0]}` : 'Your World. Your Music.'}
          </p>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white mt-0.5">
            {route === 'explore' ? 'Explore Worldwide Sound' : 'Listen Without Borders'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('local-music')}
            className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs font-semibold text-zinc-800 dark:text-white hover:border-[var(--musiq-accent)] whitespace-nowrap"
          >
            Open Local Music
          </button>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => onNavigate('signup')}
              className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold whitespace-nowrap"
            >
              Create Account
            </button>
          )}
        </div>
      </div>

      {/* Platform Announcement Banner */}
      {catalog.announcements.length > 0 && (
        <div className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#121212] px-4 py-3 flex items-center justify-between gap-4">
          <div className="text-xs text-zinc-700 dark:text-zinc-200">
            <span className="font-semibold text-zinc-900 dark:text-[var(--musiq-accent)] mr-2">
              {catalog.announcements[0].title}:
            </span>
            {catalog.announcements[0].body}
          </div>
        </div>
      )}

      {/* Featured Music Banner */}
      {featured && (
        <section className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-[#292929] bg-[#121212]">
          <img
            src="/src/assets/images/hero_musiq_banner_1795789383303.jpg"
            alt={featured.title}
            className="w-full h-64 sm:h-72 object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090909] via-[#090909]/85 to-transparent" />
          <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B7FF45]">
              <Sparkles className="w-4 h-4" />
              Featured Studio Release · {featured.genre}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl sm:text-4xl font-extrabold text-white">{featured.title}</h2>
                <p className="text-sm text-[#A1A1AA]">
                  {featured.artistName} · {featured.albumTitle || 'Single'} · {featured.bpm} BPM
                </p>
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => playSong(featured, catalog.songs)}
                    className="px-5 py-2.5 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Stream Now
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenArtist(featured.artistSlug)}
                    className="px-4 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-white text-sm font-medium hover:border-[#B7FF45]"
                  >
                    View Artist
                  </button>
                </div>
              </div>
              <div className="hidden md:block w-64">
                <VisualizerCanvas height={48} bars={28} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recently Played (when authenticated & has history) */}
      {isAuthenticated && library.recentlyPlayed.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Recently Played</h2>
            <button type="button" onClick={() => onNavigate('library')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
              Full History
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {library.recentlyPlayed.slice(0, 6).map((song) => (
              <button
                key={song.id}
                type="button"
                onClick={() => playSong(song, library.recentlyPlayed)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-2.5 text-left hover:border-[var(--musiq-accent)] transition-colors"
              >
                <div className="aspect-square rounded-lg overflow-hidden mb-2">
                  <Artwork src={song.coverUrl} alt={song.title} className="w-full h-full" />
                </div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{song.title}</div>
                <div className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] truncate">{song.artistName}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Trending Worldwide */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Trending Worldwide</h2>
          <button type="button" onClick={() => onNavigate('trending')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
            View all
          </button>
        </div>
        <div className="space-y-1">
          {catalog.trending.slice(0, 5).map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              queueContext={catalog.trending}
              onArtistClick={onOpenArtist}
              onAddToPlaylist={onAddToPlaylist}
              compact={compact}
            />
          ))}
        </div>
      </section>

      {/* Popular Artists */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Popular Artists</h2>
          <button type="button" onClick={() => onNavigate('artists')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
            See all
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {catalog.artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onOpenArtist(artist.slug)}
              className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-center hover:border-[var(--musiq-accent)] transition-colors"
            >
              <div className="aspect-square rounded-full overflow-hidden mb-3">
                <Artwork src={artist.avatarUrl} alt={artist.name} className="w-full h-full" rounded="rounded-full" />
              </div>
              <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">{artist.name}</div>
              <div className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] truncate">{artist.country}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Recommended Albums & Popular Playlists */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Recommended Albums</h2>
            <button type="button" onClick={() => onNavigate('albums')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
              Browse Albums
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {catalog.albums.slice(0, 6).map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onOpenAlbum(album.slug)}
                className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-left hover:border-[var(--musiq-accent)] transition-colors"
              >
                <div className="aspect-square rounded-lg overflow-hidden mb-2.5">
                  <Artwork src={album.coverUrl} alt={album.title} className="w-full h-full" />
                </div>
                <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{album.title}</div>
                <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{album.artistName}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Popular Playlists</h2>
            <button type="button" onClick={() => onNavigate('playlists')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
              All Playlists
            </button>
          </div>
          <div className="space-y-3">
            {catalog.playlists.slice(0, 4).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenPlaylist(pl.shareSlug)}
                className="w-full rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 flex items-center gap-3.5 text-left hover:border-[var(--musiq-accent)] transition-colors"
              >
                <Artwork src={pl.coverUrl} alt={pl.title} className="w-16 h-16" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{pl.title}</div>
                  <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] line-clamp-1">{pl.description}</p>
                  <div className="font-mono-nums text-[11px] text-zinc-400 dark:text-[#A1A1AA] mt-1">
                    {pl.followerCount.toLocaleString()} followers
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Music by Genre (All 15 Genres) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Music by Genre</h2>
          <button type="button" onClick={() => onNavigate('genres')} className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA] hover:underline">
            Explore Genres
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {catalog.genres.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setSelectedGenre(g.name);
                onNavigate('genres');
              }}
              className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs font-semibold text-zinc-800 dark:text-white hover:border-[var(--musiq-accent)] transition-colors"
            >
              {g.name}
            </button>
          ))}
        </div>
      </section>

      {/* Personalized Recommendations */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Recommended for You</h2>
        <div className="space-y-1">
          {catalog.recommendations.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              queueContext={catalog.recommendations}
              onArtistClick={onOpenArtist}
              onAddToPlaylist={onAddToPlaylist}
              compact={compact}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
