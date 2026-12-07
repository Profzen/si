import { requireAdminApi } from "@/lib/auth/guards";

export async function GET() {
  const authResult = await requireAdminApi();
  if (!authResult.ok) return authResult.response;
  return Response.json({ admin: authResult.admin });
}
