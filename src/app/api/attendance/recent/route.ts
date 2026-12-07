import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET() {
  const authResult = await requireAdminApi(["organisateur", "controle"]);
  if (!authResult.ok) return authResult.response;

  const [countsRes, eventsRes] = await Promise.all([
    query<{
      inside_now: string;
      total_used: string;
      total_valid: string;
    }>(`
      SELECT
        COUNT(*) FILTER (WHERE inside_now = TRUE AND status != 'annule')::text AS inside_now,
        COUNT(*) FILTER (WHERE status = 'utilise')::text AS total_used,
        COUNT(*) FILTER (WHERE status != 'annule')::text AS total_valid
      FROM tickets
    `),
    query(`
      SELECT
        ae.id,
        ae.scanned_code,
        ae.movement,
        ae.actor_name,
        ae.note,
        ae.created_at,
        t.participant_name,
        t.pass_label,
        t.inside_now
      FROM attendance_events ae
      LEFT JOIN tickets t ON t.id = ae.ticket_id
      ORDER BY ae.created_at DESC
      LIMIT 30
    `),
  ]);

  return Response.json({
    insideCount: Number(countsRes.rows[0]?.inside_now ?? 0),
    totalUsed: Number(countsRes.rows[0]?.total_used ?? 0),
    totalValid: Number(countsRes.rows[0]?.total_valid ?? 0),
    events: eventsRes.rows,
  });
}
