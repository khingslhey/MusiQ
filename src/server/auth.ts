import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles, sessions } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SESSION_SECRET;
}

export const INITIAL_ADMIN_EMAIL = 'kpius238@gmail.com';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function sanitizeProfile(row: typeof profiles.$inferSelect) {
  return {
    id: row.id,
    uid: row.uid,
    fullName: row.fullName,
    username: row.username,
    email: row.email,
    authProvider: row.authProvider,
    avatarUrl: row.avatarUrl,
    bio: row.bio,
    role: row.role,
    emailVerified: row.emailVerified,
    onboardingCompleted: row.onboardingCompleted,
    onboardingPreferences: row.onboardingPreferences ?? {},
    subscriptionTier: row.subscriptionTier,
    settings: row.settings ?? {},
    createdAt: row.createdAt,
  };
}

export type PublicProfile = ReturnType<typeof sanitizeProfile>;

export interface AuthenticatedRequest extends Request {
  profile?: typeof profiles.$inferSelect;
  sessionId?: number;
}

async function resolveProfileFromRequest(req: Request): Promise<{
  profile?: typeof profiles.$inferSelect;
  sessionId?: number;
}> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {};
  }

  const token = authHeader.slice(7).trim();
  if (!token) return {};

  // 1. Check MUSIQ opaque session token (for password accounts)
  if (!token.includes('.')) {
    const tokenHash = hashSessionToken(token);
    const found = await db
      .select({
        session: sessions,
        profile: profiles,
      })
      .from(sessions)
      .innerJoin(profiles, eq(sessions.userId, profiles.id))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);

    if (found.length > 0) {
      const { session, profile } = found[0];
      if (new Date(session.expiresAt).getTime() > Date.now()) {
        return { profile, sessionId: session.id };
      }
      // Expired session cleanup
      await db.delete(sessions).where(eq(sessions.id, session.id));
    }
    return {};
  }

  // 2. Verify Firebase ID token (for Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!email) return {};

    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, decoded.uid))
      .limit(1);

    if (existing.length > 0) {
      return { profile: existing[0] };
    }

    const byEmail = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    if (byEmail.length > 0) {
      const updated = await db
        .update(profiles)
        .set({
          uid: decoded.uid,
          emailVerified: true,
          avatarUrl: byEmail[0].avatarUrl || decoded.picture || null,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, byEmail[0].id))
        .returning();
      return { profile: updated[0] };
    }

    const baseUsername = (decoded.name || email.split('@')[0] || 'listener')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 18) || 'listener';
    const uniqueSuffix = crypto.randomBytes(2).toString('hex');
    const role = email === INITIAL_ADMIN_EMAIL.toLowerCase() ? 'admin' : 'listener';

    const inserted = await db
      .insert(profiles)
      .values({
        uid: decoded.uid,
        fullName: decoded.name || 'MUSIQ Listener',
        username: `${baseUsername}_${uniqueSuffix}`,
        email,
        authProvider: 'google',
        avatarUrl: decoded.picture || null,
        role,
        emailVerified: true,
        onboardingCompleted: false,
        subscriptionTier: 'free',
        settings: {},
      })
      .onConflictDoUpdate({
        target: profiles.email,
        set: { uid: decoded.uid, emailVerified: true, updatedAt: new Date() },
      })
      .returning();

    return { profile: inserted[0] };
  } catch {
    return {};
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const resolved = await resolveProfileFromRequest(req);
    req.profile = resolved.profile;
    req.sessionId = resolved.sessionId;
  } catch (err) {
    console.error('optionalAuth error:', err);
  }
  next();
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const resolved = await resolveProfileFromRequest(req);
    if (!resolved.profile) {
      return res.status(401).json({ error: 'Authentication required. Please log in to continue.' });
    }
    req.profile = resolved.profile;
    req.sessionId = resolved.sessionId;
    next();
  } catch (err) {
    console.error('requireAuth error:', err);
    return res.status(401).json({ error: 'Session verification failed. Please log in again.' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.profile) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.profile.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
}
