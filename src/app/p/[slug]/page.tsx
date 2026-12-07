import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/guards";
import { AdminWorkspace } from "@/components/AdminWorkspace";
import { SignOutButton } from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function SecretAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const portalBase = `/p/${slug}`;
  const { user, admin } = await getCurrentAdmin();

  if (!user) {
    redirect(`${portalBase}/connexion`);
  }

  if (!admin) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <h1>Accès non autorisé</h1>
          <p className="auth-sub">
            Votre compte (<strong>{user.email}</strong>) est connecté mais n’a pas encore été invité dans l’équipe d’organisation AEEMT-FSS.
          </p>
          <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
            Demandez à un organisateur d’ajouter votre adresse e-mail dans <strong>Paramètres &amp; Équipe</strong>, puis reconnectez-vous.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
            <SignOutButton loginUrl={`${portalBase}/connexion`} />
            <Link href="/" className="btn btn-outline">
              Retour au site
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <AdminWorkspace admin={admin} portalBase={portalBase} />;
}
