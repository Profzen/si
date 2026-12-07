import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { withTransaction } from "@/lib/db";
import { checkRateLimit, verifySameOrigin } from "@/lib/security";
import { normalizeTicketCode } from "@/lib/ticket-code";

const checkSchema = z.object({
  code: z.string().trim().min(3, "Code du ticket requis.").max(64),
  action: z.enum(["entry", "exit", "reentry", "inspect"]).optional().default("entry"),
  note: z.string().trim().max(200).optional().default(""),
});

export async function POST(request: Request) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  const limited = checkRateLimit(request, "attendance-check", 60, 60_000);
  if (limited) return limited;

  const authResult = await requireAdminApi(["organisateur", "controle"]);
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = checkSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const code = normalizeTicketCode(parsed.data.code);
  const { action, note } = parsed.data;

  const payload = await withTransaction(async (client) => {
    const settingsRes = await client.query<{ allow_reentry: boolean }>(
      `SELECT allow_reentry FROM event_settings WHERE id = 1`
    );
    const allowReentry = settingsRes.rows[0]?.allow_reentry ?? true;

    const ticketRes = await client.query<{
      id: string;
      public_code: string;
      participant_name: string;
      pass_label: string;
      amount_fcfa: number;
      currency: string;
      status: "emis" | "utilise" | "annule";
      inside_now: boolean;
      first_entry_at: string | null;
      first_entry_by_name: string | null;
      cancel_reason: string | null;
      cancelled_at: string | null;
    }>(
      `SELECT id, public_code, participant_name, pass_label, amount_fcfa, currency,
              status, inside_now, first_entry_at, first_entry_by_name, cancel_reason, cancelled_at
       FROM tickets
       WHERE public_code = $1
       FOR UPDATE`,
      [code]
    );

    const ticket = ticketRes.rows[0];

    const getInsideCount = async () => {
      const c = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM tickets WHERE inside_now = TRUE AND status != 'annule'`
      );
      return Number(c.rows[0]?.n ?? 0);
    };

    if (!ticket) {
      await client.query(
        `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
         VALUES (NULL, $1, 'denied_invalid', $2, $3, $4)`,
        [code, admin.user_id, admin.display_name, note]
      );
      return {
        result: "invalid" as const,
        message: "Ticket inconnu ou code invalide.",
        ticket: null,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    if (ticket.status === "annule") {
      await client.query(
        `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
         VALUES ($1, $2, 'denied_cancelled', $3, $4, $5)`,
        [ticket.id, code, admin.user_id, admin.display_name, note]
      );
      return {
        result: "cancelled" as const,
        message: `Ticket annulé — accès refusé.${ticket.cancel_reason ? ` Motif : ${ticket.cancel_reason}` : ""}`,
        ticket,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    if (action === "inspect") {
      return {
        result: "inspected" as const,
        message:
          ticket.status === "emis"
            ? "Ticket valide, prêt pour l'entrée."
            : ticket.inside_now
              ? "Ticket déjà utilisé — participant actuellement dans la salle."
              : "Ticket déjà utilisé — participant actuellement sorti.",
        ticket,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    if (action === "entry") {
      if (ticket.status === "emis") {
        const updatedRes = await client.query(
          `UPDATE tickets
           SET status = 'utilise',
               inside_now = TRUE,
               first_entry_at = NOW(),
               first_entry_by_user_id = $2,
               first_entry_by_name = $3,
               updated_at = NOW()
           WHERE id = $1 AND status = 'emis'
           RETURNING id, public_code, participant_name, pass_label, amount_fcfa, currency,
                     status, inside_now, first_entry_at, first_entry_by_name, cancel_reason, cancelled_at`,
          [ticket.id, admin.user_id, admin.display_name]
        );

        const updated = updatedRes.rows[0];
        if (updated) {
          await client.query(
            `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
             VALUES ($1, $2, 'entry', $3, $4, $5)`,
            [updated.id, code, admin.user_id, admin.display_name, note]
          );
          return {
            result: "entry_granted" as const,
            message: "Entrée validée ! Bienvenue à la soirée.",
            ticket: updated,
            allowReentry,
            insideCount: await getInsideCount(),
          };
        }
      }

      // Already used
      await client.query(
        `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
         VALUES ($1, $2, 'denied_already_used', $3, $4, $5)`,
        [ticket.id, code, admin.user_id, admin.display_name, note]
      );
      return {
        result: "already_used" as const,
        message: "Ticket déjà utilisé — double entrée refusée.",
        ticket,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    if (action === "exit") {
      if (ticket.status !== "utilise" || !ticket.inside_now) {
        return {
          result: "not_inside" as const,
          message: "Impossible d'enregistrer une sortie : ce participant n'est pas marqué présent dans la salle.",
          ticket,
          allowReentry,
          insideCount: await getInsideCount(),
        };
      }

      const updatedRes = await client.query(
        `UPDATE tickets
         SET inside_now = FALSE, updated_at = NOW()
         WHERE id = $1
         RETURNING id, public_code, participant_name, pass_label, amount_fcfa, currency,
                   status, inside_now, first_entry_at, first_entry_by_name, cancel_reason, cancelled_at`,
        [ticket.id]
      );
      await client.query(
        `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
         VALUES ($1, $2, 'exit', $3, $4, $5)`,
        [ticket.id, code, admin.user_id, admin.display_name, note]
      );

      return {
        result: "exit_recorded" as const,
        message: "Sortie enregistrée.",
        ticket: updatedRes.rows[0],
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    // reentry
    if (!allowReentry) {
      await client.query(
        `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
         VALUES ($1, $2, 'denied_reentry_disabled', $3, $4, $5)`,
        [ticket.id, code, admin.user_id, admin.display_name, note]
      );
      return {
        result: "reentry_disabled" as const,
        message: "Les retours après sortie sont désactivés dans les paramètres de l'événement.",
        ticket,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    if (ticket.status !== "utilise" || ticket.inside_now) {
      return {
        result: "reentry_not_applicable" as const,
        message:
          ticket.status === "emis"
            ? "Ce ticket n'a pas encore effectué sa première entrée."
            : "Ce participant est déjà marqué présent dans la salle.",
        ticket,
        allowReentry,
        insideCount: await getInsideCount(),
      };
    }

    const updatedRes = await client.query(
      `UPDATE tickets
       SET inside_now = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING id, public_code, participant_name, pass_label, amount_fcfa, currency,
                 status, inside_now, first_entry_at, first_entry_by_name, cancel_reason, cancelled_at`,
      [ticket.id]
    );
    await client.query(
      `INSERT INTO attendance_events (ticket_id, scanned_code, movement, actor_user_id, actor_name, note)
       VALUES ($1, $2, 'reentry', $3, $4, $5)`,
      [ticket.id, code, admin.user_id, admin.display_name, note]
    );

    return {
      result: "reentry_granted" as const,
      message: "Retour en salle validé.",
      ticket: updatedRes.rows[0],
      allowReentry,
      insideCount: await getInsideCount(),
    };
  });

  return Response.json(payload);
}
