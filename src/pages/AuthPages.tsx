import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, MailCheck, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import type { AppRoute } from '../types';

interface AuthPagesProps {
  route: 'signup' | 'login' | 'verify-email' | 'forgot-password' | 'reset-password' | 'onboarding';
  onNavigate: (route: AppRoute) => void;
  pendingEmail: string;
  setPendingEmail: (email: string) => void;
  previewVerificationCode: string | null;
  setPreviewVerificationCode: (code: string | null) => void;
}

function getPasswordStrength(pw: string): { label: string; score: number } {
  if (!pw) return { label: 'Enter password', score: 0 };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['Too weak', 'Fair', 'Good', 'Strong', 'Very strong'];
  return { label: labels[score], score };
}

export function AuthPages({
  route,
  onNavigate,
  pendingEmail,
  setPendingEmail,
  previewVerificationCode,
  setPreviewVerificationCode,
}: AuthPagesProps) {
  const { registerWithPassword, verifyEmail, loginWithPassword, loginWithGoogle, token, refreshUser } = useAuth();
  const { catalog } = useLibrary();

  // Sign up state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Verify / Reset state
  const [verifyCode, setVerifyCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetTokenPreview, setResetTokenPreview] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  // Onboarding state
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedArtists, setSelectedArtists] = useState<number[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Trending Worldwide']);
  const [selectedRegions, setSelectedRegions] = useState<string[]>(['Global']);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setSuccessMsg(null);
  }, [route]);

  // Debounced username availability check
  useEffect(() => {
    if (route !== 'signup') return;
    const clean = username.trim().toLowerCase();
    if (clean.length < 3) {
      setUsernameStatus('idle');
      return;
    }
    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiFetch<{ available: boolean }>(`/api/auth/check-username?username=${encodeURIComponent(clean)}`);
        setUsernameStatus(res.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username, route]);

  const handleAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.8 * 1024 * 1024) {
      setError('Profile picture must be smaller than 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const profile = await loginWithGoogle();
      onNavigate(profile.onboardingCompleted ? 'home' : 'onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreedToTerms) {
      setError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }
    setBusy(true);
    try {
      const res = await registerWithPassword({
        fullName,
        username,
        email,
        password,
        confirmPassword,
        agreedToTerms,
        avatarUrl,
      });
      setPendingEmail(res.email);
      setPreviewVerificationCode(res.verificationPreviewCode || null);
      if (res.verificationPreviewCode) setVerifyCode(res.verificationPreviewCode);
      setSuccessMsg('Account created! Please verify your email address.');
      onNavigate('verify-email');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(pendingEmail || email, verifyCode);
      onNavigate('onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const profile = await loginWithPassword(identifier, password, rememberMe);
      onNavigate(profile.onboardingCompleted ? 'home' : 'onboarding');
    } catch (err) {
      const typed = err as Error & { code?: string; email?: string };
      if (typed.code === 'EMAIL_UNVERIFIED' && typed.email) {
        setPendingEmail(typed.email);
      }
      setError(typed.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; resetTokenPreview?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setPendingEmail(email);
      if (res.resetTokenPreview) {
        setResetTokenPreview(res.resetTokenPreview);
        setResetToken(res.resetTokenPreview);
      }
      setSuccessMsg(res.message);
      onNavigate('reset-password');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request password reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: pendingEmail || email,
          token: resetToken,
          newPassword: password,
          confirmPassword,
        }),
      });
      setResetSuccess(true);
      setSuccessMsg('Your password has been reset successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOnboardingSubmit = async (skip = false) => {
    setBusy(true);
    try {
      if (token) {
        await apiFetch('/api/auth/onboarding', {
          method: 'POST',
          token,
          body: JSON.stringify(
            skip
              ? { genres: [], artists: [], categories: [], regions: [] }
              : {
                  genres: selectedGenres,
                  artists: selectedArtists,
                  categories: selectedCategories,
                  regions: selectedRegions,
                }
          ),
        });
        await refreshUser();
      }
      onNavigate('home');
    } finally {
      setBusy(false);
    }
  };

  const strength = getPasswordStrength(password);

  if (route === 'onboarding') {
    const categories = ['Trending Worldwide', 'New Releases', 'Live Studio Sessions', 'Chill & Focus', 'Workout & Energy'];
    const regions = ['Global', 'West Africa', 'Southern Africa', 'North America', 'Europe', 'East Asia', 'Latin America', 'Caribbean'];

    return (
      <div className="min-h-screen bg-[#090909] text-white px-4 py-10">
        <div className="max-w-3xl mx-auto rounded-2xl border border-[#292929] bg-[#121212] p-6 sm:p-10 space-y-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#B7FF45]">Personalize MUSIQ</p>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">Tune your listening feed</h1>
              <p className="text-sm text-[#A1A1AA] mt-1">
                Pick the genres, artists, and regions you love so MUSIQ prepares tailored recommendations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOnboardingSubmit(true)}
              className="text-xs font-medium text-[#A1A1AA] hover:text-white whitespace-nowrap shrink-0"
            >
              Skip for now
            </button>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">Favourite Genres</h2>
            <div className="flex flex-wrap gap-2">
              {catalog.genres.map((g) => {
                const active = selectedGenres.includes(g.name);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setSelectedGenres((prev) =>
                        prev.includes(g.name) ? prev.filter((x) => x !== g.name) : [...prev, g.name]
                      )
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#B7FF45] text-[#090909] border-[#B7FF45]'
                        : 'bg-[#191919] text-white border-[#292929] hover:border-zinc-500'
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">Favourite Artists</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {catalog.artists.map((a) => {
                const active = selectedArtists.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() =>
                      setSelectedArtists((prev) =>
                        prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                      )
                    }
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[#B7FF45] bg-[#B7FF45]/10'
                        : 'border-[#292929] bg-[#191919] hover:border-zinc-500'
                    }`}
                  >
                    <img src={a.avatarUrl} alt={a.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{a.name}</div>
                      <div className="text-[11px] text-[#A1A1AA] truncate">{a.country}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-white">Preferred Categories</h2>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setSelectedCategories((prev) =>
                          prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        active ? 'border-[#B7FF45] text-[#B7FF45] bg-[#B7FF45]/10' : 'border-[#292929] text-[#A1A1AA]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-white">Music Regions</h2>
              <div className="flex flex-wrap gap-2">
                {regions.map((reg) => {
                  const active = selectedRegions.includes(reg);
                  return (
                    <button
                      key={reg}
                      type="button"
                      onClick={() =>
                        setSelectedRegions((prev) =>
                          prev.includes(reg) ? prev.filter((x) => x !== reg) : [...prev, reg]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        active ? 'border-[#B7FF45] text-[#B7FF45] bg-[#B7FF45]/10' : 'border-[#292929] text-[#A1A1AA]'
                      }`}
                    >
                      {reg}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#292929]">
            <button
              type="button"
              onClick={() => handleOnboardingSubmit(false)}
              disabled={busy}
              className="px-6 py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Finish & Enter MUSIQ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090909] text-white flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('welcome')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A1AA] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Welcome
          </button>
          <div className="flex items-center gap-2">
            <img
              src="/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png"
              alt="MUSIQ"
              className="w-7 h-7 rounded-lg"
            />
            <span className="font-display font-bold text-base">MUSIQ</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#292929] bg-[#121212] p-6 sm:p-8 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-200 space-y-2">
              <p>{error}</p>
              {error.toLowerCase().includes('not been verified') && pendingEmail && (
                <button
                  type="button"
                  onClick={() => onNavigate('verify-email')}
                  className="underline font-semibold text-[#B7FF45]"
                >
                  Go to email verification
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl border border-[#B7FF45]/40 bg-[#B7FF45]/10 text-xs text-[#B7FF45]">
              {successMsg}
            </div>
          )}

          {route === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold">Create your MUSIQ account</h1>
                <p className="text-xs text-[#A1A1AA] mt-1">Join the global music community.</p>
              </div>

              <div className="flex items-center gap-4">
                <label className="cursor-pointer flex items-center gap-3 px-3.5 py-2 rounded-xl border border-[#292929] bg-[#191919] hover:border-[#B7FF45] text-xs font-medium">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar preview" className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <Upload className="w-4 h-4 text-[#B7FF45]" />
                  )}
                  <span>{avatarUrl ? 'Change Profile Picture' : 'Optional Profile Picture'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarPick} className="hidden" />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Amara Mensah"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#A1A1AA]">Unique Username</label>
                  {usernameStatus === 'checking' && <span className="text-[11px] text-[#A1A1AA]">Checking...</span>}
                  {usernameStatus === 'available' && <span className="text-[11px] text-[#B7FF45]">Available</span>}
                  {usernameStatus === 'taken' && <span className="text-[11px] text-red-400">Already taken</span>}
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="amara_sound"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#A1A1AA]">Password</label>
                  <span className="text-[11px] text-[#A1A1AA]">{strength.label}</span>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, letters & numbers"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#A1A1AA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 accent-[#B7FF45]"
                />
                <span>I agree to the MUSIQ Terms and Conditions and Privacy Policy.</span>
              </label>

              <button
                type="submit"
                disabled={busy || usernameStatus === 'taken'}
                className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Account
              </button>

              <div className="relative py-2 flex items-center justify-center">
                <div className="border-t border-[#292929] w-full" />
                <span className="px-3 bg-[#121212] text-[11px] text-[#A1A1AA] shrink-0">or</span>
                <div className="border-t border-[#292929] w-full" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full py-2.5 rounded-xl border border-[#292929] bg-[#191919] text-sm font-medium text-white hover:border-zinc-500 transition-colors"
              >
                Continue with Google
              </button>

              <p className="text-center text-xs text-[#A1A1AA] pt-2">
                Already have an account?{' '}
                <button type="button" onClick={() => onNavigate('login')} className="text-[#B7FF45] font-semibold hover:underline">
                  Log in
                </button>
              </p>
            </form>
          )}

          {route === 'verify-email' && (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div className="flex items-center gap-3">
                <MailCheck className="w-6 h-6 text-[#B7FF45]" />
                <div>
                  <h1 className="text-xl font-bold">Verify your email</h1>
                  <p className="text-xs text-[#A1A1AA]">Enter the 6-digit verification code for {pendingEmail || email}.</p>
                </div>
              </div>

              {previewVerificationCode && (
                <div className="p-3 rounded-xl border border-[#B7FF45]/40 bg-[#B7FF45]/10 text-xs text-white">
                  Verification code (preview mode without SMTP):{' '}
                  <span className="font-mono-nums font-bold text-[#B7FF45]">{previewVerificationCode}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Verification Code</label>
                <input
                  type="text"
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="6-digit code"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm font-mono-nums text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Verify & Continue
              </button>

              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch<{ verificationPreviewCode?: string }>('/api/auth/resend-verification', {
                    method: 'POST',
                    body: JSON.stringify({ email: pendingEmail || email }),
                  });
                  if (res.verificationPreviewCode) setPreviewVerificationCode(res.verificationPreviewCode);
                  setSuccessMsg('A fresh verification code has been issued.');
                }}
                className="w-full text-xs text-[#A1A1AA] hover:text-white"
              >
                Resend verification code
              </button>
            </form>
          )}

          {route === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold">Sign in to MUSIQ</h1>
                <p className="text-xs text-[#A1A1AA] mt-1">Welcome back to your world of sound.</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Email or Username</label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or username"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#A1A1AA]">Password</label>
                  <button
                    type="button"
                    onClick={() => onNavigate('forgot-password')}
                    className="text-xs text-[#B7FF45] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-[#B7FF45]"
                />
                <span>Remember me on this device</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Login
              </button>

              <div className="relative py-2 flex items-center justify-center">
                <div className="border-t border-[#292929] w-full" />
                <span className="px-3 bg-[#121212] text-[11px] text-[#A1A1AA] shrink-0">or</span>
                <div className="border-t border-[#292929] w-full" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full py-2.5 rounded-xl border border-[#292929] bg-[#191919] text-sm font-medium text-white hover:border-zinc-500 transition-colors"
              >
                Continue with Google
              </button>

              <p className="text-center text-xs text-[#A1A1AA] pt-2">
                New to MUSIQ?{' '}
                <button type="button" onClick={() => onNavigate('signup')} className="text-[#B7FF45] font-semibold hover:underline">
                  Create a new account
                </button>
              </p>
            </form>
          )}

          {route === 'forgot-password' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold">Recover password</h1>
                <p className="text-xs text-[#A1A1AA] mt-1">Enter your registered email address to receive a recovery token.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white focus:outline-none focus:border-[#B7FF45]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Send Reset Instructions
              </button>
              <button type="button" onClick={() => onNavigate('login')} className="w-full text-xs text-[#A1A1AA] hover:text-white">
                Back to Login
              </button>
            </form>
          )}

          {route === 'reset-password' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              {resetSuccess ? (
                <div className="space-y-4 text-center py-4">
                  <CheckCircle2 className="w-10 h-10 text-[#B7FF45] mx-auto" />
                  <h2 className="text-xl font-bold">Password Updated</h2>
                  <p className="text-xs text-[#A1A1AA]">You can now sign in with your new password.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setResetSuccess(false);
                      onNavigate('login');
                    }}
                    className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm"
                  >
                    Continue to Login
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h1 className="text-2xl font-bold">Set new password</h1>
                    <p className="text-xs text-[#A1A1AA] mt-1">Account: {pendingEmail || email}</p>
                  </div>
                  {resetTokenPreview && (
                    <div className="p-3 rounded-xl border border-[#B7FF45]/40 bg-[#B7FF45]/10 text-xs">
                      Reset Token (preview): <span className="font-mono-nums text-[#B7FF45]">{resetTokenPreview}</span>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Reset Token</label>
                    <input
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm font-mono-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">New Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-[#292929] text-sm text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm"
                  >
                    Update Password
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
