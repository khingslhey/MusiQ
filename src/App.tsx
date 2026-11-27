/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import {
  Bell,
  Compass,
  Crown,
  Disc,
  Flame,
  HardDrive,
  Home,
  Library,
  ListMusic,
  LogOut,
  Menu,
  Mic2,
  Music2,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AudioEngineProvider, useAudioEngine } from './audio/AudioEngineContext';
import { PlaylistPickerModal } from './components/PlaylistPickerModal';
import { PlayerBar } from './components/PlayerBar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { apiFetch } from './lib/api';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ArtistStudioPage } from './pages/ArtistStudioPage';
import { AuthPages } from './pages/AuthPages';
import { AlbumDetailPage, ArtistProfilePage, PlaylistDetailPage } from './pages/DetailPages';
import { HomeAndDiscoveryPages } from './pages/HomeAndDiscoveryPages';
import { LibraryPage } from './pages/LibraryPage';
import { LocalMusicPage } from './pages/LocalMusicPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { WelcomePage } from './pages/WelcomePage';
import type { AppRoute, SongItem } from './types';

function MusiqShell() {
  const { user, token, isAuthenticated, logout } = useAuth();
  const { toastMessage } = useLibrary();
  const { currentTrack } = useAudioEngine();

  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('playlist')) return 'playlist-detail';
    }
    return 'welcome';
  });

  const [activeArtistSlug, setActiveArtistSlug] = useState<string>('');
  const [activeAlbumSlug, setActiveAlbumSlug] = useState<string>('');
  const [activePlaylistKey, setActivePlaylistKey] = useState<string | number>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('playlist') || '';
    }
    return '';
  });

  const [pickerSong, setPickerSong] = useState<SongItem | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{ id: number; title: string; message: string; isRead: boolean; createdAt: string }>
  >([]);

  // Auth flow cross-screen state
  const [pendingEmail, setPendingEmail] = useState('');
  const [previewVerificationCode, setPreviewVerificationCode] = useState<string | null>(null);

  useEffect(() => {
    if (token && showNotifications) {
      apiFetch<{ notifications: typeof notifications }>('/api/notifications', { token })
        .then((res) => setNotifications(res.notifications))
        .catch(() => undefined);
    }
  }, [token, showNotifications]);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openArtist = (slug: string) => {
    setActiveArtistSlug(slug);
    navigate('artist-profile');
  };

  const openAlbum = (slug: string) => {
    setActiveAlbumSlug(slug);
    navigate('album-detail');
  };

  const openPlaylist = (idOrSlug: string | number) => {
    setActivePlaylistKey(idOrSlug);
    navigate('playlist-detail');
  };

  const isAuthFullScreen =
    route === 'welcome' ||
    route === 'signup' ||
    route === 'login' ||
    route === 'verify-email' ||
    route === 'forgot-password' ||
    route === 'reset-password' ||
    route === 'onboarding';

  const sidebarItems: Array<{ id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'new-releases', label: 'New Releases', icon: Sparkles },
    { id: 'genres', label: 'Genres', icon: Music2 },
    { id: 'artists', label: 'Artists', icon: Users },
    { id: 'albums', label: 'Albums', icon: Disc },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'library', label: 'My Library', icon: Library },
    { id: 'local-music', label: 'Local Music', icon: HardDrive },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderMainContent = () => {
    switch (route) {
      case 'home':
      case 'explore':
      case 'trending':
      case 'new-releases':
      case 'genres':
      case 'artists':
      case 'albums':
      case 'playlists':
        return (
          <HomeAndDiscoveryPages
            route={route}
            onNavigate={navigate}
            onOpenArtist={openArtist}
            onOpenAlbum={openAlbum}
            onOpenPlaylist={openPlaylist}
            onAddToPlaylist={setPickerSong}
          />
        );
      case 'search':
        return (
          <SearchPage
            onOpenArtist={openArtist}
            onOpenAlbum={openAlbum}
            onOpenPlaylist={openPlaylist}
            onAddToPlaylist={setPickerSong}
          />
        );
      case 'library':
        return (
          <LibraryPage
            onNavigate={navigate}
            onOpenArtist={openArtist}
            onOpenAlbum={openAlbum}
            onOpenPlaylist={openPlaylist}
            onAddToPlaylist={setPickerSong}
          />
        );
      case 'local-music':
        return <LocalMusicPage />;
      case 'artist-profile':
        return (
          <ArtistProfilePage
            slug={activeArtistSlug}
            onOpenAlbum={openAlbum}
            onAddToPlaylist={setPickerSong}
          />
        );
      case 'album-detail':
        return (
          <AlbumDetailPage
            slug={activeAlbumSlug}
            onOpenArtist={openArtist}
            onAddToPlaylist={setPickerSong}
          />
        );
      case 'playlist-detail':
        return (
          <PlaylistDetailPage
            idOrSlug={activePlaylistKey}
            onOpenArtist={openArtist}
            onDeleted={() => navigate('library')}
          />
        );
      case 'artist-studio':
        return <ArtistStudioPage onNavigate={navigate} />;
      case 'settings':
        return <SettingsPage onNavigate={navigate} />;
      case 'subscriptions':
        return <SubscriptionsPage onNavigate={navigate} />;
      case 'admin':
        return <AdminDashboardPage />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#090909] text-zinc-900 dark:text-white transition-colors">
      {isAuthFullScreen ? (
        route === 'welcome' ? (
          <WelcomePage onNavigate={navigate} />
        ) : (
          <AuthPages
            route={route}
            onNavigate={navigate}
            pendingEmail={pendingEmail}
            setPendingEmail={setPendingEmail}
            previewVerificationCode={previewVerificationCode}
            setPreviewVerificationCode={setPreviewVerificationCode}
          />
        )
      ) : (
        <div className="flex min-h-screen">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] z-30">
            <div className="px-5 py-5 border-b border-zinc-200 dark:border-[#292929] flex items-center gap-3">
              <button type="button" onClick={() => navigate('home')} className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png"
                  alt="MUSIQ logo"
                  className="w-9 h-9 rounded-xl object-cover"
                />
                <span className="font-display text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  MUSIQ
                </span>
              </button>
            </div>

            <nav className={`flex-1 overflow-y-auto px-3 py-4 space-y-1 ${currentTrack ? 'pb-28' : 'pb-6'}`}>
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[var(--musiq-accent)] text-[#090909] font-semibold'
                        : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#191919] hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-[#292929] space-y-1">
                <button
                  type="button"
                  onClick={() => navigate('artist-studio')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    route === 'artist-studio'
                      ? 'bg-[var(--musiq-accent)] text-[#090909] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#191919]'
                  }`}
                >
                  <Mic2 className="w-4 h-4 shrink-0" />
                  <span>Artist Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('subscriptions')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    route === 'subscriptions'
                      ? 'bg-[var(--musiq-accent)] text-[#090909] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#191919]'
                  }`}
                >
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>Memberships</span>
                </button>
                {user?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      route === 'admin'
                        ? 'bg-[var(--musiq-accent)] text-[#090909] font-semibold'
                        : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#191919]'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Admin Console</span>
                  </button>
                )}
              </div>
            </nav>
          </aside>

          {/* Main Viewport */}
          <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
            {/* Top Header */}
            <header className="sticky top-0 z-20 border-b border-zinc-200 dark:border-[#292929] bg-white/90 dark:bg-[#090909]/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 rounded-lg text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('search')}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-100 dark:bg-[#191919] text-xs text-zinc-500 dark:text-[#A1A1AA] hover:border-[var(--musiq-accent)] w-44 sm:w-64 text-left"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Search songs, artists...</span>
                </button>
              </div>

              <div className="flex items-center gap-3 relative">
                {isAuthenticated && user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(!showNotifications)}
                      className="p-2 rounded-xl border border-zinc-200 dark:border-[#292929] text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white"
                      aria-label="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('settings')}
                      className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-xs font-semibold text-zinc-900 dark:text-white"
                    >
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt={user.fullName} className="w-6 h-6 rounded-full object-cover" />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-[var(--musiq-accent)] text-[#090909] flex items-center justify-center font-bold">
                          {user.fullName.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="hidden sm:inline max-w-28 truncate">{user.fullName}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        navigate('welcome');
                      }}
                      className="p-2 rounded-xl text-zinc-500 hover:text-red-500"
                      title="Sign out"
                      aria-label="Sign out"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>

                    {showNotifications && (
                      <div className="absolute right-0 top-12 w-80 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] shadow-2xl p-4 space-y-3 z-50">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-zinc-900 dark:text-white">Notifications</h4>
                          <button
                            type="button"
                            onClick={async () => {
                              if (token) await apiFetch('/api/notifications/read-all', { method: 'POST', token });
                              setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                            }}
                            className="text-[11px] text-[var(--musiq-accent)] hover:underline"
                          >
                            Mark all read
                          </button>
                        </div>
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">No notifications yet.</p>
                          ) : (
                            notifications.map((n) => (
                              <div key={n.id} className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#121212] text-xs space-y-0.5">
                                <div className="font-semibold text-zinc-900 dark:text-white">{n.title}</div>
                                <div className="text-zinc-500 dark:text-[#A1A1AA]">{n.message}</div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('login')}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-white hover:text-[var(--musiq-accent)] whitespace-nowrap"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('signup')}
                      className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold whitespace-nowrap"
                    >
                      Create Account
                    </button>
                  </div>
                )}
              </div>
            </header>

            <main className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 ${currentTrack ? 'pb-40 lg:pb-32' : 'pb-24 lg:pb-12'}`}>
              {renderMainContent()}
            </main>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden bg-black/75 flex">
              <div className="w-72 bg-white dark:bg-[#121212] h-full p-4 flex flex-col border-r border-zinc-200 dark:border-[#292929]">
                <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-[#292929]">
                  <span className="font-display font-extrabold text-lg">MUSIQ</span>
                  <button type="button" onClick={() => setMobileMenuOpen(false)}>
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto py-3 space-y-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                          route === item.id ? 'bg-[var(--musiq-accent)] text-[#090909] font-semibold' : 'text-zinc-600 dark:text-[#A1A1AA]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => navigate('artist-studio')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-[#A1A1AA]"
                  >
                    <Mic2 className="w-4 h-4" />
                    Artist Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('subscriptions')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-[#A1A1AA]"
                  >
                    <Crown className="w-4 h-4" />
                    Memberships
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => navigate('admin')}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-[#A1A1AA]"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Admin Console
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
            </div>
          )}

          {/* Compact Mobile Bottom Navigation Bar */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 h-14 lg:hidden border-t border-zinc-200 dark:border-[#292929] bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md grid grid-cols-5">
            {(
              [
                ['home', 'Home', Home],
                ['search', 'Search', Search],
                ['library', 'Library', Library],
                ['local-music', 'Local', HardDrive],
                ['settings', 'Settings', Settings],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  route === id ? 'text-zinc-900 dark:text-[var(--musiq-accent)]' : 'text-zinc-500 dark:text-[#A1A1AA]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* Persistent Bottom Audio Player stays mounted across ALL pages */}
      <PlayerBar onAddToPlaylist={setPickerSong} onNavigateArtist={openArtist} />

      {/* Add-to-Playlist Modal */}
      <PlaylistPickerModal song={pickerSong} onClose={() => setPickerSong(null)} />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#191919] border border-[#B7FF45]/50 text-xs font-semibold text-white shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LibraryProvider>
        <AudioEngineProvider>
          <MusiqShell />
        </AudioEngineProvider>
      </LibraryProvider>
    </AuthProvider>
  );
}
