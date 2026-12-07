"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SecretSignInPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const portalBase = `/p/${params.slug}`;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: authError } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message || "Identifiants incorrects. Vérifiez votre e-mail et mot de passe.");
        setLoading(false);
        return;
      }
      router.push(portalBase);
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur d'authentification. Vérifiez votre connexion.");
      setLoading(false);
    }
  };

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="brand-name">
            AEEMT<span>·</span>FSS<small>ADMINISTRATION</small>
          </span>
        </Link>

        <h1>Connexion équipe</h1>
        <p className="auth-sub">
          Accès réservé aux organisateurs et agents de contrôle de la soirée d’intégration 2026–2027.
        </p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">Adresse e-mail</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="organisateur@aeemt-fss.org"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Mot de passe</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-dark" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
            {loading ? "Connexion en cours..." : "Se connecter"}
          </button>
        </form>

        <div style={{ marginTop: 20, fontSize: 13, color: "var(--muted)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <Link href={`${portalBase}/inscription`} style={{ color: "var(--ink)", fontWeight: 700 }}>
            Créer un compte équipe →
          </Link>
          <Link href="/">← Retour au site</Link>
        </div>
      </div>
    </main>
  );
}
