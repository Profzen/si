import crypto from "node:crypto";

export function isValidPortalSlug(candidate: string): boolean {
  const expected = process.env.ADMIN_PORTAL_SLUG?.trim();
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
