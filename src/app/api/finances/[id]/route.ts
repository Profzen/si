import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { isValidUuid, verifySameOrigin } from "@/lib/security";

const voidSchema = z.object({
  voidReason: z.string().trim().min(3, "Motif d'annulation requis (min. 3 caractères).").max(250),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;

  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json({ error: "Identifiant d'écriture invalide." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = voidSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const updated = await query(
    `UPDATE finance_entries
     SET status = 'voided',
         void_reason = $2,
         voided_at = NOW(),
         voided_by_user_id = $3,
         voided_by_name = $4
     WHERE id = $1 AND status = 'active'
     RETURNING *`,
    [id, parsed.data.voidReason, admin.user_id, admin.display_name]
  );

  if (!updated.rows[0]) {
    return Response.json(
      { error: "Écriture introuvable ou déjà annulée." },
      { status: 404 }
    );
  }

  return Response.json({ entry: updated.rows[0] });
}
