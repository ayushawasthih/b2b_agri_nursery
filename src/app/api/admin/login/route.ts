import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionCookieValue,
  recordFailedAdminAttempt,
  verifyLoginCredentials,
} from "@/lib/admin-auth";
import { NO_STORE_HEADERS, readBoundedJsonBody } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const bodyResult = await readBoundedJsonBody(request, 8_192);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { ok: false, error: bodyResult.error },
      { status: bodyResult.status, headers: NO_STORE_HEADERS }
    );
  }

  if (
    !bodyResult.data ||
    typeof bodyResult.data !== "object" ||
    Array.isArray(bodyResult.data)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const body = bodyResult.data as {
    username?: unknown;
    password?: unknown;
  };

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  const auth = verifyLoginCredentials(username, password);
  if (!auth.ok) {
    return recordFailedAdminAttempt(request, auth.reason);
  }

  const session = createAdminSessionCookieValue();
  if (!session) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "ADMIN_PASSWORD (or ADMIN_SECRET_TOKEN) is not configured on the server.",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const expectedUsername = process.env.ADMIN_USERNAME?.trim() || "admin";
  const response = NextResponse.json(
    {
      ok: true,
      authenticated: true,
      username: expectedUsername,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  response.cookies.set(ADMIN_SESSION_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: session.maxAgeSeconds,
  });

  return response;
}
