import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { sanitizeCsvCell, verifySameOrigin } from "@/lib/security";

const createFinanceSchema = z.object({
  entryType: z.enum(["income", "expense"]),
  category: z.string().trim().min(2, "Catégorie requise.").max(60),
  amountFcfa: z.number().int().min(1, "Le montant doit être supérieur à 0 FCFA.").max(100_000_000),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format de date attendu : AAAA-MM-JJ.").optional(),
  description: z.string().trim().min(2, "Description requise.").max(250),
});

export async function GET(request: Request) {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");

  const [ticketRevRes, entriesRes] = await Promise.all([
    query<{ ticket_revenue_fcfa: string; ticket_count: string }>(`
      SELECT
        COALESCE(SUM(amount_fcfa), 0)::text AS ticket_revenue_fcfa,
        COUNT(*)::text AS ticket_count
      FROM tickets
      WHERE status != 'annule'
    `),
    query<{
      id: string;
      entry_type: "income" | "expense";
      category: string;
      amount_fcfa: number;
      currency: string;
      entry_date: string;
      description: string;
      status: "active" | "voided";
      void_reason: string | null;
      voided_at: string | null;
      voided_by_name: string | null;
      created_by_name: string;
      created_at: string;
    }>(`
      SELECT *
      FROM finance_entries
      ORDER BY entry_date DESC, created_at DESC
      LIMIT 300
    `),
  ]);

  const ticketRevenueFcfa = Number(ticketRevRes.rows[0]?.ticket_revenue_fcfa ?? 0);
  const ticketCount = Number(ticketRevRes.rows[0]?.ticket_count ?? 0);

  let otherIncomeFcfa = 0;
  let expensesFcfa = 0;
  const expensesByCategory: Record<string, number> = {};

  for (const row of entriesRes.rows) {
    if (row.status !== "active") continue;
    if (row.entry_type === "income") {
      otherIncomeFcfa += row.amount_fcfa;
    } else {
      expensesFcfa += row.amount_fcfa;
      expensesByCategory[row.category] = (expensesByCategory[row.category] ?? 0) + row.amount_fcfa;
    }
  }

  if (format === "csv") {
    const escapeCsv = sanitizeCsvCell;
    const lines = [
      ["Date", "Type", "Catégorie", "Description", "Montant (FCFA)", "Statut", "Auteur", "Motif annulation"].join(";"),
      [
        new Date().toISOString().slice(0, 10),
        "Recette billets",
        "Billetterie",
        `Total tickets confirmés non annulés (${ticketCount})`,
        ticketRevenueFcfa,
        "actif",
        "Calcul automatique",
        "",
      ]
        .map(escapeCsv)
        .join(";"),
      ...entriesRes.rows.map((r) =>
        [
          String(r.entry_date).slice(0, 10),
          r.entry_type === "income" ? "Autre revenu" : "Dépense",
          r.category,
          r.description,
          r.entry_type === "expense" ? -r.amount_fcfa : r.amount_fcfa,
          r.status === "active" ? "actif" : "annulé",
          r.created_by_name,
          r.void_reason ?? "",
        ]
          .map(escapeCsv)
          .join(";")
      ),
    ];

    return new Response("\uFEFF" + lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="finances-aeemt-fss.csv"`,
      },
    });
  }

  return Response.json({
    summary: {
      ticketRevenueFcfa,
      ticketCount,
      otherIncomeFcfa,
      totalIncomeFcfa: ticketRevenueFcfa + otherIncomeFcfa,
      expensesFcfa,
      balanceFcfa: ticketRevenueFcfa + otherIncomeFcfa - expensesFcfa,
      expensesByCategory,
    },
    entries: entriesRes.rows,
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

  const parsed = createFinanceSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const inserted = await query(
    `INSERT INTO finance_entries (
       entry_type, category, amount_fcfa, currency, entry_date, description,
       created_by_user_id, created_by_name
     )
     VALUES ($1, $2, $3, 'FCFA', COALESCE($4::date, CURRENT_DATE), $5, $6, $7)
     RETURNING *`,
    [
      input.entryType,
      input.category,
      input.amountFcfa,
      input.entryDate ?? null,
      input.description,
      admin.user_id,
      admin.display_name,
    ]
  );

  return Response.json({ entry: inserted.rows[0] }, { status: 201 });
}
