const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Protège contre les injections de formules Excel / Google Sheets lors d'un export CSV.
 */
export function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Vérification CSRF / Origin pour les requêtes mutantes (POST, PATCH, DELETE).
 * Refuse toute requête cross-site explicite.
 */
export function verifySameOrigin(request: Request): Response | null {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "same-site" && secFetchSite !== "none") {
    return Response.json({ error: "Requête cross-site refusée." }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return Response.json({ error: "Origine de requête non autorisée." }, { status: 403 });
      }
    } catch {
      return Response.json({ error: "En-tête Origin invalide." }, { status: 403 });
    }
  }

  return null;
}

/**
 * Limiteur de débit en mémoire (fenêtre glissante) pour freiner le brute-force et les abus.
 */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

export function checkRateLimit(
  request: Request,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): Response | null {
  const now = Date.now();
  const key = `${bucketName}:${getClientIp(request)}`;
  const existing = rateBuckets.get(key);

  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    // Opportunistic cleanup to keep memory bounded
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    return null;
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return Response.json(
      { error: "Trop de requêtes. Veuillez patienter quelques instants avant de réessayer." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  return null;
}
