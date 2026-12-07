import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

const updateAdminSchema = z.object({
  role: z.enum(["organisateur", "controle"]).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;

  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = updateAdminSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const targetRes = await query<{ user_id: string; role: string; active: boolean }>(
    `SELECT user_id, role, active FROM admin_profiles WHERE user_id = $1`,
    [id]
  );
  const target = targetRes.rows[0];
  if (!target) {
    return Response.json({ error: "Profil administrateur introuvable." }, { status: 404 });
  }

  const nextRole = parsed.data.role ?? target.role;
  const nextActive = parsed.data.active ?? target.active;

  // Prevent locking out the last active organisateur
  if (target.role === "organisateur" && (nextRole !== "organisateur" || !nextActive)) {
    const orgCountRes = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM admin_profiles WHERE role = 'organisateur' AND active = TRUE`
    );
    if (Number(orgCountRes.rows[0]?.c ?? 0) <= 1) {
      return Response.json(
        { error: "Impossible de retirer ou désactiver le dernier organisateur actif." },
        { status: 409 }
      );
    }
  }

  const updated = await query(
    `UPDATE admin_profiles
     SET role = $2, active = $3, updated_at = NOW()
     WHERE user_id = $1
     RETURNING user_id, email, display_name, role, active, created_at`,
    [id, nextRole, nextActive]
  );

  return Response.json({ admin: updated.rows[0] });
}
