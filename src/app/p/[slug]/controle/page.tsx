import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/guards";
import { QrScannerPanel } from "@/components/QrScannerPanel";
import { SignOutButton } from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function SecretControlePage({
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
    redirect(portalBase);
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <Link className="brand" href={portalBase}>
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="brand-name">
              AEEMT<span>·</span>FSS<small>CONTRÔLE JOUR J</small>
            </span>
          </Link>
          <div className="admin-user-bar">
            <span className={`role-badge ${admin.role === "controle" ? "role-controle" : ""}`}>
              {admin.display_name}
            </span>
            <Link href={portalBase} className="btn btn-outline btn-sm">
              Espace admin
            </Link>
            <SignOutButton loginUrl={`${portalBase}/connexion`} compact />
          </div>
        </div>
      </header>
      <main className="admin-main" style={{ maxWidth: 820 }}>
        <QrScannerPanel />
      </main>
    </div>
  );
}
