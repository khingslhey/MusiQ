import { useEffect, useState } from 'react';
import { Clock, Search as SearchIcon, Trash2, TrendingUp, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { SongRow } from '../components/SongRow';
import type { AlbumItem, ArtistItem, GenreItem, PlaylistItem, SongItem } from '../types';

interface SearchPageProps {
  onOpenArtist: (slug: string) => void;
  onOpenAlbum: (slug: string) => void;
  onOpenPlaylist: (idOrSlug: string | number) => void;
  onAddToPlaylist: (song: SongItem) => void;
}

const TRENDING_TERMS = ['Afrobeats', 'Amapiano', 'Golden Meridian', 'Prism State', 'Nadia Vance', 'Jazz'];

export function SearchPage({
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onAddToPlaylist,
}: SearchPageProps) {
  const { catalog } = useLibrary();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'songs' | 'artists' | 'albums' | 'playlists' | 'genres'>('all');
  const [genreFilter, setGenreFilter] = useState('all');
  const [history, setHistory] = useState<string[]>(['Afrobeats', 'Log Drum Horizon', 'Nadia Vance']);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    songs: SongItem[];
    artists: ArtistItem[];
    albums: AlbumItem[];
    playlists: PlaylistItem[];
    genres: GenreItem[];
  }>({
    songs: [],
    artists: [],
    albums: [],
    playlists: [],
    genres: [],
  });

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch<typeof results>(
          `/api/catalog/search?q=${encodeURIComponent(query.trim())}&genre=${encodeURIComponent(genreFilter)}`
        );
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, genreFilter]);

  const commitSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setQuery(clean);
    setHistory((prev) => [clean, ...prev.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 8));
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Search MUSIQ</h1>
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
          Find songs, artists, albums, playlists, and genres across the platform.
        </p>
      </div>

      {/* Search Bar & Genre Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitSearchTerm(query);
            }}
            placeholder="Search songs, artists, albums, playlists, genres..."
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--musiq-accent)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <select
          value={genreFilter}
          onChange={(e) => setGenreFilter(e.target.value)}
          className="px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--musiq-accent)]"
        >
          <option value="all">All Genres</option>
          {catalog.genres.map((g) => (
            <option key={g.id} value={g.name}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'songs', 'artists', 'albums', 'playlists', 'genres'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setCategory(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-colors ${
              category === tab
                ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)]'
                : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-600 dark:text-[#A1A1AA]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Recent & Trending Searches when input is empty */}
      {!query.trim() && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
                <Clock className="w-4 h-4 text-[var(--musiq-accent)]" />
                Recently Searched
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-xs text-zinc-500 hover:text-red-500 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear history
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">Your recent searches will appear here.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {history.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => commitSearchTerm(term)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#191919] text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border hover:border-[var(--musiq-accent)]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <TrendingUp className="w-4 h-4 text-[var(--musiq-accent)]" />
              Trending Searches
            </div>
            <div className="flex flex-wrap gap-2">
              {TRENDING_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => commitSearchTerm(term)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#191919] text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:text-[var(--musiq-accent)]"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="text-sm text-zinc-500 dark:text-[#A1A1AA]">Searching catalog...</div>
      ) : (
        <div className="space-y-8">
          {(category === 'all' || category === 'songs') && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Songs ({results.songs.length})</h2>
              {results.songs.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">No matching songs found.</p>
              ) : (
                <div className="space-y-1">
                  {results.songs.map((song, idx) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      index={idx}
                      queueContext={results.songs}
                      onArtistClick={onOpenArtist}
                      onAddToPlaylist={onAddToPlaylist}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {(category === 'all' || category === 'artists') && results.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Artists ({results.artists.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => onOpenArtist(artist.slug)}
                    className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-left hover:border-[var(--musiq-accent)]"
                  >
                    <Artwork src={artist.avatarUrl} alt={artist.name} className="w-full aspect-square mb-2.5" rounded="rounded-full" />
                    <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{artist.name}</div>
                    <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{artist.country}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'albums') && results.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Albums ({results.albums.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {results.albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => onOpenAlbum(album.slug)}
                    className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 text-left hover:border-[var(--musiq-accent)]"
                  >
                    <Artwork src={album.coverUrl} alt={album.title} className="w-full aspect-square mb-2.5" />
                    <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{album.title}</div>
                    <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{album.artistName}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'playlists') && results.playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Playlists ({results.playlists.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onOpenPlaylist(pl.shareSlug)}
                    className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] p-3 flex items-center gap-3 text-left hover:border-[var(--musiq-accent)]"
                  >
                    <Artwork src={pl.coverUrl} alt={pl.title} className="w-14 h-14" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{pl.title}</div>
                      <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">{pl.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'genres') && results.genres.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Genres ({results.genres.length})</h2>
              <div className="flex flex-wrap gap-2">
                {results.genres.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenreFilter(g.name)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs font-semibold text-zinc-900 dark:text-white hover:border-[var(--musiq-accent)]"
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
