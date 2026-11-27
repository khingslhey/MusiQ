import { useState } from 'react';
import { ArrowRight, Compass, Disc3, ShieldCheck, Sliders, X } from 'lucide-react';
import type { AppRoute } from '../types';

interface WelcomePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function WelcomePage({ onNavigate }: WelcomePageProps) {
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);

  return (
    <div className="min-h-screen bg-[#090909] text-white flex flex-col">
      {/* Top Bar (3-zone contract) */}
      <header className="flex items-center justify-between gap-8 px-6 sm:px-10 py-5 border-b border-[#292929]/70">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="flex items-center gap-3 whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png"
            alt="MUSIQ logo"
            className="w-9 h-9 rounded-xl object-cover"
          />
          <span className="font-display text-xl font-extrabold tracking-tight text-white">MUSIQ</span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => onNavigate('trending')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Trending
          </button>
          <button
            type="button"
            onClick={() => onNavigate('genres')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Genres
          </button>
          <button
            type="button"
            onClick={() => onNavigate('local-music')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Local Player
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-4 py-2 text-sm font-semibold text-white hover:text-[#B7FF45] transition-colors whitespace-nowrap shrink-0"
          >
            Log in
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col justify-center relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_musiq_banner_1795789383303.jpg"
            alt="MUSIQ mastering studio"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/80 to-[#090909]/70" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto w-full px-6 sm:px-10 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-semibold tracking-wide text-[#B7FF45]">
              Your World. Your Music.
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
              Music brings us together.
            </h1>
            <p className="text-base sm:text-lg text-[#A1A1AA] max-w-xl leading-relaxed">
              Stream global original releases across 15 genres, shape your sound with a live 5-band Web Audio equalizer, and play your own device audio library without uploading a single file.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('signup')}
                className="px-6 py-3.5 rounded-xl bg-[#B7FF45] text-[#090909] font-semibold text-sm inline-flex items-center gap-2 hover:brightness-105 transition-all whitespace-nowrap"
              >
                Create Account
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-6 py-3.5 rounded-xl bg-[#191919] border border-[#292929] text-white font-semibold text-sm hover:border-[#B7FF45] transition-colors whitespace-nowrap"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-5 py-3.5 rounded-xl text-sm font-medium text-[#A1A1AA] hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Compass className="w-4 h-4 text-[#B7FF45]" />
                Explore Public Music
              </button>
            </div>
          </div>

          {/* Right Highlight Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-[#292929] bg-[#121212]/90 backdrop-blur-md p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-4">
              <img
                src="/assets/aistudio/file_0000000053608210999ce5b1bd297642_d0dfbea1.png"
                alt="MUSIQ Emblem"
                className="w-14 h-14 rounded-2xl object-cover shrink-0"
              />
              <div>
                <h2 className="text-lg font-bold text-white">Built for Listeners & Independent Artists</h2>
                <p className="text-xs text-[#A1A1AA]">Global streaming · On-device playback · Studio DSP</p>
              </div>
            </div>

            <div className="space-y-4 pt-2 border-t border-[#292929]">
              <div className="flex items-start gap-3">
                <Disc3 className="w-5 h-5 text-[#B7FF45] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Worldwide Discovery</h3>
                  <p className="text-xs text-[#A1A1AA]">
                    Afrobeats, Amapiano, Hip-Hop, R&B, Electronic, Jazz, K-Pop, and licensed originals.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Sliders className="w-5 h-5 text-[#B7FF45] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Real-Time Equalizer & Local Player</h3>
                  <p className="text-xs text-[#A1A1AA]">
                    Play local MP3, WAV, M4A, and FLAC files directly on your device with ID3 artwork extraction.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#B7FF45] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Synced Cross-Device Library</h3>
                  <p className="text-xs text-[#A1A1AA]">
                    Authenticate to sync playlists, liked tracks, followed artists, and listening history.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#292929] px-6 sm:px-10 py-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A1A1AA]">
          <span>© 2026 MUSIQ · Your World. Your Music.</span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-white underline-offset-4 hover:underline">
              Terms and Conditions
            </button>
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-white underline-offset-4 hover:underline">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      {/* Terms / Privacy Modal */}
      {legalDoc && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {legalDoc === 'terms' ? 'MUSIQ Terms and Conditions' : 'MUSIQ Privacy Policy'}
              </h3>
              <button type="button" onClick={() => setLegalDoc(null)} className="p-1 text-[#A1A1AA] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-[#A1A1AA] space-y-3 max-h-80 overflow-y-auto leading-relaxed">
              {legalDoc === 'terms' ? (
                <>
                  <p>
                    Welcome to MUSIQ. By creating an account or streaming audio on MUSIQ, you agree to respect artist rights and only upload music for which you hold full distribution and licensing permissions.
                  </p>
                  <p>
                    Unauthorized commercial recordings are strictly prohibited. All artist submissions undergo platform compliance review before appearing in public discovery feeds.
                  </p>
                  <p>
                    Local audio files selected in the Local Music player remain strictly on your device and are never uploaded to MUSIQ servers.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    MUSIQ collects only the account information you provide (name, username, email, and chosen music preferences) to synchronize your playlists, favourites, and playback settings.
                  </p>
                  <p>
                    Passwords are hashed using salted scrypt cryptography. Authentication tokens are verified securely on the server, and you can revoke active sessions or delete your account at any time in Settings.
                  </p>
                  <p>
                    Local device audio files are processed locally inside your browser using the Web File API and never leave your device.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
