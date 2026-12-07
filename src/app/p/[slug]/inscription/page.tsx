"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SecretSignUpPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const portalBase = `/p/${params.slug}`;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (
      password.length < 10 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError(
        "Le mot de passe doit contenir au moins 10 caractères, avec au moins une majuscule, une minuscule et un chiffre."
      );
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message || "Impossible de créer le compte.");
        setLoading(false);
        return;
      }
      router.push(portalBase);
      router.refresh();
    } catch {
      setError("Erreur réseau lors de la création du compte.");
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

        <h1>Activer un compte équipe</h1>
        <p className="auth-sub">
          Le premier compte créé devient organisateur principal. Les comptes suivants nécessitent une invitation par un organisateur.
        </p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Nom complet</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Aminata Diallo"
            />
          </div>

          <div className="field">
            <label htmlFor="email">Adresse e-mail</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="equipe@aeemt-fss.org"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Mot de passe fort (10 car. min., Maj + min + chiffre)</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
            {loading ? "Création en cours..." : "Créer le compte"}
          </button>
        </form>

        <div style={{ marginTop: 20, fontSize: 13, color: "var(--muted)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <Link href={`${portalBase}/connexion`} style={{ color: "var(--ink)", fontWeight: 700 }}>
            Déjà un compte ? Se connecter
          </Link>
          <Link href="/">← Retour au site</Link>
        </div>
      </div>
    </main>
  );
}
