"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, AlertTriangle, XCircle, LogOut, LogIn, RefreshCw, WifiOff } from "lucide-react";

interface ScannedTicket {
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
}

interface CheckResponse {
  result:
    | "entry_granted"
    | "already_used"
    | "exit_recorded"
    | "reentry_granted"
    | "reentry_disabled"
    | "reentry_not_applicable"
    | "not_inside"
    | "cancelled"
    | "invalid"
    | "inspected";
  message: string;
  ticket: ScannedTicket | null;
  allowReentry: boolean;
  insideCount: number;
}

interface RecentMovement {
  id: number;
  scanned_code: string;
  movement: string;
  actor_name: string;
  created_at: string;
  participant_name: string | null;
  pass_label: string | null;
}

const MOVEMENT_LABELS: Record<string, string> = {
  entry: "Entrée validée",
  exit: "Sortie",
  reentry: "Retour en salle",
  denied_already_used: "Refus (déjà utilisé)",
  denied_cancelled: "Refus (annulé)",
  denied_invalid: "Refus (inconnu)",
  denied_reentry_disabled: "Refus (retour désactivé)",
};

function formatTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

export function QrScannerPanel({ onStatsChange }: { onStatsChange?: () => void }) {
  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [networkError, setNetworkError] = useState("");
  const [lastCheck, setLastCheck] = useState<CheckResponse | null>(null);
  const [insideCount, setInsideCount] = useState<number>(0);
  const [totalUsed, setTotalUsed] = useState<number>(0);
  const [totalValid, setTotalValid] = useState<number>(0);
  const [movements, setMovements] = useState<RecentMovement[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const loadRecent = useCallback(async () => {
    try {
      const res = await fetch("/api/attendance/recent", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setInsideCount(data.insideCount ?? 0);
      setTotalUsed(data.totalUsed ?? 0);
      setTotalValid(data.totalValid ?? 0);
      setMovements(data.events ?? []);
    } catch {
      // handled by offline banner
    }
  }, []);

  useEffect(() => {
    loadRecent();
    const updateOnline = () => setOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [loadRecent]);

  const submitCheck = useCallback(
    async (rawCode: string, action: "entry" | "exit" | "reentry" | "inspect" = "entry") => {
      const clean = rawCode.trim().toUpperCase();
      if (!clean) return;
      if (!navigator.onLine) {
        setNetworkError("Hors connexion : aucune validation locale n'est effectuée. Rétablissez Internet pour contrôler.");
        return;
      }
      setLoading(true);
      setNetworkError("");
      try {
        const res = await fetch("/api/attendance/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: clean, action }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNetworkError(data.error || "Une erreur est survenue lors du contrôle.");
          return;
        }
        setLastCheck(data as CheckResponse);
        setInsideCount(data.insideCount ?? insideCount);
        setCodeInput(clean);
        await loadRecent();
        onStatsChange?.();
      } catch {
        setNetworkError("Connexion Internet interrompue : le contrôle n’a pas été enregistré.");
      } finally {
        setLoading(false);
      }
    },
    [insideCount, loadRecent, onStatsChange]
  );

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      setCameraActive(true);
      // wait next paint so #qr-reader-mount is in DOM
      await new Promise((r) => setTimeout(r, 80));
      const qr = new Html5Qrcode("qr-reader-mount");
      scannerRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          const now = Date.now();
          if (lastScannedRef.current.code === decodedText && now - lastScannedRef.current.at < 3000) {
            return;
          }
          lastScannedRef.current = { code: decodedText, at: now };
          void submitCheck(decodedText, "entry");
        },
        () => {
          // ignore frame scan misses
        }
      );
    } catch {
      setCameraActive(false);
      setCameraError(
        "Impossible d’accéder à la caméra (autorisez l’accès dans votre navigateur ou utilisez la saisie manuelle ci-dessous)."
      );
    }
  };

  const resultClass =
    !lastCheck
      ? ""
      : lastCheck.result === "entry_granted" ||
          lastCheck.result === "reentry_granted" ||
          lastCheck.result === "exit_recorded"
        ? "scan-result-ok"
        : lastCheck.result === "already_used" ||
            lastCheck.result === "inspected" ||
            lastCheck.result === "not_inside" ||
            lastCheck.result === "reentry_not_applicable"
          ? "scan-result-warn"
          : "scan-result-err";

  return (
    <div>
      {(offline || networkError) && (
        <div className="alert alert-error" role="alert" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <WifiOff size={18} />
          <span>{networkError || "Vous êtes hors connexion. La validation des tickets nécessite une connexion Internet."}</span>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card kpi-accent">
          <div className="kpi-label">Présents en salle (live)</div>
          <div className="kpi-value">{insideCount}</div>
          <div className="kpi-sub" style={{ color: "#c2c8d1" }}>Calculé en temps réel sur les entrées/sorties</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Entrées validées</div>
          <div className="kpi-value">{totalUsed}</div>
          <div className="kpi-sub">sur {totalValid} passes actifs</div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Scanner QR ou saisir le code</h2>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
              Scannez le QR code du ticket ou saisissez son code manuellement pour valider l’entrée.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {!cameraActive ? (
              <button type="button" className="btn btn-primary" onClick={startCamera}>
                <Camera size={16} /> Activer caméra QR
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={stopCamera}>
                <CameraOff size={16} /> Arrêter caméra
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={loadRecent}>
              <RefreshCw size={15} /> Actualiser
            </button>
          </div>
        </div>

        {cameraError && <div className="alert alert-warning">{cameraError}</div>}

        {cameraActive && (
          <div className="qr-reader-box">
            <div id="qr-reader-mount" />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCheck(codeInput, "entry");
          }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}
        >
          <div className="field" style={{ flex: "1 1 240px", marginBottom: 0 }}>
            <label htmlFor="manual-ticket-code">Code du ticket (secours manuel)</label>
            <input
              id="manual-ticket-code"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="AEEMT-XXXX-XXXX"
              className="code-mono"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="btn btn-dark" disabled={loading || !codeInput.trim()}>
            {loading ? "Vérification..." : "Valider l'entrée"}
          </button>
        </form>

        {lastCheck && (
          <div className={`scan-result ${resultClass}`} role="status">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              {resultClass === "scan-result-ok" && <CheckCircle2 size={24} />}
              {resultClass === "scan-result-warn" && <AlertTriangle size={24} />}
              {resultClass === "scan-result-err" && <XCircle size={24} />}
              <strong style={{ fontSize: 17 }}>{lastCheck.message}</strong>
            </div>

            {lastCheck.ticket && (
              <div style={{ display: "grid", gap: 6, fontSize: 14, marginTop: 10 }}>
                <div>
                  <strong>Participant :</strong> {lastCheck.ticket.participant_name}
                </div>
                <div>
                  <strong>Pass :</strong> {lastCheck.ticket.pass_label} ·{" "}
                  <span className="code-mono">{lastCheck.ticket.public_code}</span>
                </div>
                <div>
                  <strong>Statut :</strong> {lastCheck.ticket.status.toUpperCase()} ·{" "}
                  {lastCheck.ticket.inside_now ? "Actuellement DANS la salle" : "Hors de la salle"}
                </div>
                {lastCheck.ticket.first_entry_at && (
                  <div>
                    <strong>Premier passage :</strong> {formatTime(lastCheck.ticket.first_entry_at)}
                    {lastCheck.ticket.first_entry_by_name ? ` (par ${lastCheck.ticket.first_entry_by_name})` : ""}
                  </div>
                )}

                {lastCheck.ticket.status === "utilise" && (
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
                    {lastCheck.ticket.inside_now ? (
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={loading}
                        onClick={() => void submitCheck(lastCheck.ticket!.public_code, "exit")}
                      >
                        <LogOut size={15} /> Enregistrer une sortie
                      </button>
                    ) : lastCheck.allowReentry ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={loading}
                        onClick={() => void submitCheck(lastCheck.ticket!.public_code, "reentry")}
                      >
                        <LogIn size={15} /> Valider le retour en salle
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Derniers mouvements horodatés</h3>
        </div>
        {movements.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>Aucun passage enregistré pour l’instant.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Heure</th>
                  <th>Mouvement</th>
                  <th>Participant</th>
                  <th>Code</th>
                  <th>Agent</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatTime(m.created_at)}</td>
                    <td><strong>{MOVEMENT_LABELS[m.movement] ?? m.movement}</strong></td>
                    <td>{m.participant_name ?? "—"} {m.pass_label ? `(${m.pass_label})` : ""}</td>
                    <td className="code-mono">{m.scanned_code}</td>
                    <td>{m.actor_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
