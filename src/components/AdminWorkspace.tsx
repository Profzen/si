"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Ticket,
  QrCode,
  Wallet,
  Settings,
  LogOut,
  Download,
  Plus,
  Ban,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import type { AdminProfile } from "@/lib/auth/guards";
import { QrScannerPanel } from "@/components/QrScannerPanel";

type TabId = "overview" | "tickets" | "controle" | "finances" | "settings";

interface DashboardData {
  attendance: {
    totalValidTickets: number;
    ticketsNotYetEntered: number;
    ticketsEntered: number;
    ticketsCancelled: number;
    insideNow: number;
  };
  finances?: {
    ticketRevenueFcfa: number;
    otherIncomeFcfa: number;
    totalIncomeFcfa: number;
    expensesFcfa: number;
    balanceFcfa: number;
    byPass: Array<{ passLabel: string; count: number; revenueFcfa: number }>;
  };
}

interface TicketRow {
  id: string;
  public_code: string;
  participant_name: string;
  participant_contact: string;
  pass_type_id: string | null;
  pass_label: string;
  amount_fcfa: number;
  currency: string;
  status: "emis" | "utilise" | "annule";
  inside_now: boolean;
  first_entry_at: string | null;
  issued_by_name: string;
  cancel_reason: string | null;
  notes: string;
  created_at: string;
}

interface PassTypeRow {
  id: string;
  name: string;
  description: string;
  price_fcfa: number;
  capacity: number | null;
  active: boolean;
  sort_order: number;
  sold_count?: number;
}

interface FinanceRow {
  id: string;
  entry_type: "income" | "expense";
  category: string;
  amount_fcfa: number;
  entry_date: string;
  description: string;
  status: "active" | "voided";
  void_reason: string | null;
  created_by_name: string;
}

interface EventSettingsRow {
  title: string;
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

interface AdminRow {
  user_id: string;
  email: string;
  display_name: string;
  role: "organisateur" | "controle";
  active: boolean;
}

interface InvitationRow {
  email: string;
  role: "organisateur" | "controle";
  invited_by_name: string | null;
  created_at: string;
}

function fmtFcfa(n: number) {
  return `${new Intl.NumberFormat("fr-FR").format(n)} FCFA`;
}

function fmtDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function AdminWorkspace({ admin, portalBase }: { admin: AdminProfile; portalBase: string }) {
  const router = useRouter();
  const isOrganisateur = admin.role === "organisateur";
  const [tab, setTab] = useState<TabId>(isOrganisateur ? "overview" : "controle");

  // Data state
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [passTypes, setPassTypes] = useState<PassTypeRow[]>([]);
  const [finances, setFinances] = useState<{
    summary: {
      ticketRevenueFcfa: number;
      ticketCount: number;
      otherIncomeFcfa: number;
      totalIncomeFcfa: number;
      expensesFcfa: number;
      balanceFcfa: number;
    };
    entries: FinanceRow[];
  } | null>(null);
  const [settings, setSettings] = useState<EventSettingsRow | null>(null);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);

  // Feedback
  const [banner, setBanner] = useState<{ type: "success" | "error" | "warning"; text: string } | null>(null);

