import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Disc3, Lock, Mic2, Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import type { AlbumItem, AppRoute, ArtistItem, SongItem } from '../types';

interface ArtistApplicationRow {
  id: number;
  artistName: string;
  country: string;
  genres: string[];
  status: string;
  reviewNotes?: string | null;
  createdAt: string;
}

export function ArtistStudioPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { isAuthenticated, token } = useAuth();
  const { catalog, refreshCatalog, showToast } = useLibrary();

  const [loading, setLoading] = useState(true);
  const [artist, setArtist] = useState<ArtistItem | null>(null);
  const [applications, setApplications] = useState<ArtistApplicationRow[]>([]);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [totalPlays, setTotalPlays] = useState(0);

  // Application form
  const [appName, setAppName] = useState('');
  const [appCountry, setAppCountry] = useState('');
  const [appBio, setAppBio] = useState('');
  const [appGenres, setAppGenres] = useState<string[]>(['Afrobeats']);
  const [appPortfolio, setAppPortfolio] = useState('');

  // Song submission form
  const [songTitle, setSongTitle] = useState('');
  const [songGenre, setSongGenre] = useState('Afrobeats');
  const [songBpm, setSongBpm] = useState(112);
  const [songAlbumId, setSongAlbumId] = useState<string>('');
  const [songLyrics, setSongLyrics] = useState('');
  const [songCoverData, setSongCoverData] = useState<string | null>(null);
  const [songAudioData, setSongAudioData] = useState<string | null>(null);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  // Release form
  const [relTitle, setRelTitle] = useState('');
  const [relType, setRelType] = useState<'single' | 'ep' | 'album'>('single');
  const [relGenre, setRelGenre] = useState('Afrobeats');

  // Bio edit
  const [editBio, setEditBio] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadStudio = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        artist: ArtistItem | null;
        applications: ArtistApplicationRow[];
        songs: SongItem[];
        albums: AlbumItem[];
        totalPlays: number;
      }>('/api/artist/me', { token });
      setArtist(res.artist);
      setApplications(res.applications);
      setSongs(res.songs);
      setAlbums(res.albums);
      setTotalPlays(res.totalPlays);
      if (res.artist) setEditBio(res.artist.bio);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-8 text-center space-y-4">
        <Lock className="w-8 h-8 text-[var(--musiq-accent)] mx-auto" />
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">MUSIQ Artist Studio</h1>
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">
          Sign in to apply for an artist account, upload original tracks, and monitor your stream analytics.
        </p>
        <div className="flex justify-center gap-3">
          <button type="button" onClick={() => onNavigate('login')} className="px-5 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  if (loading) return <div className="py-12 text-sm text-zinc-500">Loading Artist Studio...</div>;

  if (!artist) {
    return (
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Apply for a MUSIQ Artist Account</h1>
          <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
            Verified artists can release singles, EPs, and albums to listeners worldwide.
          </p>
        </div>

        {applications.length > 0 && (
          <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Your Application Status</h2>
            {applications.map((a) => (
              <div key={a.id} className="text-xs text-zinc-600 dark:text-[#A1A1AA] flex items-center justify-between py-2 border-t border-zinc-200 dark:border-[#292929]">
                <span>
                  <strong>{a.artistName}</strong> ({a.country})
                </span>
                <span className="capitalize font-semibold text-[var(--musiq-accent)]">{a.status}</span>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmitting(true);
            try {
              await apiFetch('/api/artist/apply', {
                method: 'POST',
                token,
                body: JSON.stringify({
                  artistName: appName,
                  country: appCountry,
                  bio: appBio,
                  genres: appGenres,
                  portfolioUrl: appPortfolio,
                }),
              });
              showToast('Artist application submitted for administrator review');
              await loadStudio();
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Application failed');
            } finally {
              setSubmitting(false);
            }
          }}
          className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Artist / Stage Name</label>
            <input
              type="text"
              required
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Country</label>
              <input
                type="text"
                required
                value={appCountry}
                onChange={(e) => setAppCountry(e.target.value)}
                placeholder="Ghana"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Primary Genre</label>
              <select
                value={appGenres[0]}
                onChange={(e) => setAppGenres([e.target.value])}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              >
                {catalog.genres.map((g) => (
                  <option key={g.id} value={g.name}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Artist Biography (min 15 chars)</label>
            <textarea
              rows={3}
              required
              value={appBio}
              onChange={(e) => setAppBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Portfolio / Rights Link (Optional)</label>
            <input
              type="url"
              value={appPortfolio}
              onChange={(e) => setAppPortfolio(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm"
          >
            {submitting ? 'Submitting...' : 'Submit Artist Application'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Artwork src={artist.avatarUrl} alt={artist.name} className="w-16 h-16" rounded="rounded-full" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{artist.name}</h1>
              {artist.verified && <BadgeCheck className="w-5 h-5 text-[var(--musiq-accent)]" />}
            </div>
            <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
              Artist Studio · {songs.length} tracks · <span className="font-mono-nums">{totalPlays.toLocaleString()}</span> total streams
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Submit New Song */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmitting(true);
            try {
              await apiFetch('/api/artist/songs', {
                method: 'POST',
                token,
                body: JSON.stringify({
                  title: songTitle,
                  genre: songGenre,
                  bpm: songBpm,
                  albumId: songAlbumId ? Number(songAlbumId) : null,
                  lyrics: songLyrics,
                  coverUrl: songCoverData,
                  audioDataUrl: songAudioData,
                  rightsConfirmed,
                }),
              });
              setSongTitle('');
              setSongLyrics('');
              setSongAudioData(null);
              setRightsConfirmed(false);
              showToast('Track submitted for rights and compliance review');
              await loadStudio();
              await refreshCatalog();
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Submission failed');
            } finally {
              setSubmitting(false);
            }
          }}
          className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Mic2 className="w-5 h-5 text-[var(--musiq-accent)]" />
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Submit Original Music</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Track Title</label>
              <input
                type="text"
                required
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Genre</label>
              <select
                value={songGenre}
                onChange={(e) => setSongGenre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              >
                {catalog.genres.map((g) => (
                  <option key={g.id} value={g.name}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Release / Album (Optional)</label>
              <select
                value={songAlbumId}
                onChange={(e) => setSongAlbumId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
              >
                <option value="">Standalone Single</option>
                {albums.map((al) => (
                  <option key={al.id} value={al.id}>{al.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Tempo (BPM)</label>
              <input
                type="number"
                min={60}
                max={180}
                value={songBpm}
                onChange={(e) => setSongBpm(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm font-mono-nums text-zinc-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-medium text-zinc-700 dark:text-white">
              <Upload className="w-3.5 h-3.5 text-[var(--musiq-accent)]" />
              {songAudioData ? 'Audio Master Attached' : 'Upload Audio File (MP3/WAV/M4A)'}
              <input
                type="file"
                accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/flac"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setSongAudioData(reader.result);
                  };
                  reader.readAsDataURL(f);
                }}
                className="hidden"
              />
            </label>

            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-medium text-zinc-700 dark:text-white">
              <Disc3 className="w-3.5 h-3.5 text-[var(--musiq-accent)]" />
              {songCoverData ? 'Cover Artwork Attached' : 'Upload Cover Art'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setSongCoverData(reader.result);
                  };
                  reader.readAsDataURL(f);
                }}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] mb-1">Lyrics (Optional)</label>
            <textarea
              rows={3}
              value={songLyrics}
              onChange={(e) => setSongLyrics(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-[#A1A1AA] cursor-pointer">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              onChange={(e) => setRightsConfirmed(e.target.checked)}
              className="mt-0.5 accent-[var(--musiq-accent)]"
            />
            <span>
              I confirm this recording is original or fully licensed for global distribution on MUSIQ. Submissions are reviewed before public release.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm"
          >
            {submitting ? 'Submitting...' : 'Submit Track for Review'}
          </button>
        </form>

        {/* Right: Create Release + Edit Bio */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/artist/albums', {
                method: 'POST',
                token,
                body: JSON.stringify({ title: relTitle, releaseType: relType, genre: relGenre }),
              });
              setRelTitle('');
              showToast('Release created');
              await loadStudio();
            }}
            className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">Create Release (Album / EP / Single)</h3>
            <input
              type="text"
              required
              value={relTitle}
              onChange={(e) => setRelTitle(e.target.value)}
              placeholder="Release title"
              className="w-full px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={relType}
                onChange={(e) => setRelType(e.target.value as 'single' | 'ep' | 'album')}
                className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
              >
                <option value="single">Single</option>
                <option value="ep">EP</option>
                <option value="album">Album</option>
              </select>
              <select
                value={relGenre}
                onChange={(e) => setRelGenre(e.target.value)}
                className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
              >
                {catalog.genres.map((g) => (
                  <option key={g.id} value={g.name}>{g.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Create Release
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/artist/profile', {
                method: 'PATCH',
                token,
                body: JSON.stringify({ bio: editBio }),
              });
              showToast('Artist biography updated');
              await loadStudio();
            }}
            className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">Manage Artist Profile</h3>
            <textarea
              rows={3}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-900 dark:text-white hover:border-[var(--musiq-accent)]">
              Save Biography
            </button>
          </form>
        </div>
      </div>

      {/* Submitted Tracks Table */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Your Songs & Compliance Status</h2>
        <div className="space-y-2">
          {songs.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 p-3 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Artwork src={s.coverUrl} alt={s.title} className="w-10 h-10" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">{s.title}</div>
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    {s.genre} · <span className="font-mono-nums">{s.playCount.toLocaleString()}</span> plays · Status:{' '}
                    <span className="capitalize font-semibold text-[var(--musiq-accent)]">{s.approvalStatus}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/artist/songs/${s.id}`, { method: 'DELETE', token });
                  showToast('Track deleted');
                  await loadStudio();
                  await refreshCatalog();
                }}
                className="p-2 text-zinc-400 hover:text-red-500"
                aria-label="Delete track"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
