import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Router } from 'express';
import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  albums,
  announcements,
  artistApplications,
  artists,
  favourites,
  follows,
  genres,
  listeningHistory,
  notifications,
  playlists,
  playlistSongs,
  profiles,
  reports,
  sessions,
  songs,
  subscriptions,
} from '../db/schema.ts';
import { synthesizeTrackWav } from './audioSynth.ts';
import {
  generateOpaqueToken,
  hashPassword,
  hashSessionToken,
  INITIAL_ADMIN_EMAIL,
  optionalAuth,
  requireAdmin,
  requireAuth,
  sanitizeProfile,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { ensureSeeded } from './seed.ts';

const UPLOAD_DIR = path.resolve('/tmp', 'musiq-uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,24}$/.test(username);
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
}

function sanitizeImageDataUrl(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(trimmed);
  if (!match) return null;
  if (match[2].length > 2_800_000) return null; // ~2MB limit
  return trimmed;
}

function saveAudioUpload(base64DataUrl: string, slug: string): { fileName: string; mimeType: string } | null {
  const match = /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|x-m4a|aac|flac);base64,([A-Za-z0-9+/=]+)$/.exec(
    base64DataUrl.trim()
  );
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 15 * 1024 * 1024) return null;
  const extMap: Record<string, string> = {
    mpeg: 'mp3',
    mp3: 'mp3',
    wav: 'wav',
    'x-wav': 'wav',
    ogg: 'ogg',
    mp4: 'm4a',
    'x-m4a': 'm4a',
    aac: 'aac',
    flac: 'flac',
  };
  const ext = extMap[match[1]] || 'mp3';
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, '');
  const fileName = `${safeSlug}-${Date.now()}.${ext}`;
  const targetPath = path.resolve(UPLOAD_DIR, fileName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) return null;
  fs.writeFileSync(targetPath, buffer);
  return { fileName, mimeType: `audio/${match[1]}` };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

async function createSessionForUser(userId: number, rememberMe: boolean, deviceLabel: string) {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashSessionToken(rawToken);
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);
  await db.insert(sessions).values({
    userId,
    tokenHash,
    deviceLabel: deviceLabel.slice(0, 80),
    rememberMe,
    expiresAt,
  });
  return { token: rawToken, expiresAt };
}

