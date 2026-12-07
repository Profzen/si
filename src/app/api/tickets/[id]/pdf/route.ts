import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { getEventSettings } from "@/lib/event-data";
import { generateTicketPdfBuffer } from "@/lib/pdf-ticket";
import { isValidUuid } from "@/lib/security";
import { formatDateTimeLome } from "@/lib/ticket-code";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json({ error: "Identifiant de ticket invalide." }, { status: 400 });
  }

  const ticketRes = await query<{
    id: string;
    public_code: string;
    participant_name: string;
    pass_label: string;
    amount_fcfa: number;
    currency: string;
    status: "emis" | "utilise" | "annule";
    created_at: string;
  }>(`SELECT id, public_code, participant_name, pass_label, amount_fcfa, currency, status, created_at FROM tickets WHERE id = $1`, [id]);

  const ticket = ticketRes.rows[0];
  if (!ticket) {
    return Response.json({ error: "Ticket introuvable." }, { status: 404 });
  }

  const settings = await getEventSettings();
  const pdfBytes = await generateTicketPdfBuffer({
    publicCode: ticket.public_code,
    participantName: ticket.participant_name,
    passLabel: ticket.pass_label,
    amountFcfa: ticket.amount_fcfa,
    currency: ticket.currency,
    status: ticket.status,
    issuedAt: formatDateTimeLome(ticket.created_at),
    eventTitle: settings.title,
    organizationName: settings.organization_name,
    promotionLabel: settings.promotion_label,
    tagline: settings.tagline,
    eventDateLabel: settings.event_date_label,
    eventLocation: settings.event_location,
    footerNote: settings.ticket_footer_note,
  });

  await query(
    `INSERT INTO ticket_events (ticket_id, event_type, actor_user_id, actor_name, details)
     VALUES ($1, 'pdf_downloaded', $2, $3, $4::jsonb)`,
    [ticket.id, admin.user_id, admin.display_name, JSON.stringify({ publicCode: ticket.public_code })]
  );

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ticket-${ticket.public_code}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
