import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { getEventSettings } from "@/lib/event-data";
import { verifySameOrigin } from "@/lib/security";

const updateSettingsSchema = z.object({
  title: z.string().trim().min(3).max(120),
  event_date_label: z.string().trim().min(2).max(120),
  event_location: z.string().trim().min(2).max(150),
  default_price_label: z.string().trim().min(2).max(80),
  whatsapp_number: z.string().trim().max(30),
  secondary_contact: z.string().trim().max(160).optional().default(""),
  whatsapp_message: z.string().trim().min(5).max(300),
  sales_open: z.boolean(),
  allow_reentry: z.boolean(),
  ticket_footer_note: z.string().trim().min(3).max(220),
});

export async function GET() {
  const authResult = await requireAdminApi(["organisateur"]);
  if (!authResult.ok) return authResult.response;
  const settings = await getEventSettings();
  return Response.json({ settings });
}

export async function PATCH(request: Request) {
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

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const cleanWhatsapp = d.whatsapp_number.replace(/[^\d]/g, "");

  const res = await query(
    `UPDATE event_settings
     SET title = $1,
         event_date_label = $2,
         event_location = $3,
         default_price_label = $4,
         whatsapp_number = $5,
         secondary_contact = $6,
         whatsapp_message = $7,
         sales_open = $8,
         allow_reentry = $9,
         ticket_footer_note = $10,
         updated_at = NOW()
     WHERE id = 1
     RETURNING *`,
    [
      d.title,
      d.event_date_label,
      d.event_location,
      d.default_price_label,
      cleanWhatsapp,
      d.secondary_contact,
      d.whatsapp_message,
      d.sales_open,
      d.allow_reentry,
      d.ticket_footer_note,
    ]
  );

  return Response.json({ settings: res.rows[0] });
}
