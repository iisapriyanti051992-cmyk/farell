import type { Request, Response, NextFunction } from 'express';
import { getOrCreateUser, type DbUserRecord } from '../db/users.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        name?: string;
        dbUser: DbUserRecord;
      };
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan masuk dengan akun Google Anda.' });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Token otentikasi kosong.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email,
      typeof decoded.name === 'string' ? decoded.name : null,
    );
    if (dbUser.isActive === 0) {
      res.status(403).json({ error: 'Akun Anda dinonaktifkan oleh administrator sekolah.' });
      return;
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === 'string' ? decoded.name : dbUser.fullName,
      dbUser,
    };
    next();
  } catch (err) {
    console.error('Auth verification failed:', err instanceof Error ? err.message : err);
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir. Silakan login ulang.' });
  }
}
