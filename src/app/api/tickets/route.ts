import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query, withTransaction } from "@/lib/db";
import { checkRateLimit, verifySameOrigin } from "@/lib/security";
import { generatePublicTicketCode } from "@/lib/ticket-code";

const createTicketSchema = z.object({
  participantName: z.string().trim().min(2, "Nom du participant requis (min. 2 caractères).").max(120),
  participantContact: z.string().trim().max(60).optional().default(""),
  passTypeId: z.string().uuid().optional().nullable(),
  passLabel: z.string().trim().min(1).max(80).optional(),
  amountFcfa: z.number().int().min(0).max(10_000_000),
  paymentConfirmed: z.literal(true, {
    message: "Vous devez confirmer que le paiement a été vérifié.",
  }),
  notes: z.string().trim().max(300).optional().default(""),
  allowDuplicateName: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();
  const passLabel = (searchParams.get("pass") ?? "").trim();

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(participant_name ILIKE $${params.length} OR public_code ILIKE $${params.length} OR participant_contact ILIKE $${params.length})`
    );
  }
  if (status && ["emis", "utilise", "annule"].includes(status)) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (passLabel) {
    params.push(passLabel);
    conditions.push(`pass_label = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const res = await query(
    `SELECT
       id, public_code, participant_name, participant_contact,
       pass_type_id, pass_label, amount_fcfa, currency,
       payment_confirmed, payment_confirmed_at,
       status, inside_now, first_entry_at, first_entry_by_name,
       issued_by_name, cancel_reason, cancelled_at, cancelled_by_name,
       notes, created_at
     FROM tickets
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT 300`,
    params
  );

  return Response.json({ tickets: res.rows });
}

export async function POST(request: Request) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  const limited = checkRateLimit(request, "tickets-post", 30, 60_000);
  if (limited) return limited;

  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Check duplicate participant name unless explicitly acknowledged
  if (!input.allowDuplicateName) {
    const dup = await query<{ id: string; public_code: string; pass_label: string }>(
      `SELECT id, public_code, pass_label
       FROM tickets
       WHERE LOWER(TRIM(participant_name)) = LOWER(TRIM($1)) AND status != 'annule'
       LIMIT 1`,
      [input.participantName]
    );
    if (dup.rows[0]) {
      return Response.json(
        {
          error: `Un ticket actif existe déjà pour « ${input.participantName} » (${dup.rows[0].public_code} · ${dup.rows[0].pass_label}). Confirmez s'il s'agit bien d'un second pass.`,
          code: "DUPLICATE_PARTICIPANT",
          existingTicket: dup.rows[0],
        },
        { status: 409 }
      );
    }
  }

  let resolvedPassLabel = input.passLabel?.trim() || "";
  if (input.passTypeId) {
    const passRes = await query<{ id: string; name: string; capacity: number | null }>(
      `SELECT id, name, capacity FROM pass_types WHERE id = $1`,
      [input.passTypeId]
    );
    if (!passRes.rows[0]) {
      return Response.json({ error: "Catégorie de pass introuvable." }, { status: 404 });
    }
    resolvedPassLabel = passRes.rows[0].name;

    if (passRes.rows[0].capacity !== null) {
      const countRes = await query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM tickets WHERE pass_type_id = $1 AND status != 'annule'`,
        [input.passTypeId]
      );
      if (Number(countRes.rows[0]?.c ?? 0) >= passRes.rows[0].capacity) {
        return Response.json(
          { error: `Capacité atteinte pour le pass ${resolvedPassLabel}.` },
          { status: 409 }
        );
      }
    }
  }

  if (!resolvedPassLabel) {
    return Response.json({ error: "Veuillez sélectionner une catégorie de pass." }, { status: 400 });
  }

  const ticket = await withTransaction(async (client) => {
    let publicCode = generatePublicTicketCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await client.query(`SELECT 1 FROM tickets WHERE public_code = $1`, [publicCode]);
      if (exists.rowCount === 0) break;
      publicCode = generatePublicTicketCode();
    }

    const inserted = await client.query(
      `INSERT INTO tickets (
         public_code, participant_name, participant_contact,
         pass_type_id, pass_label, amount_fcfa, currency,
         payment_confirmed, issued_by_user_id, issued_by_name, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'FCFA', TRUE, $7, $8, $9)
       RETURNING *`,
      [
        publicCode,
        input.participantName,
        input.participantContact,
        input.passTypeId ?? null,
        resolvedPassLabel,
        input.amountFcfa,
        admin.user_id,
        admin.display_name,
        input.notes,
      ]
    );

    const created = inserted.rows[0];
    await client.query(
      `INSERT INTO ticket_events (ticket_id, event_type, actor_user_id, actor_name, details)
       VALUES ($1, 'issued', $2, $3, $4::jsonb)`,
      [
        created.id,
        admin.user_id,
        admin.display_name,
        JSON.stringify({
          passLabel: resolvedPassLabel,
          amountFcfa: input.amountFcfa,
          publicCode: created.public_code,
        }),
      ]
    );

    return created;
  });

  return Response.json({ ticket }, { status: 201 });
}
