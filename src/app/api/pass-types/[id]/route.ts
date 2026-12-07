import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { isValidUuid, verifySameOrigin } from "@/lib/security";

const updatePassSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(180).optional(),
  priceFcfa: z.number().int().min(0).max(10_000_000).optional(),
  capacity: z.number().int().positive().nullable().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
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
  if (!isValidUuid(id)) {
    return Response.json({ error: "Identifiant de pass invalide." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = updatePassSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const existingRes = await query(`SELECT * FROM pass_types WHERE id = $1`, [id]);
  const existing = existingRes.rows[0];
  if (!existing) {
    return Response.json({ error: "Catégorie de pass introuvable." }, { status: 404 });
  }

  const d = parsed.data;
  const updated = await query(
    `UPDATE pass_types
     SET name = $2,
         description = $3,
         price_fcfa = $4,
         capacity = $5,
         active = $6,
         sort_order = $7,
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      d.name ?? existing.name,
      d.description ?? existing.description,
      d.priceFcfa ?? existing.price_fcfa,
      d.capacity === undefined ? existing.capacity : d.capacity,
      d.active ?? existing.active,
      d.sortOrder ?? existing.sort_order,
    ]
  );

  return Response.json({ passType: updated.rows[0] });
}
