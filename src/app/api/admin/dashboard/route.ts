import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET() {
  const authResult = await requireAdminApi();
  if (!authResult.ok) return authResult.response;
  const { admin } = authResult;

  const ticketStatsRes = await query<{
    total_valid: string;
    total_emis: string;
    total_utilise: string;
    total_annule: string;
    inside_now: string;
    ticket_revenue_fcfa: string;
  }>(`
    SELECT
      COUNT(*) FILTER (WHERE status != 'annule')::text AS total_valid,
      COUNT(*) FILTER (WHERE status = 'emis')::text AS total_emis,
      COUNT(*) FILTER (WHERE status = 'utilise')::text AS total_utilise,
      COUNT(*) FILTER (WHERE status = 'annule')::text AS total_annule,
      COUNT(*) FILTER (WHERE inside_now = TRUE AND status != 'annule')::text AS inside_now,
      COALESCE(SUM(amount_fcfa) FILTER (WHERE status != 'annule'), 0)::text AS ticket_revenue_fcfa
    FROM tickets
  `);

  const recentMovementsRes = await query(`
    SELECT
      ae.id,
      ae.scanned_code,
      ae.movement,
      ae.actor_name,
      ae.note,
      ae.created_at,
      t.participant_name,
      t.pass_label
    FROM attendance_events ae
    LEFT JOIN tickets t ON t.id = ae.ticket_id
    ORDER BY ae.created_at DESC
    LIMIT 15
  `);

  const stats = ticketStatsRes.rows[0];
  const basePayload = {
    admin,
    attendance: {
      totalValidTickets: Number(stats?.total_valid ?? 0),
      ticketsNotYetEntered: Number(stats?.total_emis ?? 0),
      ticketsEntered: Number(stats?.total_utilise ?? 0),
      ticketsCancelled: Number(stats?.total_annule ?? 0),
      insideNow: Number(stats?.inside_now ?? 0),
    },
    recentMovements: recentMovementsRes.rows,
  };

  if (admin.role !== "organisateur") {
    return Response.json(basePayload);
  }

  const financeRes = await query<{
    other_income_fcfa: string;
    expenses_fcfa: string;
  }>(`
    SELECT
      COALESCE(SUM(amount_fcfa) FILTER (WHERE entry_type = 'income' AND status = 'active'), 0)::text AS other_income_fcfa,
      COALESCE(SUM(amount_fcfa) FILTER (WHERE entry_type = 'expense' AND status = 'active'), 0)::text AS expenses_fcfa
    FROM finance_entries
  `);

  const byPassRes = await query<{
    pass_label: string;
    count_valid: string;
    revenue_fcfa: string;
  }>(`
    SELECT
      pass_label,
      COUNT(*)::text AS count_valid,
      COALESCE(SUM(amount_fcfa), 0)::text AS revenue_fcfa
    FROM tickets
    WHERE status != 'annule'
    GROUP BY pass_label
    ORDER BY SUM(amount_fcfa) DESC, pass_label ASC
  `);

  const ticketRevenue = Number(stats?.ticket_revenue_fcfa ?? 0);
  const otherIncome = Number(financeRes.rows[0]?.other_income_fcfa ?? 0);
  const expenses = Number(financeRes.rows[0]?.expenses_fcfa ?? 0);

  return Response.json({
    ...basePayload,
    finances: {
      ticketRevenueFcfa: ticketRevenue,
      otherIncomeFcfa: otherIncome,
      totalIncomeFcfa: ticketRevenue + otherIncome,
      expensesFcfa: expenses,
      balanceFcfa: ticketRevenue + otherIncome - expenses,
      byPass: byPassRes.rows.map((r) => ({
        passLabel: r.pass_label,
        count: Number(r.count_valid),
        revenueFcfa: Number(r.revenue_fcfa),
      })),
    },
  });
}
