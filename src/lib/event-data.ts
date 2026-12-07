import { query } from "@/lib/db";

export interface EventSettings {
  id: number;
  title: string;
  organization_name: string;
  promotion_label: string;
  tagline: string;
  event_date_label: string;
  event_location: string;
  default_price_label: string;
  whatsapp_number: string;
  secondary_contact: string;
  whatsapp_message: string;
  sales_open: boolean;
  allow_reentry: boolean;
  ticket_footer_note: string;
}

export interface PassType {
  id: string;
  name: string;
  description: string;
  price_fcfa: number;
  currency: string;
  capacity: number | null;
  active: boolean;
  sort_order: number;
  sold_count?: number;
}

export const FALLBACK_EVENT_SETTINGS: EventSettings = {
  id: 1,
  title: "Soirée d’intégration 2026–2027",
  organization_name: "AEEMT-FSS",
  promotion_label: "PROMOTION 2026–2027",
  tagline: "AEEMT-FSS : une communauté, une famille, une histoire à écrire ensemble",
  event_date_label: "Dimanche 27 déc. 2026 · 14h00",
  event_location: "Maison du bien-être, Djidjolé",
  default_price_label: "Dès 5 000 FCFA",
  whatsapp_number: "22870859775",
  secondary_contact: "78 15 72 10 · 93 80 29 28 · 90 62 05 22 · 96 50 65 30",
  whatsapp_message:
    "Bonjour, je souhaite réserver un pass pour la soirée d’intégration AEEMT-FSS 2026–2027.",
  sales_open: true,
  allow_reentry: true,
  ticket_footer_note:
    "Présentez ce ticket (PDF ou imprimé) à l’entrée. Valable pour une seule personne.",
};

export async function getEventSettings(): Promise<EventSettings> {
  try {
    const res = await query<EventSettings>(`SELECT * FROM event_settings WHERE id = 1`);
    return res.rows[0] ?? FALLBACK_EVENT_SETTINGS;
  } catch {
    return FALLBACK_EVENT_SETTINGS;
  }
}

export async function getActivePassTypes(): Promise<PassType[]> {
  try {
    const res = await query<PassType>(
      `SELECT id, name, description, price_fcfa, currency, capacity, active, sort_order
       FROM pass_types
       WHERE active = TRUE
       ORDER BY sort_order ASC, price_fcfa ASC, name ASC`
    );
    return res.rows;
  } catch {
    return [];
  }
}
