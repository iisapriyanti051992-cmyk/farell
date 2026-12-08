import { eq, sql } from 'drizzle-orm';
import { ALL_PERMISSIONS } from '../lib/seedData.ts';
import { db } from './index.ts';
import { users } from './schema.ts';

const ADMIN_EMAIL = 'chansphotograper162@gmail.com';

export type DbUserRecord = typeof users.$inferSelect;

export async function getOrCreateUser(
  uid: string,
  email?: string,
  displayName?: string | null,
): Promise<DbUserRecord> {
  try {
    const cleanEmail = (email || `${uid}@sddk04.local`).trim().toLowerCase();
    const isMainAdmin = cleanEmail === ADMIN_EMAIL;

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      return existing[0];
    }

    // Check if an invited/pre-created user exists by email
    const byEmail = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);

    if (byEmail.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          uid,
          fullName: displayName?.trim() || byEmail[0].fullName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return updated;
    }

    const totalUsersResult = await db.select({ cnt: sql<number>`count(*)::int` }).from(users);
    const isFirstUser = (totalUsersResult[0]?.cnt ?? 0) === 0;
    const grantAdmin = isMainAdmin || isFirstUser;

    const usernameBase = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || 'pengguna';
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        username: usernameBase,
        fullName: displayName?.trim() || (grantAdmin ? 'Administrator Sekolah' : cleanEmail.split('@')[0]),
        email: cleanEmail,
        roleId: grantAdmin ? 1 : 3,
        roleCode: grantAdmin ? 'admin' : 'guru_mapel',
        roleName: grantAdmin ? 'Administrator' : 'Guru Mata Pelajaran',
        position: grantAdmin ? 'Administrator Sekolah' : 'Guru Mata Pelajaran',
        assignedClassIds: [],
        assignedSubjectIds: [],
        permissions: grantAdmin
          ? [...ALL_PERMISSIONS]
          : ['dashboard.view', 'students.view', 'attendance.view', 'attendance.subject.view', 'attendance.subject.manage'],
        isActive: 1,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: cleanEmail, updatedAt: new Date() },
      })
      .returning();

    return inserted;
  } catch (error) {
    console.error('Database Error in getOrCreateUser:', error);
    throw new Error('Gagal memproses data pengguna dari database.');
  }
}

export async function getAllUsers(): Promise<DbUserRecord[]> {
  try {
    return await db.select().from(users);
  } catch (error) {
    console.error('Database Error in getAllUsers:', error);
    throw new Error('Gagal memuat daftar pengguna.');
  }
}