export function createApiRouter(): Router {
  const router = express.Router();

  // =========================================================================
  // 1. AUTHENTICATION, REGISTRATION & ACCOUNT RECOVERY
  // =========================================================================

  router.get('/auth/check-username', async (req, res) => {
    try {
      const username = String(req.query.username || '').trim().toLowerCase();
      if (!isValidUsername(username)) {
        return res.json({ available: false, reason: 'Use 3–24 letters, numbers, or underscores.' });
      }
      const existing = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.username, username))
        .limit(1);
      res.json({ available: existing.length === 0 });
    } catch {
      res.status(500).json({ error: 'Unable to check username availability.' });
    }
  });

  router.post('/auth/register', async (req, res) => {
    try {
      await ensureSeeded();
      const fullName = String(req.body.fullName || '').trim();
      const username = String(req.body.username || '').trim().toLowerCase();
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');
      const agreedToTerms = Boolean(req.body.agreedToTerms);
      const avatarUrl = sanitizeImageDataUrl(req.body.avatarUrl);

      if (fullName.length < 2) {
        return res.status(400).json({ error: 'Please enter your full name.' });
      }
      if (!isValidUsername(username)) {
        return res.status(400).json({ error: 'Username must be 3–24 characters using letters, numbers, or underscores.' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (!isStrongPassword(password)) {
        return res.status(400).json({ error: 'Password must be at least 8 characters and include letters and numbers.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }
      if (!agreedToTerms) {
        return res.status(400).json({ error: 'You must accept the Terms and Privacy Policy.' });
      }

      const [existingEmail, existingUsername] = await Promise.all([
        db.select({ id: profiles.id }).from(profiles).where(eq(profiles.email, email)).limit(1),
        db.select({ id: profiles.id }).from(profiles).where(eq(profiles.username, username)).limit(1),
      ]);

      if (existingEmail.length > 0) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }
      if (existingUsername.length > 0) {
        return res.status(409).json({ error: 'That username is already taken.' });
      }

      const verificationCode = String(crypto.randomInt(100000, 999999));
      const role = email === INITIAL_ADMIN_EMAIL.toLowerCase() ? 'admin' : 'listener';

      const [created] = await db
        .insert(profiles)
        .values({
          fullName,
          username,
          email,
          passwordHash: hashPassword(password),
          authProvider: 'password',
          avatarUrl,
          role,
          emailVerified: false,
          verificationCode,
          onboardingCompleted: false,
          subscriptionTier: 'free',
          settings: {},
        })
        .returning();

      await db.insert(subscriptions).values({
        userId: created.id,
        tier: 'free',
        status: 'active',
        provider: 'musiq_free',
      });

      await db.insert(notifications).values({
        userId: created.id,
        title: 'Welcome to MUSIQ',
        message: 'Verify your email and customize your music tastes to personalize your discovery feed.',
        category: 'system',
      });

      res.status(201).json({
        message: 'Account created. Please verify your email address to activate your account.',
        email: created.email,
        requiresVerification: true,
        // Returned so verification can be completed immediately when external SMTP is not connected
        verificationPreviewCode: process.env.SMTP_HOST ? undefined : verificationCode,
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  router.post('/auth/verify-email', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const code = String(req.body.code || '').trim();
      if (!email || !code) {
        return res.status(400).json({ error: 'Email and verification code are required.' });
      }
      const found = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'Account not found.' });
      }
      const user = found[0];
      if (user.emailVerified) {
        const session = await createSessionForUser(user.id, true, String(req.headers['user-agent'] || 'Web Browser'));
        return res.json({ token: session.token, user: sanitizeProfile(user) });
      }
      if (user.verificationCode !== code) {
        return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
      }

      const [updated] = await db
        .update(profiles)
        .set({ emailVerified: true, verificationCode: null, updatedAt: new Date() })
        .where(eq(profiles.id, user.id))
        .returning();

      const session = await createSessionForUser(updated.id, true, String(req.headers['user-agent'] || 'Web Browser'));
      res.json({ token: session.token, user: sanitizeProfile(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to verify email.' });
    }
  });

  router.post('/auth/resend-verification', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const found = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'No account found with that email.' });
      }
      const code = String(crypto.randomInt(100000, 999999));
      await db.update(profiles).set({ verificationCode: code }).where(eq(profiles.id, found[0].id));
      res.json({
        message: 'A new verification code has been issued.',
        verificationPreviewCode: process.env.SMTP_HOST ? undefined : code,
      });
    } catch {
      res.status(500).json({ error: 'Could not resend verification code.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      await ensureSeeded();
      const identifier = String(req.body.identifier || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const rememberMe = Boolean(req.body.rememberMe);

      if (!identifier || !password) {
        return res.status(400).json({ error: 'Enter your email or username and password.' });
      }

      const found = await db
        .select()
        .from(profiles)
        .where(or(eq(profiles.email, identifier), eq(profiles.username, identifier)))
        .limit(1);

      if (found.length === 0) {
        return res.status(401).json({ code: 'UNKNOWN_ACCOUNT', error: 'No MUSIQ account matches that email or username.' });
      }

      const user = found[0];
      if (!user.passwordHash) {
        return res.status(400).json({
          code: 'GOOGLE_ACCOUNT',
          error: 'This account uses Google Sign-In. Please continue with Google.',
        });
      }

      if (!verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ code: 'INVALID_PASSWORD', error: 'Incorrect password. Please try again.' });
      }

      if (!user.emailVerified) {
        return res.status(403).json({
          code: 'EMAIL_UNVERIFIED',
          email: user.email,
          error: 'Your email address has not been verified yet.',
        });
      }

      const session = await createSessionForUser(user.id, rememberMe, String(req.headers['user-agent'] || 'Web Browser'));
      res.json({ token: session.token, user: sanitizeProfile(user) });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  router.post('/auth/google', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await ensureSeeded();
      res.json({ user: sanitizeProfile(req.profile!) });
    } catch {
      res.status(500).json({ error: 'Google sign-in sync failed.' });
    }
  });

  router.post('/auth/forgot-password', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const found = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'No account found with that email address.' });
      }
      const resetToken = crypto.randomBytes(16).toString('hex');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await db
        .update(profiles)
        .set({ resetToken, resetTokenExpiresAt: expiresAt })
        .where(eq(profiles.id, found[0].id));

      res.json({
        message: 'Password recovery initiated. Use the reset code to choose a new password.',
        resetTokenPreview: process.env.SMTP_HOST ? undefined : resetToken,
      });
    } catch {
      res.status(500).json({ error: 'Could not start password recovery.' });
    }
  });

  router.post('/auth/reset-password', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const token = String(req.body.token || '').trim();
      const newPassword = String(req.body.newPassword || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (!email || !token) {
        return res.status(400).json({ error: 'Email and reset token are required.' });
      }
      if (!isStrongPassword(newPassword)) {
        return res.status(400).json({ error: 'New password must be at least 8 characters with letters and numbers.' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const found = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      if (found.length === 0 || !found[0].resetToken || found[0].resetToken !== token) {
        return res.status(400).json({ error: 'Invalid or expired reset token.' });
      }
      if (found[0].resetTokenExpiresAt && new Date(found[0].resetTokenExpiresAt).getTime() < Date.now()) {
        return res.status(400).json({ error: 'Reset token has expired. Request a new one.' });
      }

      await db
        .update(profiles)
        .set({
          passwordHash: hashPassword(newPassword),
          resetToken: null,
          resetTokenExpiresAt: null,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, found[0].id));

      // Invalidate old sessions for security
      await db.delete(sessions).where(eq(sessions.userId, found[0].id));

      res.json({ message: 'Your password has been updated. You can now sign in.' });
    } catch {
      res.status(500).json({ error: 'Could not reset password.' });
    }
  });

  router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeProfile(req.profile!) });
  });

  router.patch('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.profile!;
      const updates: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() };

      if (typeof req.body.fullName === 'string' && req.body.fullName.trim().length >= 2) {
        updates.fullName = req.body.fullName.trim();
      }
      if (typeof req.body.bio === 'string') {
        updates.bio = req.body.bio.trim().slice(0, 500);
      }
      if (req.body.avatarUrl !== undefined) {
        const cleanAvatar = sanitizeImageDataUrl(req.body.avatarUrl);
        if (cleanAvatar) updates.avatarUrl = cleanAvatar;
      }
      if (req.body.settings && typeof req.body.settings === 'object') {
        updates.settings = { ...(user.settings || {}), ...req.body.settings };
      }

      const [updated] = await db
        .update(profiles)
        .set(updates)
        .where(eq(profiles.id, user.id))
        .returning();

      res.json({ user: sanitizeProfile(updated) });
    } catch {
      res.status(500).json({ error: 'Could not update profile.' });
    }
  });

  router.post('/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.profile!;
      const currentPassword = String(req.body.currentPassword || '');
      const newPassword = String(req.body.newPassword || '');
      if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (!isStrongPassword(newPassword)) {
        return res.status(400).json({ error: 'New password must be at least 8 characters with letters and numbers.' });
      }
      await db
        .update(profiles)
        .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
        .where(eq(profiles.id, user.id));
      res.json({ message: 'Password updated successfully.' });
    } catch {
      res.status(500).json({ error: 'Failed to change password.' });
    }
  });

  router.post('/auth/onboarding', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const prefs = {
        genres: Array.isArray(req.body.genres) ? req.body.genres.map(String) : [],
        artists: Array.isArray(req.body.artists) ? req.body.artists.map(Number) : [],
        categories: Array.isArray(req.body.categories) ? req.body.categories.map(String) : [],
        regions: Array.isArray(req.body.regions) ? req.body.regions.map(String) : [],
      };
      const [updated] = await db
        .update(profiles)
        .set({
          onboardingCompleted: true,
          onboardingPreferences: prefs,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, req.profile!.id))
        .returning();
      res.json({ user: sanitizeProfile(updated) });
    } catch {
      res.status(500).json({ error: 'Could not save onboarding preferences.' });
    }
  });

  router.get('/auth/sessions', requireAuth, async (req: AuthenticatedRequest, res) => {
    const rows = await db
      .select({
        id: sessions.id,
        deviceLabel: sessions.deviceLabel,
        rememberMe: sessions.rememberMe,
        expiresAt: sessions.expiresAt,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, req.profile!.id))
      .orderBy(desc(sessions.createdAt));

    res.json({
      sessions: rows.map((r) => ({ ...r, isCurrent: r.id === req.sessionId })),
    });
  });

  router.delete('/auth/sessions/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    await db.delete(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, req.profile!.id)));
    res.json({ ok: true });
  });

  router.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.sessionId) {
      await db.delete(sessions).where(eq(sessions.id, req.sessionId));
    }
    res.json({ ok: true });
  });

  router.delete('/auth/account', requireAuth, async (req: AuthenticatedRequest, res) => {
    await db.delete(profiles).where(eq(profiles.id, req.profile!.id));
    res.json({ ok: true });
  });

  // =========================================================================
  // 2. PUBLIC DISCOVERY, SEARCH & AUDIO STREAMING
  // =========================================================================

  router.get('/audio/:slug', async (req, res) => {
    try {
      await ensureSeeded();
      const slug = String(req.params.slug || '').trim();
      const found = await db.select().from(songs).where(eq(songs.slug, slug)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'Audio track not found.' });
      }
      const song = found[0];

      // Serve uploaded file safely if stored locally
      if (song.audioUrl.startsWith('upload:')) {
        const fileName = path.basename(song.audioUrl.slice('upload:'.length));
        const resolved = path.resolve(UPLOAD_DIR, fileName);
        if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
          const stat = fs.statSync(resolved);
          const ext = path.extname(fileName).toLowerCase();
          const mime =
            ext === '.mp3' ? 'audio/mpeg' : ext === '.m4a' ? 'audio/mp4' : ext === '.ogg' ? 'audio/ogg' : 'audio/wav';
          const range = req.headers.range;
          if (range) {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10) || 0;
            const end = parts[1] ? Math.min(parseInt(parts[1], 10), stat.size - 1) : stat.size - 1;
            res.writeHead(206, {
              'Content-Range': `bytes ${start}-${end}/${stat.size}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': end - start + 1,
              'Content-Type': mime,
            });
            fs.createReadStream(resolved, { start, end }).pipe(res);
            return;
          }
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Content-Type': mime,
            'Accept-Ranges': 'bytes',
          });
          fs.createReadStream(resolved).pipe(res);
          return;
        }
      }

      // Synthesize real stereo PCM WAV for catalog tracks
      const wavBuffer = synthesizeTrackWav(
        song.slug,
        song.audioProfile || {
          keyFreq: 220,
          tempoBpm: song.bpm || 112,
          style: 'afrobeats',
          chordDegrees: [0, 5, 7, 3],
        },
        song.durationSeconds || 30
      );

      const total = wavBuffer.length;
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10) || 0;
        const end = parts[1] ? Math.min(parseInt(parts[1], 10), total - 1) : total - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': 'audio/wav',
        });
        res.end(wavBuffer.subarray(start, end + 1));
        return;
      }

      res.writeHead(200, {
        'Content-Length': total,
        'Content-Type': 'audio/wav',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(wavBuffer);
    } catch (err) {
      console.error('Audio streaming error:', err);
      res.status(500).json({ error: 'Unable to stream audio.' });
    }
  });

  router.get('/catalog/home', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await ensureSeeded();

      const [allSongs, allArtists, allAlbums, allGenres, publicPlaylists, activeAnnouncements] = await Promise.all([
        db
          .select({
            id: songs.id,
            artistId: songs.artistId,
            albumId: songs.albumId,
            title: songs.title,
            slug: songs.slug,
            genre: songs.genre,
            region: songs.region,
            durationSeconds: songs.durationSeconds,
            coverUrl: songs.coverUrl,
            lyrics: songs.lyrics,
            bpm: songs.bpm,
            isTrending: songs.isTrending,
            isFeatured: songs.isFeatured,
            playCount: songs.playCount,
            licenseType: songs.licenseType,
            createdAt: songs.createdAt,
            artistName: artists.name,
            artistSlug: artists.slug,
            artistVerified: artists.verified,
            albumTitle: albums.title,
          })
          .from(songs)
          .innerJoin(artists, eq(songs.artistId, artists.id))
          .leftJoin(albums, eq(songs.albumId, albums.id))
          .where(eq(songs.approvalStatus, 'approved'))
          .orderBy(desc(songs.playCount)),
        db.select().from(artists).orderBy(desc(artists.monthlyListeners)),
        db
          .select({
            id: albums.id,
            artistId: albums.artistId,
            title: albums.title,
            slug: albums.slug,
            releaseType: albums.releaseType,
            genre: albums.genre,
            coverUrl: albums.coverUrl,
            releaseDate: albums.releaseDate,
            description: albums.description,
            artistName: artists.name,
            artistSlug: artists.slug,
          })
          .from(albums)
          .innerJoin(artists, eq(albums.artistId, artists.id))
          .orderBy(desc(albums.releaseDate)),
        db.select().from(genres),
        db
          .select()
          .from(playlists)
          .where(eq(playlists.isPublic, true))
          .orderBy(desc(playlists.followerCount)),
        db.select().from(announcements).where(eq(announcements.active, true)).orderBy(desc(announcements.createdAt)),
      ]);

      const formattedSongs = allSongs.map((s) => ({
        ...s,
        audioUrl: `/api/audio/${s.slug}`,
      }));

      // Personalize recommendations based on onboarding preferences if signed in
      const userPrefs = req.profile?.onboardingPreferences;
      const preferredGenres = new Set((userPrefs?.genres || []).map((g) => g.toLowerCase()));
      const recommended =
        preferredGenres.size > 0
          ? formattedSongs.filter((s) => preferredGenres.has(s.genre.toLowerCase())).concat(
              formattedSongs.filter((s) => !preferredGenres.has(s.genre.toLowerCase()))
            )
          : formattedSongs;

      res.json({
        featuredBanner: formattedSongs.find((s) => s.isFeatured) || formattedSongs[0] || null,
        trending: formattedSongs.filter((s) => s.isTrending),
        newReleases: [...formattedSongs].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
        recommendations: recommended.slice(0, 8),
        songs: formattedSongs,
        artists: allArtists,
        albums: allAlbums,
        genres: allGenres,
        playlists: publicPlaylists,
        announcements: activeAnnouncements,
      });
    } catch (err) {
      console.error('Home catalog error:', err);
      res.status(500).json({ error: 'Unable to load music catalog.' });
    }
  });

  router.get('/catalog/search', async (req, res) => {
    try {
      await ensureSeeded();
      const q = String(req.query.q || '').trim();
      const genreFilter = String(req.query.genre || '').trim();
      const pattern = `%${q}%`;

      const songConditions = [eq(songs.approvalStatus, 'approved')];
      if (q) {
        songConditions.push(or(ilike(songs.title, pattern), ilike(songs.genre, pattern), ilike(artists.name, pattern))!);
      }
      if (genreFilter && genreFilter !== 'all') {
        songConditions.push(eq(songs.genre, genreFilter));
      }

      const [matchedSongs, matchedArtists, matchedAlbums, matchedPlaylists, matchedGenres] = await Promise.all([
        db
          .select({
            id: songs.id,
            artistId: songs.artistId,
            albumId: songs.albumId,
            title: songs.title,
            slug: songs.slug,
            genre: songs.genre,
            region: songs.region,
            durationSeconds: songs.durationSeconds,
            coverUrl: songs.coverUrl,
            lyrics: songs.lyrics,
            bpm: songs.bpm,
            playCount: songs.playCount,
            licenseType: songs.licenseType,
            artistName: artists.name,
            artistSlug: artists.slug,
            artistVerified: artists.verified,
            albumTitle: albums.title,
          })
          .from(songs)
          .innerJoin(artists, eq(songs.artistId, artists.id))
          .leftJoin(albums, eq(songs.albumId, albums.id))
          .where(and(...songConditions))
          .orderBy(desc(songs.playCount))
          .limit(30),
        q
          ? db
              .select()
              .from(artists)
              .where(or(ilike(artists.name, pattern), ilike(artists.country, pattern)))
              .limit(12)
          : db.select().from(artists).orderBy(desc(artists.monthlyListeners)).limit(12),
        q
          ? db
              .select({
                id: albums.id,
                artistId: albums.artistId,
                title: albums.title,
                slug: albums.slug,
                releaseType: albums.releaseType,
                genre: albums.genre,
                coverUrl: albums.coverUrl,
                releaseDate: albums.releaseDate,
                artistName: artists.name,
                artistSlug: artists.slug,
              })
              .from(albums)
              .innerJoin(artists, eq(albums.artistId, artists.id))
              .where(or(ilike(albums.title, pattern), ilike(albums.genre, pattern)))
              .limit(12)
          : db
              .select({
                id: albums.id,
                artistId: albums.artistId,
                title: albums.title,
                slug: albums.slug,
                releaseType: albums.releaseType,
                genre: albums.genre,
                coverUrl: albums.coverUrl,
                releaseDate: albums.releaseDate,
                artistName: artists.name,
                artistSlug: artists.slug,
              })
              .from(albums)
              .innerJoin(artists, eq(albums.artistId, artists.id))
              .limit(12),
        q
          ? db
              .select()
              .from(playlists)
              .where(and(eq(playlists.isPublic, true), ilike(playlists.title, pattern)))
              .limit(12)
          : db.select().from(playlists).where(eq(playlists.isPublic, true)).limit(12),
        q ? db.select().from(genres).where(ilike(genres.name, pattern)) : db.select().from(genres),
      ]);

      res.json({
        songs: matchedSongs.map((s) => ({ ...s, audioUrl: `/api/audio/${s.slug}` })),
        artists: matchedArtists,
        albums: matchedAlbums,
        playlists: matchedPlaylists,
        genres: matchedGenres,
      });
    } catch (err) {
      console.error('Search error:', err);
      res.status(500).json({ error: 'Search failed.' });
    }
  });

  router.get('/catalog/artists/:slug', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await ensureSeeded();
      const slug = String(req.params.slug);
      const found = await db.select().from(artists).where(eq(artists.slug, slug)).limit(1);
      if (found.length === 0) return res.status(404).json({ error: 'Artist not found.' });
      const artist = found[0];

      const [artistSongs, artistAlbums, followerStats] = await Promise.all([
        db
          .select({
            id: songs.id,
            artistId: songs.artistId,
            albumId: songs.albumId,
            title: songs.title,
            slug: songs.slug,
            genre: songs.genre,
            region: songs.region,
            durationSeconds: songs.durationSeconds,
            coverUrl: songs.coverUrl,
            lyrics: songs.lyrics,
            bpm: songs.bpm,
            playCount: songs.playCount,
            licenseType: songs.licenseType,
            createdAt: songs.createdAt,
            albumTitle: albums.title,
          })
          .from(songs)
          .leftJoin(albums, eq(songs.albumId, albums.id))
          .where(and(eq(songs.artistId, artist.id), eq(songs.approvalStatus, 'approved')))
          .orderBy(desc(songs.playCount)),
        db.select().from(albums).where(eq(albums.artistId, artist.id)).orderBy(desc(albums.releaseDate)),
        db
          .select({ total: count() })
          .from(follows)
          .where(and(eq(follows.targetType, 'artist'), eq(follows.artistId, artist.id))),
      ]);

      let isFollowing = false;
      if (req.profile) {
        const f = await db
          .select({ id: follows.id })
          .from(follows)
          .where(
            and(
              eq(follows.userId, req.profile.id),
              eq(follows.targetType, 'artist'),
              eq(follows.artistId, artist.id)
            )
          )
          .limit(1);
        isFollowing = f.length > 0;
      }

      res.json({
        artist,
        songs: artistSongs.map((s) => ({
          ...s,
          artistName: artist.name,
          artistSlug: artist.slug,
          artistVerified: artist.verified,
          audioUrl: `/api/audio/${s.slug}`,
        })),
        albums: artistAlbums,
        followerCount: followerStats[0].total,
        isFollowing,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load artist profile.' });
    }
  });

  router.get('/catalog/albums/:slug', async (req, res) => {
    try {
      await ensureSeeded();
      const slug = String(req.params.slug);
      const found = await db
        .select({
          id: albums.id,
          artistId: albums.artistId,
          title: albums.title,
          slug: albums.slug,
          releaseType: albums.releaseType,
          genre: albums.genre,
          coverUrl: albums.coverUrl,
          releaseDate: albums.releaseDate,
          description: albums.description,
          artistName: artists.name,
          artistSlug: artists.slug,
          artistVerified: artists.verified,
        })
        .from(albums)
        .innerJoin(artists, eq(albums.artistId, artists.id))
        .where(eq(albums.slug, slug))
        .limit(1);

      if (found.length === 0) return res.status(404).json({ error: 'Album not found.' });
      const album = found[0];

      const albumSongs = await db
        .select()
        .from(songs)
        .where(and(eq(songs.albumId, album.id), eq(songs.approvalStatus, 'approved')))
        .orderBy(ascOrderOrId());

      res.json({
        album,
        songs: albumSongs.map((s) => ({
          ...s,
          artistName: album.artistName,
          artistSlug: album.artistSlug,
          artistVerified: album.artistVerified,
          albumTitle: album.title,
          audioUrl: `/api/audio/${s.slug}`,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load album.' });
    }
  });

  router.get('/catalog/playlists/:idOrSlug', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await ensureSeeded();
      const idOrSlug = String(req.params.idOrSlug);
      const numericId = Number(idOrSlug);
      const found = await db
        .select()
        .from(playlists)
        .where(Number.isFinite(numericId) && numericId > 0 ? eq(playlists.id, numericId) : eq(playlists.shareSlug, idOrSlug))
        .limit(1);

      if (found.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
      const playlist = found[0];

      if (!playlist.isPublic && playlist.ownerId !== req.profile?.id && req.profile?.role !== 'admin') {
        return res.status(403).json({ error: 'This playlist is private.' });
      }

      const items = await db
        .select({
          playlistSongId: playlistSongs.id,
          position: playlistSongs.position,
          id: songs.id,
          artistId: songs.artistId,
          albumId: songs.albumId,
          title: songs.title,
          slug: songs.slug,
          genre: songs.genre,
          region: songs.region,
          durationSeconds: songs.durationSeconds,
          coverUrl: songs.coverUrl,
          lyrics: songs.lyrics,
          bpm: songs.bpm,
          playCount: songs.playCount,
          licenseType: songs.licenseType,
          artistName: artists.name,
          artistSlug: artists.slug,
          artistVerified: artists.verified,
        })
        .from(playlistSongs)
        .innerJoin(songs, eq(playlistSongs.songId, songs.id))
        .innerJoin(artists, eq(songs.artistId, artists.id))
        .where(eq(playlistSongs.playlistId, playlist.id))
        .orderBy(playlistSongs.position);

      let isFollowing = false;
      if (req.profile) {
        const f = await db
          .select({ id: follows.id })
          .from(follows)
          .where(
            and(
              eq(follows.userId, req.profile.id),
              eq(follows.targetType, 'playlist'),
              eq(follows.playlistId, playlist.id)
            )
          )
          .limit(1);
        isFollowing = f.length > 0;
      }

      res.json({
        playlist,
        songs: items.map((s) => ({ ...s, audioUrl: `/api/audio/${s.slug}` })),
        isFollowing,
        isOwner: Boolean(req.profile && playlist.ownerId === req.profile.id),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load playlist.' });
    }
  });

  // =========================================================================
  // 3. PERSONAL LIBRARY, PLAYLISTS, FAVOURITES & FOLLOWS (AUTH REQUIRED)
  // =========================================================================

  router.get('/library', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.profile!.id;

      const [favRows, followRows, ownedPlaylists, historyRows] = await Promise.all([
        db.select().from(favourites).where(eq(favourites.userId, userId)).orderBy(desc(favourites.createdAt)),
        db.select().from(follows).where(eq(follows.userId, userId)).orderBy(desc(follows.createdAt)),
        db.select().from(playlists).where(eq(playlists.ownerId, userId)).orderBy(desc(playlists.updatedAt)),
        db
          .select({
            historyId: listeningHistory.id,
            playedAt: listeningHistory.playedAt,
            progressSeconds: listeningHistory.progressSeconds,
            id: songs.id,
            artistId: songs.artistId,
            title: songs.title,
            slug: songs.slug,
            genre: songs.genre,
            durationSeconds: songs.durationSeconds,
            coverUrl: songs.coverUrl,
            lyrics: songs.lyrics,
            bpm: songs.bpm,
            playCount: songs.playCount,
            artistName: artists.name,
            artistSlug: artists.slug,
            artistVerified: artists.verified,
          })
          .from(listeningHistory)
          .innerJoin(songs, eq(listeningHistory.songId, songs.id))
          .innerJoin(artists, eq(songs.artistId, artists.id))
          .where(eq(listeningHistory.userId, userId))
          .orderBy(desc(listeningHistory.playedAt))
          .limit(40),
      ]);

      const likedSongIds = favRows.filter((f) => f.itemType === 'song' && f.songId).map((f) => f.songId!);
      const savedAlbumIds = favRows.filter((f) => f.itemType === 'album' && f.albumId).map((f) => f.albumId!);
      const followedArtistIds = followRows.filter((f) => f.targetType === 'artist' && f.artistId).map((f) => f.artistId!);
      const followedPlaylistIds = followRows
        .filter((f) => f.targetType === 'playlist' && f.playlistId)
        .map((f) => f.playlistId!);

      const [likedSongs, savedAlbums, followedArtists, followedPlaylists] = await Promise.all([
        likedSongIds.length
          ? db
              .select({
                id: songs.id,
                artistId: songs.artistId,
                title: songs.title,
                slug: songs.slug,
                genre: songs.genre,
                durationSeconds: songs.durationSeconds,
                coverUrl: songs.coverUrl,
                lyrics: songs.lyrics,
                bpm: songs.bpm,
                playCount: songs.playCount,
                artistName: artists.name,
                artistSlug: artists.slug,
                artistVerified: artists.verified,
              })
              .from(songs)
              .innerJoin(artists, eq(songs.artistId, artists.id))
              .where(inArray(songs.id, likedSongIds))
          : Promise.resolve([]),
        savedAlbumIds.length
          ? db
              .select({
                id: albums.id,
                title: albums.title,
                slug: albums.slug,
                releaseType: albums.releaseType,
                genre: albums.genre,
                coverUrl: albums.coverUrl,
                releaseDate: albums.releaseDate,
                artistName: artists.name,
                artistSlug: artists.slug,
              })
              .from(albums)
              .innerJoin(artists, eq(albums.artistId, artists.id))
              .where(inArray(albums.id, savedAlbumIds))
          : Promise.resolve([]),
        followedArtistIds.length
          ? db.select().from(artists).where(inArray(artists.id, followedArtistIds))
          : Promise.resolve([]),
        followedPlaylistIds.length
          ? db.select().from(playlists).where(inArray(playlists.id, followedPlaylistIds))
          : Promise.resolve([]),
      ]);

      // Deduplicate recently played while keeping full listening history
      const seenRecent = new Set<number>();
      const recentlyPlayed = [];
      for (const item of historyRows) {
        if (!seenRecent.has(item.id)) {
          seenRecent.add(item.id);
          recentlyPlayed.push({ ...item, audioUrl: `/api/audio/${item.slug}` });
        }
      }

      res.json({
        likedSongIds,
        savedAlbumIds,
        followedArtistIds,
        followedPlaylistIds,
        likedSongs: likedSongs.map((s) => ({ ...s, audioUrl: `/api/audio/${s.slug}` })),
        savedAlbums,
        followedArtists,
        myPlaylists: ownedPlaylists,
        followedPlaylists,
        recentlyPlayed: recentlyPlayed.slice(0, 12),
        listeningHistory: historyRows.map((h) => ({ ...h, audioUrl: `/api/audio/${h.slug}` })),
      });
    } catch (err) {
      console.error('Library error:', err);
      res.status(500).json({ error: 'Unable to load your library.' });
    }
  });

  router.post('/library/favourite', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.profile!.id;
      const itemType = String(req.body.itemType || 'song');
      const targetId = Number(req.body.targetId);
      if (!Number.isFinite(targetId)) return res.status(400).json({ error: 'Invalid target ID.' });

      const cond =
        itemType === 'song'
          ? and(eq(favourites.userId, userId), eq(favourites.itemType, 'song'), eq(favourites.songId, targetId))
          : itemType === 'album'
            ? and(eq(favourites.userId, userId), eq(favourites.itemType, 'album'), eq(favourites.albumId, targetId))
            : and(eq(favourites.userId, userId), eq(favourites.itemType, 'playlist'), eq(favourites.playlistId, targetId));

      const existing = await db.select().from(favourites).where(cond).limit(1);
      if (existing.length > 0) {
        await db.delete(favourites).where(eq(favourites.id, existing[0].id));
        return res.json({ favourited: false });
      }

      await db.insert(favourites).values({
        userId,
        itemType,
        songId: itemType === 'song' ? targetId : null,
        albumId: itemType === 'album' ? targetId : null,
        playlistId: itemType === 'playlist' ? targetId : null,
      });
      res.json({ favourited: true });
    } catch {
      res.status(500).json({ error: 'Failed to update favourites.' });
    }
  });

  router.post('/library/follow', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.profile!.id;
      const targetType = String(req.body.targetType || 'artist');
      const targetId = Number(req.body.targetId);
      if (!Number.isFinite(targetId)) return res.status(400).json({ error: 'Invalid target ID.' });

      const cond =
        targetType === 'artist'
          ? and(eq(follows.userId, userId), eq(follows.targetType, 'artist'), eq(follows.artistId, targetId))
          : and(eq(follows.userId, userId), eq(follows.targetType, 'playlist'), eq(follows.playlistId, targetId));

      const existing = await db.select().from(follows).where(cond).limit(1);
      if (existing.length > 0) {
        await db.delete(follows).where(eq(follows.id, existing[0].id));
        if (targetType === 'playlist') {
          await db
            .update(playlists)
            .set({ followerCount: sql`GREATEST(0, ${playlists.followerCount} - 1)` })
            .where(eq(playlists.id, targetId));
        }
        return res.json({ following: false });
      }

      await db.insert(follows).values({
        userId,
        targetType,
        artistId: targetType === 'artist' ? targetId : null,
        playlistId: targetType === 'playlist' ? targetId : null,
      });
      if (targetType === 'playlist') {
        await db
          .update(playlists)
          .set({ followerCount: sql`${playlists.followerCount} + 1` })
          .where(eq(playlists.id, targetId));
      }
      res.json({ following: true });
    } catch {
      res.status(500).json({ error: 'Failed to update follow status.' });
    }
  });

  router.post('/library/history', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const songId = Number(req.body.songId);
      const progressSeconds = Number(req.body.progressSeconds || 0);
      if (!Number.isFinite(songId)) return res.status(400).json({ error: 'Invalid song ID.' });

      await db
        .update(songs)
        .set({ playCount: sql`${songs.playCount} + 1` })
        .where(eq(songs.id, songId));

      if (req.profile) {
        const saveHistory = req.profile.settings?.privacy?.saveHistory !== false;
        const privateSession = req.profile.settings?.privacy?.privateSession === true;
        if (saveHistory && !privateSession) {
          await db.insert(listeningHistory).values({
            userId: req.profile.id,
            songId,
            progressSeconds: Math.max(0, Math.round(progressSeconds)),
          });
        }
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not record playback.' });
    }
  });

  router.delete('/library/history', requireAuth, async (req: AuthenticatedRequest, res) => {
    await db.delete(listeningHistory).where(eq(listeningHistory.userId, req.profile!.id));
    res.json({ ok: true });
  });

  // Playlists CRUD
  router.post('/playlists', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const title = String(req.body.title || '').trim();
      const description = String(req.body.description || '').trim();
      const isPublic = req.body.isPublic !== false;
      const coverUrl =
        sanitizeImageDataUrl(req.body.coverUrl) || '/src/assets/images/album_midnight_synth_1795789383997.jpg';

      if (title.length < 1) return res.status(400).json({ error: 'Playlist title is required.' });

      const shareSlug = `${slugify(title) || 'playlist'}-${crypto.randomBytes(3).toString('hex')}`;
      const [created] = await db
        .insert(playlists)
        .values({
          ownerId: req.profile!.id,
          title,
          description,
          coverUrl,
          isPublic,
          isEditorial: false,
          shareSlug,
        })
        .returning();

      res.status(201).json({ playlist: created });
    } catch {
      res.status(500).json({ error: 'Could not create playlist.' });
    }
  });

  router.patch('/playlists/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db.select().from(playlists).where(eq(playlists.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
      if (existing[0].ownerId !== req.profile!.id && req.profile!.role !== 'admin') {
        return res.status(403).json({ error: 'You do not own this playlist.' });
      }

      const updates: Partial<typeof playlists.$inferInsert> = { updatedAt: new Date() };
      if (typeof req.body.title === 'string' && req.body.title.trim()) updates.title = req.body.title.trim();
      if (typeof req.body.description === 'string') updates.description = req.body.description.trim();
      if (typeof req.body.isPublic === 'boolean') updates.isPublic = req.body.isPublic;
      const cleanCover = sanitizeImageDataUrl(req.body.coverUrl);
      if (cleanCover) updates.coverUrl = cleanCover;

      const [updated] = await db.update(playlists).set(updates).where(eq(playlists.id, id)).returning();
      res.json({ playlist: updated });
    } catch {
      res.status(500).json({ error: 'Could not update playlist.' });
    }
  });

  router.delete('/playlists/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await db.select().from(playlists).where(eq(playlists.id, id)).limit(1);
    if (existing.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
    if (existing[0].ownerId !== req.profile!.id && req.profile!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    await db.delete(playlists).where(eq(playlists.id, id));
    res.json({ ok: true });
  });

  router.post('/playlists/:id/songs', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const playlistId = Number(req.params.id);
      const songId = Number(req.body.songId);
      const existing = await db.select().from(playlists).where(eq(playlists.id, playlistId)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
      if (existing[0].ownerId !== req.profile!.id && req.profile!.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized.' });
      }
      const currentCount = await db
        .select({ total: count() })
        .from(playlistSongs)
        .where(eq(playlistSongs.playlistId, playlistId));
      await db.insert(playlistSongs).values({
        playlistId,
        songId,
        position: currentCount[0].total,
      });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not add song to playlist.' });
    }
  });

  router.delete('/playlists/:id/songs/:songId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const playlistId = Number(req.params.id);
    const songId = Number(req.params.songId);
    const existing = await db.select().from(playlists).where(eq(playlists.id, playlistId)).limit(1);
    if (existing.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
    if (existing[0].ownerId !== req.profile!.id && req.profile!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    await db
      .delete(playlistSongs)
      .where(and(eq(playlistSongs.playlistId, playlistId), eq(playlistSongs.songId, songId)));
    res.json({ ok: true });
  });

  router.put('/playlists/:id/reorder', requireAuth, async (req: AuthenticatedRequest, res) => {
    const playlistId = Number(req.params.id);
    const orderedIds: number[] = Array.isArray(req.body.playlistSongIds) ? req.body.playlistSongIds.map(Number) : [];
    const existing = await db.select().from(playlists).where(eq(playlists.id, playlistId)).limit(1);
    if (existing.length === 0) return res.status(404).json({ error: 'Playlist not found.' });
    if (existing[0].ownerId !== req.profile!.id && req.profile!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(playlistSongs)
        .set({ position: i })
        .where(and(eq(playlistSongs.id, orderedIds[i]), eq(playlistSongs.playlistId, playlistId)));
    }
    res.json({ ok: true });
  });

  // Notifications & Reports
  router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const rows = await db
      .select()
      .from(notifications)
      .where(or(eq(notifications.userId, req.profile!.id), sql`${notifications.userId} IS NULL`))
      .orderBy(desc(notifications.createdAt))
      .limit(20);
    res.json({ notifications: rows });
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.profile!.id));
    res.json({ ok: true });
  });

  router.post('/reports', requireAuth, async (req: AuthenticatedRequest, res) => {
    const targetType = String(req.body.targetType || 'song');
    const targetId = Number(req.body.targetId);
    const reason = String(req.body.reason || '').trim();
    const details = String(req.body.details || '').trim();
    if (!reason || !Number.isFinite(targetId)) {
      return res.status(400).json({ error: 'Target and reason are required.' });
    }
    await db.insert(reports).values({
      reporterId: req.profile!.id,
      targetType,
      targetId,
      reason,
      details,
    });
    res.status(201).json({ message: 'Report submitted for moderation review.' });
  });

  // =========================================================================
  // 4. ARTIST DASHBOARD & SUBMISSIONS
  // =========================================================================

  router.get('/artist/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const profileId = req.profile!.id;
      const [artistRows, applications] = await Promise.all([
        db.select().from(artists).where(eq(artists.profileId, profileId)).limit(1),
        db
          .select()
          .from(artistApplications)
          .where(eq(artistApplications.profileId, profileId))
          .orderBy(desc(artistApplications.createdAt)),
      ]);

      const artist = artistRows[0] || null;
      if (!artist) {
        return res.json({ artist: null, applications, songs: [], albums: [], totalPlays: 0 });
      }

      const [artistSongs, artistAlbums] = await Promise.all([
        db.select().from(songs).where(eq(songs.artistId, artist.id)).orderBy(desc(songs.createdAt)),
        db.select().from(albums).where(eq(albums.artistId, artist.id)).orderBy(desc(albums.releaseDate)),
      ]);

      const totalPlays = artistSongs.reduce((acc, s) => acc + s.playCount, 0);
      res.json({
        artist,
        applications,
        songs: artistSongs.map((s) => ({ ...s, audioUrl: `/api/audio/${s.slug}` })),
        albums: artistAlbums,
        totalPlays,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load artist dashboard.' });
    }
  });

  router.post('/artist/apply', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const artistName = String(req.body.artistName || '').trim();
      const country = String(req.body.country || '').trim();
      const bio = String(req.body.bio || '').trim();
      const portfolioUrl = String(req.body.portfolioUrl || '').trim();
      const sampleTitle = String(req.body.sampleTitle || '').trim();
      const selectedGenres: string[] = Array.isArray(req.body.genres) ? req.body.genres.map(String) : ['Afrobeats'];

      if (artistName.length < 2 || country.length < 2 || bio.length < 15) {
        return res.status(400).json({ error: 'Please complete artist name, country, and a short biography (min 15 chars).' });
      }

      const [app] = await db
        .insert(artistApplications)
        .values({
          profileId: req.profile!.id,
          artistName,
          country,
          genres: selectedGenres,
          bio,
          portfolioUrl,
          sampleTitle,
          status: 'pending',
        })
        .returning();

      res.status(201).json({ application: app });
    } catch {
      res.status(500).json({ error: 'Unable to submit artist application.' });
    }
  });

  router.patch('/artist/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const artistRows = await db.select().from(artists).where(eq(artists.profileId, req.profile!.id)).limit(1);
    if (artistRows.length === 0) return res.status(403).json({ error: 'No approved artist profile found.' });

    const updates: Partial<typeof artists.$inferInsert> = {};
    if (typeof req.body.bio === 'string' && req.body.bio.trim()) updates.bio = req.body.bio.trim();
    if (typeof req.body.country === 'string' && req.body.country.trim()) updates.country = req.body.country.trim();
    if (req.body.socialLinks && typeof req.body.socialLinks === 'object') updates.socialLinks = req.body.socialLinks;
    const avatar = sanitizeImageDataUrl(req.body.avatarUrl);
    if (avatar) updates.avatarUrl = avatar;
    const cover = sanitizeImageDataUrl(req.body.coverUrl);
    if (cover) updates.coverUrl = cover;

    const [updated] = await db.update(artists).set(updates).where(eq(artists.id, artistRows[0].id)).returning();
    res.json({ artist: updated });
  });

  router.post('/artist/albums', requireAuth, async (req: AuthenticatedRequest, res) => {
    const artistRows = await db.select().from(artists).where(eq(artists.profileId, req.profile!.id)).limit(1);
    if (artistRows.length === 0) return res.status(403).json({ error: 'Approved artist account required.' });

    const title = String(req.body.title || '').trim();
    const releaseType = String(req.body.releaseType || 'single');
    const genre = String(req.body.genre || 'Afrobeats');
    const releaseDate = String(req.body.releaseDate || new Date().toISOString().slice(0, 10));
    const description = String(req.body.description || '').trim();
    const coverUrl = sanitizeImageDataUrl(req.body.coverUrl) || artistRows[0].coverUrl;

    if (!title) return res.status(400).json({ error: 'Release title is required.' });
    const slug = `${slugify(title)}-${crypto.randomBytes(2).toString('hex')}`;

    const [created] = await db
      .insert(albums)
      .values({
        artistId: artistRows[0].id,
        title,
        slug,
        releaseType,
        genre,
        coverUrl,
        releaseDate,
        description,
      })
      .returning();

    res.status(201).json({ album: created });
  });

  router.post('/artist/songs', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const artistRows = await db.select().from(artists).where(eq(artists.profileId, req.profile!.id)).limit(1);
      if (artistRows.length === 0) {
        return res.status(403).json({ error: 'Approved artist account required to submit tracks.' });
      }
      const artist = artistRows[0];

      const title = String(req.body.title || '').trim();
      const genre = String(req.body.genre || 'Afrobeats');
      const region = String(req.body.region || artist.country || 'Global');
      const lyrics = String(req.body.lyrics || '').trim();
      const bpm = Math.max(60, Math.min(180, Number(req.body.bpm) || 112));
      const albumId = req.body.albumId ? Number(req.body.albumId) : null;
      const rightsConfirmed = Boolean(req.body.rightsConfirmed);
      const coverUrl = sanitizeImageDataUrl(req.body.coverUrl) || artist.coverUrl;
      const audioDataUrl = typeof req.body.audioDataUrl === 'string' ? req.body.audioDataUrl : '';

      if (!title) return res.status(400).json({ error: 'Song title is required.' });
      if (!rightsConfirmed) {
        return res.status(400).json({ error: 'You must confirm full rights & licensing compliance before submitting.' });
      }

      const slug = `${slugify(title) || 'track'}-${crypto.randomBytes(2).toString('hex')}`;
      let audioUrl = `/api/audio/${slug}`;

      if (audioDataUrl) {
        const saved = saveAudioUpload(audioDataUrl, slug);
        if (!saved) {
          return res.status(400).json({ error: 'Invalid audio file format or file exceeds 15MB limit.' });
        }
        audioUrl = `upload:${saved.fileName}`;
      }

      const [created] = await db
        .insert(songs)
        .values({
          artistId: artist.id,
          albumId,
          title,
          slug,
          genre,
          region,
          durationSeconds: Number(req.body.durationSeconds) || 30,
          audioUrl,
          coverUrl,
          lyrics,
          bpm,
          approvalStatus: 'pending',
          licenseType: 'Artist Submitted — Pending Compliance Review',
          audioProfile: {
            keyFreq: 220,
            tempoBpm: bpm,
            style: 'afrobeats',
            chordDegrees: [0, 5, 7, 3],
          },
        })
        .returning();

      res.status(201).json({
        song: { ...created, audioUrl: `/api/audio/${created.slug}` },
        message: 'Track submitted for rights and platform compliance review.',
      });
    } catch (err) {
      console.error('Submit song error:', err);
      res.status(500).json({ error: 'Failed to submit track.' });
    }
  });

  router.delete('/artist/songs/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const songId = Number(req.params.id);
    const artistRows = await db.select().from(artists).where(eq(artists.profileId, req.profile!.id)).limit(1);
    if (artistRows.length === 0) return res.status(403).json({ error: 'Forbidden.' });
    await db.delete(songs).where(and(eq(songs.id, songId), eq(songs.artistId, artistRows[0].id)));
    res.json({ ok: true });
  });

  // =========================================================================
  // 5. SUBSCRIPTIONS ARCHITECTURE (NO FAKE PAYMENTS)
  // =========================================================================

  router.get('/subscriptions/status', requireAuth, async (req: AuthenticatedRequest, res) => {
    const rows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, req.profile!.id))
      .limit(1);
    res.json({
      subscription: rows[0] || { tier: req.profile!.subscriptionTier, status: 'active', provider: 'musiq_free' },
      paymentGatewayConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    });
  });

  router.post('/subscriptions/prepare-checkout', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(501).json({
        configured: false,
        error:
          'Live billing gateway (STRIPE_SECRET_KEY) is not configured yet. MUSIQ never simulates fake card charges — configure your payment provider secret in environment settings to enable Premium checkout.',
      });
    }
    res.json({ configured: true, status: 'ready_for_checkout' });
  });

  // =========================================================================
  // 6. PROTECTED ADMINISTRATION DASHBOARD (STRICT RBAC)
  // =========================================================================

  router.get('/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const [userCount, artistCount, songCount, pendingApps, pendingSongs, openReports, allUsers, apps, submissions, reportRows, announcementRows, subRows] =
        await Promise.all([
          db.select({ total: count() }).from(profiles),
          db.select({ total: count() }).from(artists),
          db.select({ total: count() }).from(songs),
          db.select({ total: count() }).from(artistApplications).where(eq(artistApplications.status, 'pending')),
          db.select({ total: count() }).from(songs).where(eq(songs.approvalStatus, 'pending')),
          db.select({ total: count() }).from(reports).where(eq(reports.status, 'open')),
          db
            .select({
              id: profiles.id,
              fullName: profiles.fullName,
              username: profiles.username,
              email: profiles.email,
              role: profiles.role,
              subscriptionTier: profiles.subscriptionTier,
              emailVerified: profiles.emailVerified,
              createdAt: profiles.createdAt,
            })
            .from(profiles)
            .orderBy(desc(profiles.createdAt))
            .limit(100),
          db
            .select({
              id: artistApplications.id,
              profileId: artistApplications.profileId,
              artistName: artistApplications.artistName,
              country: artistApplications.country,
              genres: artistApplications.genres,
              bio: artistApplications.bio,
              portfolioUrl: artistApplications.portfolioUrl,
              sampleTitle: artistApplications.sampleTitle,
              status: artistApplications.status,
              createdAt: artistApplications.createdAt,
              applicantEmail: profiles.email,
            })
            .from(artistApplications)
            .innerJoin(profiles, eq(artistApplications.profileId, profiles.id))
            .orderBy(desc(artistApplications.createdAt)),
          db
            .select({
              id: songs.id,
              title: songs.title,
              slug: songs.slug,
              genre: songs.genre,
              playCount: songs.playCount,
              approvalStatus: songs.approvalStatus,
              licenseType: songs.licenseType,
              createdAt: songs.createdAt,
              artistName: artists.name,
            })
            .from(songs)
            .innerJoin(artists, eq(songs.artistId, artists.id))
            .orderBy(desc(songs.createdAt)),
          db.select().from(reports).orderBy(desc(reports.createdAt)),
          db.select().from(announcements).orderBy(desc(announcements.createdAt)),
          db
            .select({
              id: subscriptions.id,
              userId: subscriptions.userId,
              tier: subscriptions.tier,
              status: subscriptions.status,
              provider: subscriptions.provider,
              updatedAt: subscriptions.updatedAt,
              email: profiles.email,
              username: profiles.username,
            })
            .from(subscriptions)
            .innerJoin(profiles, eq(subscriptions.userId, profiles.id))
            .orderBy(desc(subscriptions.updatedAt)),
        ]);

      const totalStreams = submissions.reduce((sum, s) => sum + s.playCount, 0);

      res.json({
        stats: {
          users: userCount[0].total,
          artists: artistCount[0].total,
          songs: songCount[0].total,
          pendingApplications: pendingApps[0].total,
          pendingSubmissions: pendingSongs[0].total,
          openReports: openReports[0].total,
          totalStreams,
        },
        users: allUsers,
        applications: apps,
        submissions: submissions.map((s) => ({ ...s, audioUrl: `/api/audio/${s.slug}` })),
        reports: reportRows,
        announcements: announcementRows,
        subscriptions: subRows,
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Unable to load administration dashboard.' });
    }
  });

  router.patch('/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const role = String(req.body.role || 'listener');
    if (!['listener', 'artist', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    const [updated] = await db
      .update(profiles)
      .set({ role, updatedAt: new Date() })
      .where(eq(profiles.id, id))
      .returning();
    res.json({ user: updated ? sanitizeProfile(updated) : null });
  });

  router.post('/admin/applications/:id/review', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const decision = req.body.decision === 'approved' ? 'approved' : 'rejected';
      const notes = String(req.body.notes || '').trim();

      const appRows = await db.select().from(artistApplications).where(eq(artistApplications.id, id)).limit(1);
      if (appRows.length === 0) return res.status(404).json({ error: 'Application not found.' });
      const app = appRows[0];

      await db
        .update(artistApplications)
        .set({ status: decision, reviewNotes: notes, reviewedBy: req.profile!.id, updatedAt: new Date() })
        .where(eq(artistApplications.id, id));

      if (decision === 'approved') {
        const existingArtist = await db
          .select()
          .from(artists)
          .where(eq(artists.profileId, app.profileId))
          .limit(1);

        if (existingArtist.length === 0) {
          const slug = `${slugify(app.artistName) || 'artist'}-${crypto.randomBytes(2).toString('hex')}`;
          await db.insert(artists).values({
            profileId: app.profileId,
            name: app.artistName,
            slug,
            bio: app.bio,
            country: app.country,
            genres: app.genres,
            avatarUrl: '/src/assets/images/artist_portrait_editorial_1795789385425.jpg',
            coverUrl: '/src/assets/images/hero_musiq_banner_1795789383303.jpg',
            verified: true,
          });
        } else {
          await db.update(artists).set({ verified: true }).where(eq(artists.id, existingArtist[0].id));
        }

        await db
          .update(profiles)
          .set({ role: 'artist', updatedAt: new Date() })
          .where(eq(profiles.id, app.profileId));

        await db.insert(notifications).values({
          userId: app.profileId,
          title: 'Artist Account Approved',
          message: `Your artist profile "${app.artistName}" is now verified on MUSIQ.`,
          category: 'artist',
        });
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to review application.' });
    }
  });

  router.post('/admin/submissions/:id/review', requireAuth, requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const decision = req.body.decision === 'approved' ? 'approved' : 'rejected';
    await db
      .update(songs)
      .set({
        approvalStatus: decision,
        licenseType: decision === 'approved' ? 'Verified Independent Release' : 'Declined Compliance Review',
      })
      .where(eq(songs.id, id));
    res.json({ ok: true });
  });

  router.delete('/admin/songs/:id', requireAuth, requireAdmin, async (req, res) => {
    await db.delete(songs).where(eq(songs.id, Number(req.params.id)));
    res.json({ ok: true });
  });

  router.post('/admin/genres', requireAuth, requireAdmin, async (req, res) => {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    if (!name) return res.status(400).json({ error: 'Genre name required.' });
    const [created] = await db
      .insert(genres)
      .values({
        name,
        slug: slugify(name),
        description: description || `${name} music collection on MUSIQ.`,
        accentColor: '#B7FF45',
        coverUrl: '/src/assets/images/album_midnight_synth_1795789383997.jpg',
      })
      .returning();
    res.status(201).json({ genre: created });
  });

  router.patch('/admin/reports/:id', requireAuth, requireAdmin, async (req, res) => {
    const status = String(req.body.status || 'resolved');
    await db.update(reports).set({ status }).where(eq(reports.id, Number(req.params.id)));
    res.json({ ok: true });
  });

  router.post('/admin/announcements', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const title = String(req.body.title || '').trim();
    const body = String(req.body.body || '').trim();
    if (!title || !body) return res.status(400).json({ error: 'Title and message required.' });
    const [created] = await db
      .insert(announcements)
      .values({ title, body, active: true, createdBy: req.profile!.id })
      .returning();
    res.status(201).json({ announcement: created });
  });

  router.patch('/admin/announcements/:id', requireAuth, requireAdmin, async (req, res) => {
    await db
      .update(announcements)
      .set({ active: Boolean(req.body.active) })
      .where(eq(announcements.id, Number(req.params.id)));
    res.json({ ok: true });
  });

  return router;
}

function ascOrderOrId() {
  return songs.id;
}
