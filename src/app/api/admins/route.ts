import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

const inviteSchema = z.object({
  email: z.string().trim().email("Adresse e-mail invalide.").transform((s) => s.toLowerCase()),
  role: z.enum(["organisateur", "controle"]),
});

export async function GET() {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  const [profilesRes, invitesRes] = await Promise.all([
    query(`SELECT user_id, email, display_name, role, active, created_at FROM admin_profiles ORDER BY created_at ASC`),
    query(`SELECT email, role, invited_by_name, created_at FROM admin_invitations ORDER BY created_at DESC`),
  ]);

  return Response.json({
    admins: profilesRes.rows,
    invitations: invitesRes.rows,
  });
}

export async function POST(request: Request) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;

  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const { email, role } = parsed.data;
  const existing = await query(`SELECT user_id FROM admin_profiles WHERE LOWER(email) = $1`, [email]);
  if (existing.rows[0]) {
    return Response.json(
      { error: "Cet utilisateur dispose déjà d'un profil administrateur." },
      { status: 409 }
    );
  }

  const res = await query(
    `INSERT INTO admin_invitations (email, role, invited_by_user_id, invited_by_name)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, invited_by_user_id = EXCLUDED.invited_by_user_id, invited_by_name = EXCLUDED.invited_by_name, created_at = NOW()
     RETURNING *`,
    [email, role, admin.user_id, admin.display_name]
  );

  return Response.json({ invitation: res.rows[0] }, { status: 201 });
}
