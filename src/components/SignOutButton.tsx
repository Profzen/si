"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth/client";

export function SignOutButton({
  loginUrl,
  compact = false,
}: {
  loginUrl: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const handleClick = async () => {
    await authClient.signOut();
    router.push(loginUrl);
    router.refresh();
  };

  return (
    <button
      type="button"
      className={`btn btn-outline ${compact ? "btn-sm" : ""}`}
      onClick={handleClick}
    >
      <LogOut size={14} /> Déconnexion
    </button>
  );
}
