import { useEffect, useState } from 'react';
import {
  Bell,
  Database,
  HardDrive,
  Headphones,
  Info,
  Palette,
  Shield,
  Sliders,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { EqualizerPanel } from '../components/EqualizerPanel';
import { ANDROID_NATIVE_ROADMAP, getRuntimeCapabilities } from '../architecture/androidBridge';
import type { AppRoute } from '../types';

const ACCENT_PRESETS = [
  { name: 'MUSIQ Lime', hex: '#B7FF45' },
  { name: 'Emerald Studio', hex: '#34D399' },
  { name: 'Solar Amber', hex: '#FBBF24' },
  { name: 'Electric Sky', hex: '#38BDF8' },
  { name: 'Coral Pulse', hex: '#FB7185' },
];

export function SettingsPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, token, isAuthenticated, settings, updateSettings, refreshUser, logout } = useAuth();
  const { localTracks, localPlaylists, clearLocalTracks, showToast } = useLibrary();

  const [section, setSection] = useState<
    'playback' | 'local' | 'equalizer' | 'background' | 'appearance' | 'notifications' | 'account' | 'data' | 'about'
  >('playback');

  // Account controls
  const [editFullName, setEditFullName] = useState(user?.fullName || '');
  const [editBio, setEditBio] = useState(user?.bio || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<
    Array<{ id: number; deviceLabel: string; createdAt: string; expiresAt: string; isCurrent: boolean }>
  >([]);
  const [storageInfo, setStorageInfo] = useState<{ usageMb: string; quotaMb: string } | null>(null);

  const capabilities = getRuntimeCapabilities();

  useEffect(() => {
    if (user) {
      setEditFullName(user.fullName);
      setEditBio(user.bio || '');
    }
  }, [user]);

  useEffect(() => {
    if (section === 'account' && token) {
      apiFetch<{ sessions: typeof sessions }>('/api/auth/sessions', { token })
        .then((res) => setSessions(res.sessions))
        .catch(() => undefined);
    }
    if (section === 'data' && navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const usageMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
        const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        setStorageInfo({ usageMb, quotaMb });
      });
    }
  }, [section, token]);

  const navItems: Array<{ id: typeof section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'playback', label: 'A. Playback', icon: Volume2 },
    { id: 'local', label: 'B. Local Music', icon: HardDrive },
    { id: 'equalizer', label: 'C. Audio & Equalizer', icon: Sliders },
    { id: 'background', label: 'D. Background & Lock Screen', icon: Headphones },
    { id: 'appearance', label: 'E. Appearance', icon: Palette },
    { id: 'notifications', label: 'F. Notifications', icon: Bell },
    { id: 'account', label: 'G. Account & Privacy', icon: Shield },
    { id: 'data', label: 'H. Data & Storage', icon: Database },
    { id: 'about', label: 'I. About & Android Plan', icon: Info },
  ];

  const Toggle = ({
    label,
    desc,
    checked,
    onChange,
  }: {
    label: string;
    desc?: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }) => (
    <label className="flex items-center justify-between gap-4 py-3 border-b border-zinc-200 dark:border-[#292929] last:border-b-0 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-zinc-900 dark:text-white">{label}</div>
        {desc && <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">{desc}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[var(--musiq-accent)] shrink-0"
      />
    </label>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
          Configure audio DSP, playback behavior, appearance, privacy, and storage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Settings Nav */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors ${
                  active
                    ? 'bg-[var(--musiq-accent)] text-[#090909]'
                    : 'text-zinc-700 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#191919]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Settings Panel */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-6 space-y-6">
          {section === 'playback' && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Playback Settings</h2>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">Streaming Audio Quality</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['standard', 'high', 'lossless'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => updateSettings({ playback: { ...settings.playback, audioQuality: q } })}
                      className={`py-2 rounded-xl text-xs font-semibold capitalize border ${
                        settings.playback.audioQuality === q
                          ? 'border-[var(--musiq-accent)] bg-[var(--musiq-accent)]/15 text-zinc-900 dark:text-[var(--musiq-accent)]'
                          : 'border-zinc-200 dark:border-[#292929] text-zinc-600 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-900 dark:text-white">Crossfade Duration</span>
                  <span className="font-mono-nums text-[var(--musiq-accent)]">
                    {settings.playback.crossfadeSeconds === 0 ? 'Off' : `${settings.playback.crossfadeSeconds}s`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={settings.playback.crossfadeSeconds}
                  onChange={(e) =>
                    updateSettings({ playback: { ...settings.playback, crossfadeSeconds: Number(e.target.value) } })
                  }
                  className="w-full musiq-range"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-900 dark:text-white">Playback Speed</span>
                  <span className="font-mono-nums text-[var(--musiq-accent)]">{settings.playback.playbackSpeed}x</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[0.75, 0.9, 1, 1.15, 1.25, 1.5].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => updateSettings({ playback: { ...settings.playback, playbackSpeed: spd } })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono-nums border ${
                        settings.playback.playbackSpeed === spd
                          ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)] font-semibold'
                          : 'border-zinc-200 dark:border-[#292929] text-zinc-600 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Toggle
                  label="Gapless Playback"
                  desc="Transition immediately between sequential queue tracks."
                  checked={settings.playback.gapless}
                  onChange={(v) => updateSettings({ playback: { ...settings.playback, gapless: v } })}
                />
                <Toggle
                  label="Volume Normalization (Web Audio DynamicsCompressor)"
                  desc="Levels loudness variations across tracks in real time."
                  checked={settings.playback.normalizeVolume}
                  onChange={(v) => updateSettings({ playback: { ...settings.playback, normalizeVolume: v } })}
                />
                <Toggle
                  label="Shuffle Mode Default"
                  checked={settings.playback.shuffle}
                  onChange={(v) => updateSettings({ playback: { ...settings.playback, shuffle: v } })}
                />
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] p-3.5 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <strong>Audio Focus / Play Together with Other Apps:</strong> Managed by the operating system. Full audio-focus ducking control requires the future native Android ExoPlayer integration.
              </div>
            </div>
          )}

          {section === 'local' && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Local Music Management</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919]">
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">Loaded Local Tracks</div>
                  <div className="text-2xl font-mono-nums font-bold text-zinc-900 dark:text-white mt-1">{localTracks.length}</div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919]">
                  <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">Local Playlists</div>
                  <div className="text-2xl font-mono-nums font-bold text-zinc-900 dark:text-white mt-1">{localPlaylists.length}</div>
                </div>
              </div>
              <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                Supported browser formats: MP3, WAV, M4A, OGG, and FLAC (where decoder supported). Automatic whole-phone folder scanning requires native Android MediaStore permissions.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('local-music')}
                  className="px-4 py-2.5 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs"
                >
                  Open Local Music Player
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearLocalTracks();
                    showToast('Local track selections cleared');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-red-500/40 text-xs font-semibold text-red-500"
                >
                  Clear Local Selections
                </button>
              </div>
            </div>
          )}

          {section === 'equalizer' && <EqualizerPanel />}

          {section === 'background' && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Background & Lock Screen</h2>
              <Toggle
                label="Media Session Lock-Screen Controls"
                desc="Expose artwork, title, play/pause, next/previous, and seek to browser & OS lock-screen media controls."
                checked={settings.background.lockScreenControls}
                onChange={(v) => updateSettings({ background: { ...settings.background, lockScreenControls: v } })}
              />
              <Toggle
                label="Headphone / Media Key Controls"
                desc="Respond to Media Session play/pause/skip hardware triggers."
                checked={settings.background.headphoneControls}
                onChange={(v) => updateSettings({ background: { ...settings.background, headphoneControls: v } })}
              />
              <div className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] p-4 space-y-2 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <div className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[var(--musiq-accent)]" />
                  Native Android Background Playback & Battery Guidance
                </div>
                <p>
                  Current runtime: <strong className="uppercase">{capabilities.platform}</strong>. On the web, audio continues across all MUSIQ pages as long as the tab remains open. True OS-level background foreground services, persistent notification shades, and battery optimization exemption prompts will run natively in the Android Expo release.
                </p>
              </div>
            </div>
          )}

          {section === 'appearance' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Appearance</h2>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">Theme Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['dark', 'light', 'system'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => updateSettings({ appearance: { ...settings.appearance, theme: t } })}
                      className={`py-2.5 rounded-xl text-xs font-semibold capitalize border ${
                        settings.appearance.theme === t
                          ? 'border-[var(--musiq-accent)] bg-[var(--musiq-accent)]/15 text-zinc-900 dark:text-[var(--musiq-accent)]'
                          : 'border-zinc-200 dark:border-[#292929] text-zinc-600 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">Accent Color</label>
                <div className="flex flex-wrap gap-2.5">
                  {ACCENT_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => updateSettings({ appearance: { ...settings.appearance, accentColor: c.hex } })}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium ${
                        settings.appearance.accentColor === c.hex
                          ? 'border-[var(--musiq-accent)] text-zinc-900 dark:text-white'
                          : 'border-zinc-200 dark:border-[#292929] text-zinc-500 dark:text-[#A1A1AA]'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c.hex }} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">Layout Density</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['comfortable', 'compact'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateSettings({ appearance: { ...settings.appearance, density: d } })}
                      className={`py-2 rounded-xl text-xs font-semibold capitalize border ${
                        settings.appearance.density === d
                          ? 'border-[var(--musiq-accent)] bg-[var(--musiq-accent)]/15 text-zinc-900 dark:text-[var(--musiq-accent)]'
                          : 'border-zinc-200 dark:border-[#292929] text-zinc-600 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <Toggle
                label="Animated Audio Visualizer"
                desc="Render real-time Web Audio FFT spectrum bars in the featured banner and player."
                checked={settings.appearance.visualizer}
                onChange={(v) => updateSettings({ appearance: { ...settings.appearance, visualizer: v } })}
              />
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Notification Preferences</h2>
              <Toggle
                label="New Music Releases"
                checked={settings.notifications.newMusic}
                onChange={(v) => updateSettings({ notifications: { ...settings.notifications, newMusic: v } })}
              />
              <Toggle
                label="Followed Artist Updates"
                checked={settings.notifications.artistUpdates}
                onChange={(v) => updateSettings({ notifications: { ...settings.notifications, artistUpdates: v } })}
              />
              <Toggle
                label="New Album Alerts"
                checked={settings.notifications.newAlbums}
                onChange={(v) => updateSettings({ notifications: { ...settings.notifications, newAlbums: v } })}
              />
              <Toggle
                label="Playlist Updates"
                checked={settings.notifications.playlistUpdates}
                onChange={(v) => updateSettings({ notifications: { ...settings.notifications, playlistUpdates: v } })}
              />
            </div>
          )}

          {section === 'account' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Account & Privacy</h2>
              {!isAuthenticated ? (
                <p className="text-sm text-zinc-500 dark:text-[#A1A1AA]">
                  Sign in to manage your profile, password, active sessions, and privacy controls.
                </p>
              ) : (
                <>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch('/api/auth/me', {
                        method: 'PATCH',
                        token,
                        body: JSON.stringify({ fullName: editFullName, bio: editBio }),
                      });
                      await refreshUser();
                      showToast('Profile saved');
                    }}
                    className="space-y-3"
                  >
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Edit Profile</h3>
                    <input
                      type="text"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
                    />
                    <textarea
                      rows={2}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      placeholder="Short listener bio..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-sm text-zinc-900 dark:text-white"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-xs">
                      Save Profile
                    </button>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await apiFetch('/api/auth/change-password', {
                          method: 'POST',
                          token,
                          body: JSON.stringify({ currentPassword, newPassword }),
                        });
                        setCurrentPassword('');
                        setNewPassword('');
                        showToast('Password changed');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to update password');
                      }
                    }}
                    className="space-y-3 pt-4 border-t border-zinc-200 dark:border-[#292929]"
                  >
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Change Password</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Current password"
                        className="px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
                      />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password"
                        className="px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
                      />
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-900 dark:text-white">
                      Update Password
                    </button>
                  </form>

                  <div className="pt-4 border-t border-zinc-200 dark:border-[#292929]">
                    <Toggle
                      label="Private Listening Session"
                      desc="Pause recording new tracks into your listening history."
                      checked={settings.privacy.privateSession}
                      onChange={(v) => updateSettings({ privacy: { ...settings.privacy, privateSession: v } })}
                    />
                    <Toggle
                      label="Save Listening History"
                      checked={settings.privacy.saveHistory}
                      onChange={(v) => updateSettings({ privacy: { ...settings.privacy, saveHistory: v } })}
                    />
                  </div>

                  {/* Active Sessions */}
                  <div className="pt-4 border-t border-zinc-200 dark:border-[#292929] space-y-2">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Active Sessions ({sessions.length})</h3>
                    {sessions.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-zinc-50 dark:bg-[#191919]">
                        <div className="truncate">
                          <span className="font-semibold text-zinc-900 dark:text-white">{s.deviceLabel.slice(0, 40)}</span>
                          {s.isCurrent && <span className="ml-2 text-[var(--musiq-accent)]">(Current)</span>}
                        </div>
                        {!s.isCurrent && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/auth/sessions/${s.id}`, { method: 'DELETE', token });
                              setSessions((prev) => prev.filter((x) => x.id !== s.id));
                            }}
                            className="text-red-500 hover:underline"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-zinc-200 dark:border-[#292929] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/auth/account', { method: 'DELETE', token });
                        await logout();
                        onNavigate('welcome');
                      }}
                      className="px-4 py-2 rounded-xl border border-red-500/40 text-xs font-semibold text-red-500 inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Account Permanently
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {section === 'data' && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Data & Storage</h2>
              {storageInfo && (
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] text-xs">
                  Browser Origin Storage Used: <strong className="font-mono-nums">{storageInfo.usageMb} MB</strong> of{' '}
                  <span className="font-mono-nums">{storageInfo.quotaMb} MB</span> available
                </div>
              )}
              <Toggle
                label="Data Saver Mode"
                desc="Prefer lighter audio buffers on metered mobile connections."
                checked={settings.data.dataSaver}
                onChange={(v) => updateSettings({ data: { ...settings.data, dataSaver: v } })}
              />
              <button
                type="button"
                onClick={async () => {
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                  showToast('Temporary browser cache cleared');
                }}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#292929] text-xs font-semibold text-zinc-900 dark:text-white hover:border-[var(--musiq-accent)]"
              >
                Clear Temporary Cache
              </button>
            </div>
          )}

          {section === 'about' && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png"
                  alt="MUSIQ"
                  className="w-12 h-12 rounded-xl"
                />
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">MUSIQ Web Platform</h2>
                  <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">Your World. Your Music. · Edition 2026.1</p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Native Android (React Native / Expo) Readiness Matrix</h3>
                <div className="space-y-2.5">
                  {ANDROID_NATIVE_ROADMAP.map((item) => (
                    <div key={item.feature} className="p-3.5 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] text-xs space-y-1">
                      <div className="font-semibold text-zinc-900 dark:text-white">{item.feature}</div>
                      <div className="text-zinc-500 dark:text-[#A1A1AA]">Web: {item.webBehavior}</div>
                      <div className="text-zinc-700 dark:text-[var(--musiq-accent)]">Android Target: {item.androidTarget}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
