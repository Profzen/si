import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isValidPortalSlug } from "@/lib/portal";

export const metadata: Metadata = {
  title: "Administration · AEEMT-FSS",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function SecretPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidPortalSlug(slug)) {
    notFound();
  }
  return <>{children}</>;
}
