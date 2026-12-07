import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { checkRateLimit, verifySameOrigin } from "@/lib/security";

const handlers = auth.handler();

export const GET = handlers.GET;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  const limited = checkRateLimit(request, "auth-post", 20, 60_000);
  if (limited) return limited;
  return handlers.POST(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  return handlers.PUT(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  return handlers.PATCH(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  return handlers.DELETE(request, context);
}