  // Ticket filters & creation form
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("");
  const [newName, setNewName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newPassId, setNewPassId] = useState("");
  const [newAmount, setNewAmount] = useState("5000");
  const [newNotes, setNewNotes] = useState("");
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Ticket edit state
  const [editingTicket, setEditingTicket] = useState<TicketRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editPassId, setEditPassId] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Finance form
  const [finType, setFinType] = useState<"expense" | "income">("expense");
  const [finCategory, setFinCategory] = useState("Salle & logistique");
  const [finAmount, setFinAmount] = useState("");
  const [finDate, setFinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [finDesc, setFinDesc] = useState("");
  const [submittingFin, setSubmittingFin] = useState(false);

  // New pass form
  const [passName, setPassName] = useState("");
  const [passPrice, setPassPrice] = useState("");
  const [passCap, setPassCap] = useState("");

  // Invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"organisateur" | "controle">("controle");

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
    if (res.ok) setDashboard(await res.json());
  }, []);

  const loadTickets = useCallback(async () => {
    if (!isOrganisateur) return;
    const params = new URLSearchParams();
    if (ticketSearch.trim()) params.set("q", ticketSearch.trim());
    if (ticketStatusFilter) params.set("status", ticketStatusFilter);
    const res = await fetch(`/api/tickets?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets ?? []);
    }
  }, [isOrganisateur, ticketSearch, ticketStatusFilter]);

  const loadPassTypes = useCallback(async () => {
    if (!isOrganisateur) return;
    const res = await fetch("/api/pass-types", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const rows: PassTypeRow[] = data.passTypes ?? [];
      setPassTypes(rows);
      if (!newPassId && rows[0]) {
        setNewPassId(rows[0].id);
        setNewAmount(String(rows[0].price_fcfa));
      }
    }
  }, [isOrganisateur, newPassId]);

  const loadFinances = useCallback(async () => {
    if (!isOrganisateur) return;
    const res = await fetch("/api/finances", { cache: "no-store" });
    if (res.ok) setFinances(await res.json());
  }, [isOrganisateur]);

  const loadSettingsAndTeam = useCallback(async () => {
    if (!isOrganisateur) return;
    const [sRes, aRes] = await Promise.all([
      fetch("/api/settings", { cache: "no-store" }),
      fetch("/api/admins", { cache: "no-store" }),
    ]);
    if (sRes.ok) setSettings((await sRes.json()).settings);
    if (aRes.ok) {
      const data = await aRes.json();
      setAdmins(data.admins ?? []);
      setInvitations(data.invitations ?? []);
    }
  }, [isOrganisateur]);

  useEffect(() => {
    void loadDashboard();
    if (isOrganisateur) {
      void loadPassTypes();
      void loadTickets();
      void loadFinances();
      void loadSettingsAndTeam();
    }
  }, [isOrganisateur, loadDashboard, loadPassTypes, loadTickets, loadFinances, loadSettingsAndTeam]);

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push(`${portalBase}/connexion`);
    router.refresh();
  };

  const handleSelectPass = (id: string) => {
    setNewPassId(id);
    const found = passTypes.find((p) => p.id === id);
    if (found) setNewAmount(String(found.price_fcfa));
  };

  const handleIssueTicket = async (e: React.FormEvent, allowDuplicateName = false) => {
    e.preventDefault();
    setBanner(null);
    setDuplicateWarning("");
    setSubmittingTicket(true);
    try {
      const selected = passTypes.find((p) => p.id === newPassId);
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: newName,
          participantContact: newContact,
          passTypeId: newPassId || null,
          passLabel: selected?.name,
          amountFcfa: Number(newAmount),
          paymentConfirmed,
          notes: newNotes,
          allowDuplicateName,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === "DUPLICATE_PARTICIPANT") {
        setDuplicateWarning(data.error);
        setSubmittingTicket(false);
        return;
      }
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Erreur lors de l'émission du ticket." });
        setSubmittingTicket(false);
        return;
      }
      setBanner({
        type: "success",
        text: `Ticket ${data.ticket.public_code} émis pour ${data.ticket.participant_name} ! Vous pouvez télécharger le PDF ci-dessous.`,
      });
      setNewName("");
      setNewContact("");
      setNewNotes("");
      setPaymentConfirmed(false);
      await Promise.all([loadTickets(), loadDashboard(), loadFinances()]);
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleCancelTicket = async (ticket: TicketRow) => {
    const reason = window.prompt(`Motif d'annulation du ticket ${ticket.public_code} (${ticket.participant_name}) :`);
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason: reason.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Annulation impossible." });
      return;
    }
    setBanner({ type: "success", text: `Ticket ${ticket.public_code} annulé.` });
    await Promise.all([loadTickets(), loadDashboard(), loadFinances(), loadPassTypes()]);
  };

  const startEditTicket = (ticket: TicketRow) => {
    setEditingTicket(ticket);
    setEditName(ticket.participant_name);
    setEditContact(ticket.participant_contact || "");
    const matchedPass =
      passTypes.find((p) => p.id === ticket.pass_type_id) ??
      passTypes.find((p) => p.name === ticket.pass_label);
    setEditPassId(matchedPass?.id ?? "");
    setEditAmount(String(ticket.amount_fcfa));
    setEditNotes(ticket.notes || "");
    setBanner(null);
  };

  const handleEditPassChange = (id: string) => {
    setEditPassId(id);
    const found = passTypes.find((p) => p.id === id);
    if (found) setEditAmount(String(found.price_fcfa));
  };

  const handleSaveTicketEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    setSavingEdit(true);
    setBanner(null);
    try {
      const selectedPass = passTypes.find((p) => p.id === editPassId);
      const res = await fetch(`/api/tickets/${editingTicket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "correct",
          participantName: editName,
          participantContact: editContact,
          passTypeId: editPassId || null,
          passLabel: selectedPass?.name ?? editingTicket.pass_label,
          amountFcfa: Number(editAmount),
          notes: editNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Modification impossible." });
        return;
      }
      setEditingTicket(null);
      setBanner({
        type: "success",
        text: `Ticket ${data.ticket.public_code} mis à jour ! Le tableau de bord et le PDF reflètent déjà les nouvelles informations.`,
      });
      await Promise.all([loadTickets(), loadDashboard(), loadFinances(), loadPassTypes()]);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTicket = async (ticket: TicketRow) => {
    const confirmed = window.confirm(
      `Supprimer définitivement le ticket ${ticket.public_code} (${ticket.participant_name} · ${fmtFcfa(ticket.amount_fcfa)}) ?\n\nCette action est irréversible et mettra immédiatement à jour les chiffres du tableau de bord.`
    );
    if (!confirmed) return;
    setBanner(null);
    const res = await fetch(`/api/tickets/${ticket.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Suppression impossible." });
      return;
    }
    if (editingTicket?.id === ticket.id) setEditingTicket(null);
    setBanner({
      type: "success",
      text: `Ticket ${ticket.public_code} (${ticket.participant_name}) supprimé et compteurs actualisés.`,
    });
    await Promise.all([loadTickets(), loadDashboard(), loadFinances(), loadPassTypes()]);
  };

  const handleAddFinance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setSubmittingFin(true);
    try {
      const res = await fetch("/api/finances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType: finType,
          category: finCategory,
          amountFcfa: Number(finAmount),
          entryDate: finDate,
          description: finDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Impossible d'enregistrer l'écriture." });
        return;
      }
      setBanner({ type: "success", text: "Écriture financière enregistrée." });
      setFinAmount("");
      setFinDesc("");
      await Promise.all([loadFinances(), loadDashboard()]);
    } finally {
      setSubmittingFin(false);
    }
  };

  const handleVoidFinance = async (entry: FinanceRow) => {
    const reason = window.prompt(`Motif d'annulation de l'écriture « ${entry.description} » :`);
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch(`/api/finances/${entry.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voidReason: reason.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Annulation impossible." });
      return;
    }
    setBanner({ type: "success", text: "Écriture financière marquée comme annulée (historique conservé)." });
    await Promise.all([loadFinances(), loadDashboard()]);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBanner(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Erreur lors de l'enregistrement." });
      return;
    }
    setSettings(data.settings);
    setBanner({ type: "success", text: "Paramètres de la soirée enregistrés et publiés sur la vitrine." });
  };

  const handleCreatePass = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/pass-types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: passName,
        priceFcfa: Number(passPrice),
        capacity: passCap ? Number(passCap) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Impossible d'ajouter le pass." });
      return;
    }
    setPassName("");
    setPassPrice("");
    setPassCap("");
    setBanner({ type: "success", text: `Pass « ${data.passType.name} » ajouté.` });
    await loadPassTypes();
  };

  const handleTogglePassActive = async (pt: PassTypeRow) => {
    await fetch(`/api/pass-types/${pt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !pt.active }),
    });
    await loadPassTypes();
  };

  const handleInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Invitation impossible." });
      return;
    }
    setInviteEmail("");
    setBanner({
      type: "success",
      text: `Invitation enregistrée pour ${data.invitation.email} (${data.invitation.role}). Cette personne peut maintenant créer son compte sur ${portalBase}/inscription.`,
    });
    await loadSettingsAndTeam();
  };

  const handleUpdateAdmin = async (row: AdminRow, patch: { role?: "organisateur" | "controle"; active?: boolean }) => {
    const res = await fetch(`/api/admins/${row.user_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Modification impossible." });
      return;
    }
    await loadSettingsAndTeam();
  };

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <Link className="brand" href={portalBase}>
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="brand-name">
              AEEMT<span>·</span>FSS<small>ESPACE ADMINISTRATION</small>
            </span>
          </Link>

          <div className="admin-user-bar">
            <span className={`role-badge ${admin.role === "controle" ? "role-controle" : ""}`}>
              {admin.role === "organisateur" ? "Organisateur" : "Contrôle"}
            </span>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>{admin.display_name}</span>
            <Link href="/" className="btn btn-outline btn-sm">
              <ExternalLink size={14} /> Site public
            </Link>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleSignOut}>
              <LogOut size={14} /> Déconnexion
            </button>
          </div>
        </div>

        <nav className="admin-tabs" aria-label="Navigation administration">
          <button
            type="button"
            className={`admin-tab ${tab === "overview" ? "is-active" : ""}`}
            onClick={() => setTab("overview")}
          >
            <LayoutDashboard size={15} /> Vue d’ensemble
          </button>
          {isOrganisateur && (
            <button
              type="button"
              className={`admin-tab ${tab === "tickets" ? "is-active" : ""}`}
              onClick={() => setTab("tickets")}
            >
              <Ticket size={15} /> Tickets ({dashboard?.attendance.totalValidTickets ?? 0})
            </button>
          )}
          <button
            type="button"
            className={`admin-tab ${tab === "controle" ? "is-active" : ""}`}
            onClick={() => setTab("controle")}
          >
            <QrCode size={15} /> Contrôle Jour J
          </button>
          {isOrganisateur && (
            <>
              <button
                type="button"
                className={`admin-tab ${tab === "finances" ? "is-active" : ""}`}
                onClick={() => setTab("finances")}
              >
                <Wallet size={15} /> Finances
              </button>
              <button
                type="button"
                className={`admin-tab ${tab === "settings" ? "is-active" : ""}`}
                onClick={() => setTab("settings")}
              >
                <Settings size={15} /> Paramètres &amp; Équipe
              </button>
            </>
          )}
        </nav>
      </header>

      <main className="admin-main">
        {banner && (
          <div className={`alert alert-${banner.type}`} role="status">
            {banner.text}
          </div>
        )}

        {/* ================= OVERVIEW TAB ================= */}
        {tab === "overview" && (
          <div>
            <div className="kpi-grid">
              <div className="kpi-card kpi-accent">
                <div className="kpi-label">Présents en salle</div>
                <div className="kpi-value">{dashboard?.attendance.insideNow ?? 0}</div>
                <div className="kpi-sub" style={{ color: "#c2c8d1" }}>
                  Entrées validées : {dashboard?.attendance.ticketsEntered ?? 0}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Tickets actifs émis</div>
                <div className="kpi-value">{dashboard?.attendance.totalValidTickets ?? 0}</div>
                <div className="kpi-sub">
                  En attente : {dashboard?.attendance.ticketsNotYetEntered ?? 0} · Annulés : {dashboard?.attendance.ticketsCancelled ?? 0}
                </div>
              </div>
              {isOrganisateur && dashboard?.finances && (
                <>
                  <div className="kpi-card">
                    <div className="kpi-label">Recettes billets confirmées</div>
                    <div className="kpi-value">{fmtFcfa(dashboard.finances.ticketRevenueFcfa)}</div>
                    <div className="kpi-sub">Autres revenus : {fmtFcfa(dashboard.finances.otherIncomeFcfa)}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Dépenses &amp; Solde</div>
                    <div className="kpi-value">{fmtFcfa(dashboard.finances.balanceFcfa)}</div>
                    <div className="kpi-sub">Dépenses : {fmtFcfa(dashboard.finances.expensesFcfa)}</div>
                  </div>
                </>
              )}
            </div>

            {isOrganisateur && dashboard?.finances && (
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Répartition par catégorie de pass</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadDashboard()}>
                    <RefreshCw size={14} /> Actualiser
                  </button>
                </div>
                {dashboard.finances.byPass.length === 0 ? (
                  <p style={{ color: "var(--muted)", margin: 0 }}>Aucun ticket émis pour le moment.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Catégorie</th>
                          <th>Tickets actifs</th>
                          <th>Montant confirmé</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.finances.byPass.map((row) => (
                          <tr key={row.passLabel}>
                            <td><strong>{row.passLabel}</strong></td>
                            <td>{row.count}</td>
                            <td><strong>{fmtFcfa(row.revenueFcfa)}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TICKETS TAB ================= */}
        {tab === "tickets" && isOrganisateur && (
          <div>
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Émettre un ticket (paiement confirmé)</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
                    N’émettez un ticket qu’après vérification manuelle du paiement WhatsApp.
                  </p>
                </div>
              </div>

              <form onSubmit={(e) => void handleIssueTicket(e, false)}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="t-name">Nom complet du participant *</label>
                    <input
                      id="t-name"
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Ex. Kofi Mensah"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="t-contact">Contact WhatsApp / Tél. (facultatif)</label>
                    <input
                      id="t-contact"
                      type="text"
                      value={newContact}
                      onChange={(e) => setNewContact(e.target.value)}
                      placeholder="Ex. 93 00 00 00"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="t-pass">Catégorie de pass *</label>
                    <select id="t-pass" value={newPassId} onChange={(e) => handleSelectPass(e.target.value)} required>
                      {passTypes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {fmtFcfa(p.price_fcfa)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="t-amount">Montant reçu (FCFA) *</label>
                    <input
                      id="t-amount"
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="t-notes">Note interne (facultatif)</label>
                  <input
                    id="t-notes"
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Ex. Payé via Flooz / TMoney / Espèces"
                  />
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={paymentConfirmed}
                    onChange={(e) => setPaymentConfirmed(e.target.checked)}
                    required
                  />
                  <span>
                    <strong>Je confirme que le paiement a été vérifié manuellement</strong> avant l’émission de ce ticket.
                  </span>
                </label>

                {duplicateWarning && (
                  <div className="alert alert-warning">
                    <p style={{ margin: "0 0 10px" }}>{duplicateWarning}</p>
                    <button
                      type="button"
                      className="btn btn-dark btn-sm"
                      disabled={submittingTicket}
                      onClick={(e) => void handleIssueTicket(e, true)}
                    >
                      Confirmer l’émission d’un second pass
                    </button>
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={submittingTicket || !paymentConfirmed}>
                  <Plus size={16} /> {submittingTicket ? "Émission..." : "Émettre le ticket & générer le code"}
                </button>
              </form>
            </div>

            {editingTicket && (
              <div className="panel" style={{ borderColor: "var(--coral)", background: "#fffaf5" }}>
                <div className="panel-header">
                  <div>
                    <h3 className="panel-title">
                      Modifier le ticket <span className="code-mono">{editingTicket.public_code}</span>
                    </h3>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>
                      Les totaux du tableau de bord, des finances et le PDF téléchargeable se mettent à jour automatiquement.
                    </p>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingTicket(null)}>
                    <X size={14} /> Fermer
                  </button>
                </div>

                <form onSubmit={(e) => void handleSaveTicketEdit(e)}>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="edit-name">Nom du participant *</label>
                      <input
                        id="edit-name"
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="edit-contact">Contact (facultatif)</label>
                      <input
                        id="edit-contact"
                        type="text"
                        value={editContact}
                        onChange={(e) => setEditContact(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="edit-pass">Catégorie de pass</label>
                      <select
                        id="edit-pass"
                        value={editPassId}
                        onChange={(e) => handleEditPassChange(e.target.value)}
                      >
                        {passTypes.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {fmtFcfa(p.price_fcfa)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="edit-amount">Montant confirmé (FCFA) *</label>
                      <input
                        id="edit-amount"
                        type="number"
                        min={0}
                        step={500}
                        required
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="edit-notes">Note interne</label>
                    <input
                      id="edit-notes"
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                      {savingEdit ? "Enregistrement..." : "Enregistrer les modifications"}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setEditingTicket(null)}>
                      Annuler
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Liste des tickets ({tickets.length})</h2>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="search"
                    placeholder="Rechercher nom, code, tél..."
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    style={{ padding: "8px 12px", borderRadius: 10, border: "1.5px solid #ddd4cb", fontSize: 13.5 }}
                  />
                  <select
                    value={ticketStatusFilter}
                    onChange={(e) => setTicketStatusFilter(e.target.value)}
                    style={{ padding: "8px 12px", borderRadius: 10, border: "1.5px solid #ddd4cb", fontSize: 13.5 }}
                  >
                    <option value="">Tous les statuts</option>
                    <option value="emis">Émis (non entrés)</option>
                    <option value="utilise">Utilisés</option>
                    <option value="annule">Annulés</option>
                  </select>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadTickets()}>
                    Filtrer
                  </button>
                </div>
              </div>

              {tickets.length === 0 ? (
                <p style={{ color: "var(--muted)", margin: 0 }}>Aucun ticket trouvé.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Participant</th>
                        <th>Pass</th>
                        <th>Montant</th>
                        <th>Statut</th>
                        <th>Émis par / Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.map((t) => (
                        <tr key={t.id}>
                          <td className="code-mono">{t.public_code}</td>
                          <td>
                            <strong>{t.participant_name}</strong>
                            {t.participant_contact && (
                              <div style={{ fontSize: 12, color: "var(--muted)" }}>{t.participant_contact}</div>
                            )}
                          </td>
                          <td>{t.pass_label}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{fmtFcfa(t.amount_fcfa)}</td>
                          <td>
                            <span className={`status-pill status-${t.status}`}>
                              {t.status === "emis"
                                ? "Émis"
                                : t.status === "utilise"
                                  ? t.inside_now
                                    ? "En salle"
                                    : "Sorti"
                                  : "Annulé"}
                            </span>
                            {t.cancel_reason && (
                              <div style={{ fontSize: 11.5, color: "#b42318", marginTop: 3 }}>{t.cancel_reason}</div>
                            )}
                          </td>
                          <td style={{ fontSize: 12.5, color: "var(--muted)" }}>
                            {t.issued_by_name}
                            <div>{fmtDateTime(t.created_at)}</div>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <a
                                href={`/api/tickets/${t.id}/pdf`}
                                className="btn btn-dark btn-sm"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download size={13} /> PDF
                              </a>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => startEditTicket(t)}
                              >
                                <Pencil size={13} /> Modifier
                              </button>
                              {t.status !== "annule" && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => void handleCancelTicket(t)}
                                >
                                  <Ban size={13} /> Annuler
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => void handleDeleteTicket(t)}
                              >
                                <Trash2 size={13} /> Supprimer
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= CONTROLE TAB ================= */}
        {tab === "controle" && (
          <div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
              <Link href={`${portalBase}/controle`} className="btn btn-outline btn-sm">
                <QrCode size={14} /> Ouvrir la vue plein écran mobile
              </Link>
            </div>
            <QrScannerPanel onStatsChange={() => void loadDashboard()} />
          </div>
        )}

        {/* ================= FINANCES TAB ================= */}
        {tab === "finances" && isOrganisateur && (
          <div>
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Recettes billets (auto)</div>
                <div className="kpi-value">{fmtFcfa(finances?.summary.ticketRevenueFcfa ?? 0)}</div>
                <div className="kpi-sub">{finances?.summary.ticketCount ?? 0} tickets confirmés non annulés</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Autres revenus</div>
                <div className="kpi-value">{fmtFcfa(finances?.summary.otherIncomeFcfa ?? 0)}</div>
                <div className="kpi-sub">Sponsors, cotisations, dons...</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Total dépenses</div>
                <div className="kpi-value">{fmtFcfa(finances?.summary.expensesFcfa ?? 0)}</div>
                <div className="kpi-sub">Écritures actives uniquement</div>
              </div>
              <div className="kpi-card kpi-accent">
                <div className="kpi-label">Solde net</div>
                <div className="kpi-value">{fmtFcfa(finances?.summary.balanceFcfa ?? 0)}</div>
                <div className="kpi-sub" style={{ color: "#c2c8d1" }}>
                  Total revenus : {fmtFcfa(finances?.summary.totalIncomeFcfa ?? 0)}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Enregistrer une dépense ou un autre revenu</h2>
                <a href="/api/finances?format=csv" className="btn btn-outline btn-sm">
                  <Download size={14} /> Exporter CSV
                </a>
              </div>

              <form onSubmit={(e) => void handleAddFinance(e)}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="f-type">Type d’écriture</label>
                    <select id="f-type" value={finType} onChange={(e) => setFinType(e.target.value as "expense" | "income")}>
                      <option value="expense">Dépense</option>
                      <option value="income">Autre revenu (hors tickets)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="f-cat">Catégorie</label>
                    <input
                      id="f-cat"
                      type="text"
                      required
                      value={finCategory}
                      onChange={(e) => setFinCategory(e.target.value)}
                      placeholder="Ex. Restauration, Sonorisation, Sponsor"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="f-amt">Montant (FCFA)</label>
                    <input
                      id="f-amt"
                      type="number"
                      min={1}
                      required
                      value={finAmount}
                      onChange={(e) => setFinAmount(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="f-date">Date</label>
                    <input id="f-date" type="date" required value={finDate} onChange={(e) => setFinDate(e.target.value)} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="f-desc">Description *</label>
                  <input
                    id="f-desc"
                    type="text"
                    required
                    value={finDesc}
                    onChange={(e) => setFinDesc(e.target.value)}
                    placeholder="Ex. Acompte location Maison du bien-être"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={submittingFin}>
                  <Plus size={15} /> {submittingFin ? "Enregistrement..." : "Ajouter l’écriture"}
                </button>
              </form>
            </div>

            <div className="panel">
              <h3 className="panel-title" style={{ marginBottom: 14 }}>Journal financier (hors billets)</h3>
              {!finances || finances.entries.length === 0 ? (
                <p style={{ color: "var(--muted)", margin: 0 }}>Aucune dépense ou recette annexe enregistrée.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Catégorie</th>
                        <th>Description</th>
                        <th>Montant</th>
                        <th>Auteur / Statut</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {finances.entries.map((row) => (
                        <tr key={row.id} style={row.status === "voided" ? { opacity: 0.55 } : undefined}>
                          <td style={{ whiteSpace: "nowrap" }}>{String(row.entry_date).slice(0, 10)}</td>
                          <td>{row.entry_type === "expense" ? "Dépense" : "Autre revenu"}</td>
                          <td>{row.category}</td>
                          <td>
                            {row.description}
                            {row.void_reason && (
                              <div style={{ fontSize: 11.5, color: "#b42318" }}>Annulé : {row.void_reason}</div>
                            )}
                          </td>
                          <td style={{ fontWeight: 700, whiteSpace: "nowrap", color: row.entry_type === "expense" ? "#b42318" : "#067647" }}>
                            {row.entry_type === "expense" ? "-" : "+"}
                            {fmtFcfa(row.amount_fcfa)}
                          </td>
                          <td style={{ fontSize: 12.5 }}>{row.created_by_name}</td>
                          <td>
                            {row.status === "active" ? (
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleVoidFinance(row)}>
                                Annuler
                              </button>
                            ) : (
                              <span className="status-pill status-annule">Annulé</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= SETTINGS & TEAM TAB ================= */}
        {tab === "settings" && isOrganisateur && (
          <div>
            {settings && (
              <div className="panel">
                <h2 className="panel-title" style={{ marginBottom: 16 }}>Paramètres de l’événement &amp; vitrine publique</h2>
                <form onSubmit={(e) => void handleSaveSettings(e)}>
                  <div className="form-grid">
                    <div className="field">
                      <label>Titre de l’événement</label>
                      <input
                        value={settings.title}
                        onChange={(e) => setSettings({ ...settings, title: e.target.value })}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Date &amp; heure affichées</label>
                      <input
                        value={settings.event_date_label}
                        onChange={(e) => setSettings({ ...settings, event_date_label: e.target.value })}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Lieu</label>
                      <input
                        value={settings.event_location}
                        onChange={(e) => setSettings({ ...settings, event_location: e.target.value })}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Tarif affiché par défaut</label>
                      <input
                        value={settings.default_price_label}
                        onChange={(e) => setSettings({ ...settings, default_price_label: e.target.value })}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Numéro WhatsApp (format international sans +, ex. 22893802928)</label>
                      <input
                        value={settings.whatsapp_number}
                        onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Second contact Infos line</label>
                      <input
                        value={settings.secondary_contact}
                        onChange={(e) => setSettings({ ...settings, secondary_contact: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Message WhatsApp prérempli</label>
                    <input
                      value={settings.whatsapp_message}
                      onChange={(e) => setSettings({ ...settings, whatsapp_message: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Mention en bas du ticket PDF</label>
                    <input
                      value={settings.ticket_footer_note}
                      onChange={(e) => setSettings({ ...settings, ticket_footer_note: e.target.value })}
                      required
                    />
                  </div>
                  <div style={{ display: "flex", gap: 20, flexWrap: "wrap", margin: "12px 0 18px" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={settings.sales_open}
                        onChange={(e) => setSettings({ ...settings, sales_open: e.target.checked })}
                      />
                      Réservations WhatsApp ouvertes
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={settings.allow_reentry}
                        onChange={(e) => setSettings({ ...settings, allow_reentry: e.target.checked })}
                      />
                      Autoriser les retours après sortie le jour J
                    </label>
                  </div>
                  <button type="submit" className="btn btn-dark">
                    Enregistrer les paramètres
                  </button>
                </form>
              </div>
            )}

            <div className="panel">
              <h2 className="panel-title" style={{ marginBottom: 14 }}>Catégories de passes</h2>
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nom</th>
                      <th>Tarif</th>
                      <th>Vendus / Capacité</th>
                      <th>Statut</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {passTypes.map((pt) => (
                      <tr key={pt.id}>
                        <td><strong>{pt.name}</strong></td>
                        <td>{fmtFcfa(pt.price_fcfa)}</td>
                        <td>{pt.sold_count ?? 0} / {pt.capacity ?? "Illimité"}</td>
                        <td>
                          <span className={`status-pill ${pt.active ? "status-utilise" : "status-annule"}`}>
                            {pt.active ? "Actif" : "Masqué"}
                          </span>
                        </td>
                        <td>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleTogglePassActive(pt)}>
                            {pt.active ? "Masquer" : "Réactiver"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={(e) => void handleCreatePass(e)} className="form-grid" style={{ alignItems: "flex-end" }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Nouveau pass</label>
                  <input value={passName} onChange={(e) => setPassName(e.target.value)} placeholder="Ex. VIP" required />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Prix (FCFA)</label>
                  <input type="number" min={0} value={passPrice} onChange={(e) => setPassPrice(e.target.value)} required />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Capacité (optionnel)</label>
                  <input type="number" min={1} value={passCap} onChange={(e) => setPassCap(e.target.value)} placeholder="Illimité" />
                </div>
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Ajouter
                </button>
              </form>
            </div>

            <div className="panel">
              <h2 className="panel-title" style={{ marginBottom: 14 }}>Équipe &amp; droits d’accès</h2>
              <p style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 14 }}>
                Le rôle <strong>Contrôle</strong> accède uniquement au scanner QR et aux entrées/sorties (aucun accès aux finances ni aux paramètres).
              </p>

              <form onSubmit={(e) => void handleInviteAdmin(e)} className="form-grid" style={{ alignItems: "flex-end", marginBottom: 18 }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Inviter un membre par e-mail</label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="controleur@aeemt-fss.org"
                  />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Rôle attribué</label>
                  <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "organisateur" | "controle")}>
                    <option value="controle">Contrôle (entrée / sortie uniquement)</option>
                    <option value="organisateur">Organisateur (accès complet)</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-dark">
                  Inviter
                </button>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Membre</th>
                      <th>E-mail</th>
                      <th>Rôle</th>
                      <th>Statut</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map((row) => (
                      <tr key={row.user_id}>
                        <td><strong>{row.display_name}</strong></td>
                        <td>{row.email}</td>
                        <td>{row.role}</td>
                        <td>{row.active ? "Actif" : "Désactivé"}</td>
                        <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() =>
                              void handleUpdateAdmin(row, {
                                role: row.role === "organisateur" ? "controle" : "organisateur",
                              })
                            }
                          >
                            Passer {row.role === "organisateur" ? "Contrôle" : "Organisateur"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleUpdateAdmin(row, { active: !row.active })}
                          >
                            {row.active ? "Désactiver" : "Réactiver"}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {invitations.map((inv) => (
                      <tr key={inv.email}>
                        <td><em>En attente d’inscription</em></td>
                        <td>{inv.email}</td>
                        <td>{inv.role}</td>
                        <td><span className="status-pill status-emis">Invité</span></td>
                        <td style={{ fontSize: 12, color: "var(--muted)" }}>Inscrit via {portalBase}/inscription</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
