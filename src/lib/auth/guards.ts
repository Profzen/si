import { auth } from "@/lib/auth/server";
import { query, withTransaction } from "@/lib/db";

export type AdminRole = "organisateur" | "controle";

export interface AdminProfile {
  user_id: string;
  email: string;
  display_name: string;
  role: AdminRole;
  active: boolean;
}

export async function getSessionUser() {
  const { data: session, error } = await auth.getSession();
  if (error || !session?.user) {
    return null;
  }
  return session.user;
}

export async function resolveAdminProfile(user: {
  id: string;
  email?: string | null;
  name?: string | null;
}): Promise<AdminProfile | null> {
  const existing = await query<AdminProfile>(
    `SELECT user_id, email, display_name, role, active
     FROM admin_profiles
     WHERE user_id = $1`,
    [user.id]
  );

  if (existing.rows[0]) {
    return existing.rows[0];
  }

  const email = (user.email ?? "").trim().toLowerCase();
  if (!email) {
    return null;
  }

  const displayName = (user.name ?? "").trim() || email.split("@")[0] || "Admin";

  return withTransaction(async (client) => {
    // Check invitation first
    const inv = await client.query<{ email: string; role: AdminRole }>(
      `SELECT email, role FROM admin_invitations WHERE LOWER(email) = $1 FOR UPDATE`,
      [email]
    );

    if (inv.rows[0]) {
      const inserted = await client.query<AdminProfile>(
        `INSERT INTO admin_profiles (user_id, email, display_name, role, active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name, updated_at = NOW()
         RETURNING user_id, email, display_name, role, active`,
        [user.id, email, displayName, inv.rows[0].role]
      );
      await client.query(`DELETE FROM admin_invitations WHERE LOWER(email) = $1`, [email]);
      return inserted.rows[0] ?? null;
    }

    // Bootstrap: if zero admins exist yet, the very first signed-in user becomes organisateur
    await client.query(`LOCK TABLE admin_profiles IN SHARE ROW EXCLUSIVE MODE`);
    const countRes = await client.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM admin_profiles`);
    if (Number(countRes.rows[0]?.total ?? "0") === 0) {
      const inserted = await client.query<AdminProfile>(
        `INSERT INTO admin_profiles (user_id, email, display_name, role, active)
         VALUES ($1, $2, $3, 'organisateur', TRUE)
         RETURNING user_id, email, display_name, role, active`,
        [user.id, email, displayName]
      );
      return inserted.rows[0] ?? null;
    }

    return null;
  });
}

export async function getCurrentAdmin(): Promise<{
  user: { id: string; email?: string | null; name?: string | null } | null;
  admin: AdminProfile | null;
}> {
  const user = await getSessionUser();
  if (!user) {
    return { user: null, admin: null };
  }
  const admin = await resolveAdminProfile(user);
  if (!admin || !admin.active) {
    return { user, admin: null };
  }
  return { user, admin };
}

export async function requireAdminApi(allowedRoles?: AdminRole[]): Promise<
  | { ok: true; admin: AdminProfile }
  | { ok: false; response: Response }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: Response.json({ error: "Authentification requise." }, { status: 401 }),
    };
  }

  const admin = await resolveAdminProfile(user);
  if (!admin || !admin.active) {
    return {
      ok: false,
      response: Response.json(
        { error: "Votre compte n'est pas autorisé à accéder à l'administration." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(admin.role)) {
    return {
      ok: false,
      response: Response.json(
        { error: "Droits insuffisants pour cette action (rôle organisateur requis)." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, admin };
}
