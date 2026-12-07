-- Migration 001: Schéma initial AEEMT-FSS Soirée d'intégration 2026-2027
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title TEXT NOT NULL DEFAULT 'Soirée d’intégration 2026–2027',
  organization_name TEXT NOT NULL DEFAULT 'AEEMT-FSS',
  promotion_label TEXT NOT NULL DEFAULT 'PROMOTION 2026–2027',
  tagline TEXT NOT NULL DEFAULT 'AEEMT-FSS : une communauté, une famille, une histoire à écrire ensemble',
  event_date_label TEXT NOT NULL DEFAULT 'Dimanche 27 déc. 2026 · 14h00',
  event_location TEXT NOT NULL DEFAULT 'Maison du bien-être, Djidjolé',
  default_price_label TEXT NOT NULL DEFAULT 'Dès 5 000 FCFA',
  whatsapp_number TEXT NOT NULL DEFAULT '22870859775',
  secondary_contact TEXT NOT NULL DEFAULT '78 15 72 10 · 93 80 29 28 · 90 62 05 22 · 96 50 65 30',
  whatsapp_message TEXT NOT NULL DEFAULT 'Bonjour, je souhaite réserver un pass pour la soirée d’intégration AEEMT-FSS 2026–2027.',
  sales_open BOOLEAN NOT NULL DEFAULT TRUE,
  allow_reentry BOOLEAN NOT NULL DEFAULT TRUE,
  ticket_footer_note TEXT NOT NULL DEFAULT 'Présentez ce ticket (PDF ou imprimé) à l’entrée. Valable pour une seule personne.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO event_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS admin_profiles (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('organisateur', 'controle')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_invitations (
  email TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('organisateur', 'controle')),
  invited_by_user_id TEXT,
  invited_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pass_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  price_fcfa INTEGER NOT NULL CHECK (price_fcfa >= 0),
  currency TEXT NOT NULL DEFAULT 'FCFA',
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO pass_types (name, description, price_fcfa, sort_order) VALUES
  ('Licence', 'Pass étudiant cycle Licence', 5000, 1),
  ('Master', 'Pass étudiant cycle Master', 7000, 2),
  ('Doctorat', 'Pass étudiant cycle Doctorat', 9000, 3),
  ('Interne / Docteur', 'Pass Interne ou Docteur', 10000, 4),
  ('Invités externes', 'Pass invité externe', 10000, 5),
  ('Couple marié', 'Pass pour couple marié', 19000, 6)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT NOT NULL UNIQUE,
  participant_name TEXT NOT NULL,
  participant_contact TEXT NOT NULL DEFAULT '',
  pass_type_id UUID REFERENCES pass_types(id) ON DELETE SET NULL,
  pass_label TEXT NOT NULL,
  amount_fcfa INTEGER NOT NULL CHECK (amount_fcfa >= 0),
  currency TEXT NOT NULL DEFAULT 'FCFA',
  payment_confirmed BOOLEAN NOT NULL DEFAULT TRUE CHECK (payment_confirmed = TRUE),
  payment_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'emis' CHECK (status IN ('emis', 'utilise', 'annule')),
  inside_now BOOLEAN NOT NULL DEFAULT FALSE,
  first_entry_at TIMESTAMPTZ,
  first_entry_by_user_id TEXT,
  first_entry_by_name TEXT,
  issued_by_user_id TEXT NOT NULL,
  issued_by_name TEXT NOT NULL,
  cancel_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  cancelled_by_user_id TEXT,
  cancelled_by_name TEXT,
  notes TEXT NOT NULL DEFAULT '',
  pdf_template_version SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_inside_now ON tickets(inside_now) WHERE inside_now = TRUE;
CREATE INDEX IF NOT EXISTS idx_tickets_participant_lower ON tickets(LOWER(participant_name));
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC);

CREATE TABLE IF NOT EXISTS ticket_events (
  id BIGSERIAL PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('issued', 'cancelled', 'corrected', 'pdf_downloaded')),
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_events_ticket_id ON ticket_events(ticket_id, created_at DESC);

CREATE TABLE IF NOT EXISTS attendance_events (
  id BIGSERIAL PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE SET NULL,
  scanned_code TEXT NOT NULL,
  movement TEXT NOT NULL CHECK (
    movement IN (
      'entry',
      'exit',
      'reentry',
      'denied_already_used',
      'denied_cancelled',
      'denied_invalid',
      'denied_reentry_disabled'
    )
  ),
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_events_ticket_id ON attendance_events(ticket_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_events_created_at ON attendance_events(created_at DESC);

CREATE TABLE IF NOT EXISTS finance_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('income', 'expense')),
  category TEXT NOT NULL,
  amount_fcfa INTEGER NOT NULL CHECK (amount_fcfa > 0),
  currency TEXT NOT NULL DEFAULT 'FCFA',
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'voided')),
  void_reason TEXT,
  voided_at TIMESTAMPTZ,
  voided_by_user_id TEXT,
  voided_by_name TEXT,
  created_by_user_id TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_entries_status_date ON finance_entries(status, entry_date DESC);
