import { useCallback, useEffect, useState } from 'react';
import { Check, Megaphone, ShieldCheck, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';

interface AdminOverviewData {
  stats: {
    users: number;
    artists: number;
    songs: number;
    pendingApplications: number;
    pendingSubmissions: number;
    openReports: number;
    totalStreams: number;
  };
  users: Array<{
    id: number;
    fullName: string;
    username: string;
    email: string;
    role: string;
    subscriptionTier: string;
    emailVerified: boolean;
  }>;
  applications: Array<{
    id: number;
    artistName: string;
    country: string;
    genres: string[];
    bio: string;
    status: string;
    applicantEmail: string;
  }>;
  submissions: Array<{
    id: number;
    title: string;
    genre: string;
    artistName: string;
    playCount: number;
    approvalStatus: string;
    licenseType: string;
  }>;
  reports: Array<{
    id: number;
    targetType: string;
    targetId: number;
    reason: string;
    status: string;
  }>;
  announcements: Array<{
    id: number;
    title: string;
    body: string;
    active: boolean;
  }>;
  subscriptions: Array<{
    id: number;
    email: string;
    username: string;
    tier: string;
    status: string;
    provider: string;
  }>;
}

export function AdminDashboardPage() {
  const { user, token } = useAuth();
  const { refreshCatalog, showToast } = useLibrary();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'applications' | 'submissions' | 'reports' | 'announcements'>('overview');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [newGenreName, setNewGenreName] = useState('');

  const loadAdmin = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    const res = await apiFetch<AdminOverviewData>('/api/admin/overview', { token });
    setData(res);
  }, [token, user?.role]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto my-12 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center space-y-2">
        <h1 className="text-xl font-bold text-red-500">Access Restricted</h1>
        <p className="text-xs text-zinc-600 dark:text-[#A1A1AA]">
          Administrator privileges are required to view or manage platform controls.
        </p>
      </div>
    );
  }

  if (!data) return <div className="py-12 text-sm text-zinc-500">Loading Administration Console...</div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-7 h-7 text-[var(--musiq-accent)]" />
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Administration Console</h1>
          <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
            Platform moderation, artist verification, music compliance, and user management.
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          ['Users', data.stats.users],
          ['Artists', data.stats.artists],
          ['Songs', data.stats.songs],
          ['Pending Apps', data.stats.pendingApplications],
          ['Pending Tracks', data.stats.pendingSubmissions],
          ['Open Reports', data.stats.openReports],
          ['Total Streams', data.stats.totalStreams.toLocaleString()],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-3.5">
            <div className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">{label}</div>
            <div className="text-xl font-mono-nums font-bold text-zinc-900 dark:text-white mt-1">{val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['overview', 'Subscriptions & Genres'],
            ['applications', `Artist Apps (${data.stats.pendingApplications})`],
            ['submissions', `Submissions (${data.stats.pendingSubmissions})`],
            ['users', 'Users & Roles'],
            ['reports', `Reports (${data.stats.openReports})`],
            ['announcements', 'Announcements'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border ${
              tab === id
                ? 'bg-[var(--musiq-accent)] text-[#090909] border-[var(--musiq-accent)]'
                : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-600 dark:text-[#A1A1AA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'applications' && (
        <div className="space-y-3">
          {data.applications.map((app) => (
            <div key={app.id} className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-zinc-900 dark:text-white">
                  {app.artistName} · <span className="text-xs font-normal text-zinc-500">{app.country}</span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">{app.bio}</p>
                <div className="text-[11px] text-zinc-400">
                  Applicant: {app.applicantEmail} · Status: <span className="capitalize font-semibold">{app.status}</span>
                </div>
              </div>
              {app.status === 'pending' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/applications/${app.id}/review`, {
                        method: 'POST',
                        token,
                        body: JSON.stringify({ decision: 'approved' }),
                      });
                      showToast(`Approved ${app.artistName}`);
                      await loadAdmin();
                      await refreshCatalog();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/applications/${app.id}/review`, {
                        method: 'POST',
                        token,
                        body: JSON.stringify({ decision: 'rejected' }),
                      });
                      showToast('Application rejected');
                      await loadAdmin();
                    }}
                    className="px-3.5 py-2 rounded-lg border border-red-500/40 text-red-500 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'submissions' && (
        <div className="space-y-2">
          {data.submissions.map((s) => (
            <div key={s.id} className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-zinc-900 dark:text-white">
                  {s.title} <span className="text-xs font-normal text-zinc-500">by {s.artistName}</span>
                </div>
                <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                  {s.genre} · {s.licenseType} · <span className="font-mono-nums">{s.playCount.toLocaleString()}</span> streams ·{' '}
                  <span className="capitalize font-semibold">{s.approvalStatus}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {s.approvalStatus !== 'approved' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/submissions/${s.id}/review`, {
                        method: 'POST',
                        token,
                        body: JSON.stringify({ decision: 'approved' }),
                      });
                      await loadAdmin();
                      await refreshCatalog();
                      showToast('Track published');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold"
                  >
                    Approve
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/songs/${s.id}`, { method: 'DELETE', token });
                    await loadAdmin();
                    await refreshCatalog();
                    showToast('Song removed');
                  }}
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-[#292929] text-zinc-500 dark:text-[#A1A1AA]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-[#292929]">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">
                    {u.fullName} <span className="text-zinc-500">@{u.username}</span>
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-[#A1A1AA]">{u.email}</td>
                  <td className="px-4 py-3">{u.emailVerified ? 'Yes' : 'Pending'}</td>
                  <td className="px-4 py-3 capitalize">{u.subscriptionTier}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        await apiFetch(`/api/admin/users/${u.id}/role`, {
                          method: 'PATCH',
                          token,
                          body: JSON.stringify({ role: e.target.value }),
                        });
                        await loadAdmin();
                        showToast('Role updated');
                      }}
                      className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs"
                    >
                      <option value="listener">listener</option>
                      <option value="artist">artist</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-2">
          {data.reports.length === 0 ? (
            <p className="text-sm text-zinc-500">No moderation reports submitted.</p>
          ) : (
            data.reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-4 flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-bold text-zinc-900 dark:text-white capitalize">{r.targetType} #{r.targetId}</span> — {r.reason} ({r.status})
                </div>
                {r.status === 'open' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/reports/${r.id}`, {
                        method: 'PATCH',
                        token,
                        body: JSON.stringify({ status: 'resolved' }),
                      });
                      await loadAdmin();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/announcements', {
                method: 'POST',
                token,
                body: JSON.stringify({ title: annTitle, body: annBody }),
              });
              setAnnTitle('');
              setAnnBody('');
              await loadAdmin();
              await refreshCatalog();
              showToast('Announcement published');
            }}
            className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <Megaphone className="w-4 h-4 text-[var(--musiq-accent)]" />
              Publish Platform Announcement
            </div>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
            />
            <textarea
              rows={2}
              required
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Message..."
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold">
              Publish
            </button>
          </form>

          <div className="space-y-2">
            {data.announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-4 flex items-center justify-between gap-4">
                <div className="text-xs">
                  <div className="font-bold text-zinc-900 dark:text-white">{a.title}</div>
                  <div className="text-zinc-500 dark:text-[#A1A1AA]">{a.body}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/announcements/${a.id}`, {
                      method: 'PATCH',
                      token,
                      body: JSON.stringify({ active: !a.active }),
                    });
                    await loadAdmin();
                    await refreshCatalog();
                  }}
                  className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#292929] text-xs"
                >
                  {a.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newGenreName.trim()) return;
              await apiFetch('/api/admin/genres', {
                method: 'POST',
                token,
                body: JSON.stringify({ name: newGenreName.trim() }),
              });
              setNewGenreName('');
              await refreshCatalog();
              showToast('Genre added');
            }}
            className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Manage Genres</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newGenreName}
                onChange={(e) => setNewGenreName(e.target.value)}
                placeholder="Add new genre..."
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[#191919] border border-zinc-200 dark:border-[#292929] text-xs text-zinc-900 dark:text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--musiq-accent)] text-[#090909] text-xs font-semibold">
                Add
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-5 space-y-3">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Subscriptions ({data.subscriptions.length})</h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {data.subscriptions.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between py-1.5 border-b border-zinc-200 dark:border-[#292929]">
                  <span>@{sub.username} ({sub.email})</span>
                  <span className="capitalize font-semibold text-[var(--musiq-accent)]">{sub.tier}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
