import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/admin-auth";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function POST() {
  const response = NextResponse.json(
    { ok: true, authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}
