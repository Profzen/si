import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query, withTransaction } from "@/lib/db";
import { isValidUuid, verifySameOrigin } from "@/lib/security";

const patchTicketSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().min(3, "Motif d'annulation requis (min. 3 caractères).").max(250),
  }),
  z.object({
    action: z.literal("correct"),
    participantName: z.string().trim().min(2).max(120),
    participantContact: z.string().trim().max(60).optional().default(""),
    notes: z.string().trim().max(300).optional().default(""),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json({ error: "Identifiant de ticket invalide." }, { status: 400 });
  }
  const ticketRes = await query(`SELECT * FROM tickets WHERE id = $1`, [id]);
  if (!ticketRes.rows[0]) {
    return Response.json({ error: "Ticket introuvable." }, { status: 404 });
  }

  const [eventsRes, attendanceRes] = await Promise.all([
    query(`SELECT * FROM ticket_events WHERE ticket_id = $1 ORDER BY created_at DESC`, [id]),
    query(`SELECT * FROM attendance_events WHERE ticket_id = $1 ORDER BY created_at DESC`, [id]),
  ]);

  return Response.json({
    ticket: ticketRes.rows[0],
    events: eventsRes.rows,
    attendance: attendanceRes.rows,
  });
}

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
    return Response.json({ error: "Identifiant de ticket invalide." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = patchTicketSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const result = await withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM tickets WHERE id = $1 FOR UPDATE`, [id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return { status: 404 as const, error: "Ticket introuvable." };
    }

    if (input.action === "cancel") {
      if (existing.status === "annule") {
        return { status: 409 as const, error: "Ce ticket est déjà annulé." };
      }

      const updated = await client.query(
        `UPDATE tickets
         SET status = 'annule',
             inside_now = FALSE,
             cancel_reason = $2,
             cancelled_at = NOW(),
             cancelled_by_user_id = $3,
             cancelled_by_name = $4,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id, input.reason, admin.user_id, admin.display_name]
      );

      await client.query(
        `INSERT INTO ticket_events (ticket_id, event_type, actor_user_id, actor_name, details)
         VALUES ($1, 'cancelled', $2, $3, $4::jsonb)`,
        [
          id,
          admin.user_id,
          admin.display_name,
          JSON.stringify({ reason: input.reason, previousStatus: existing.status }),
        ]
      );

      return { status: 200 as const, ticket: updated.rows[0] };
    }

    // Correction traçable
    const updated = await client.query(
      `UPDATE tickets
       SET participant_name = $2,
           participant_contact = $3,
           notes = $4,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, input.participantName, input.participantContact, input.notes]
    );

    await client.query(
      `INSERT INTO ticket_events (ticket_id, event_type, actor_user_id, actor_name, details)
       VALUES ($1, 'corrected', $2, $3, $4::jsonb)`,
      [
        id,
        admin.user_id,
        admin.display_name,
        JSON.stringify({
          previousName: existing.participant_name,
          newName: input.participantName,
          previousContact: existing.participant_contact,
          newContact: input.participantContact,
        }),
      ]
    );

    return { status: 200 as const, ticket: updated.rows[0] };
  });

  if (result.status !== 200) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ ticket: result.ticket });
}
