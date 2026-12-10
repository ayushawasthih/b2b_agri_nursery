import { NextResponse } from "next/server";
import { isAdminConfigured, verifyAdminToken } from "@/lib/admin-auth";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const configured = isAdminConfigured();
  const auth = verifyAdminToken(request);
  const expectedUsername = process.env.ADMIN_USERNAME?.trim() || "admin";

  return NextResponse.json(
    {
      ok: true,
      configured,
      authenticated: auth.ok,
      username: auth.ok ? expectedUsername : null,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
