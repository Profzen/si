import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

const createPassSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(180).optional().default(""),
  priceFcfa: z.number().int().min(0).max(10_000_000),
  capacity: z.number().int().positive().nullable().optional().default(null),
  active: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional().default(10),
});

export async function GET() {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  const res = await query(`
    SELECT
      pt.*,
      COUNT(t.id) FILTER (WHERE t.status != 'annule')::int AS sold_count
    FROM pass_types pt
    LEFT JOIN tickets t ON t.pass_type_id = pt.id
    GROUP BY pt.id
    ORDER BY pt.sort_order ASC, pt.price_fcfa ASC, pt.name ASC
  `);

  return Response.json({ passTypes: res.rows });
}

export async function POST(request: Request) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;

  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = createPassSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  try {
    const res = await query(
      `INSERT INTO pass_types (name, description, price_fcfa, capacity, active, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [d.name, d.description, d.priceFcfa, d.capacity, d.active, d.sortOrder]
    );
    return Response.json({ passType: res.rows[0] }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return Response.json({ error: "Une catégorie de pass avec ce nom existe déjà." }, { status: 409 });
    }
    throw err;
  }
}
