import { NextResponse } from "next/server";
import { getPool, isDatabaseConfigured } from "@/db";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

const DB_PING_TIMEOUT_MS = 3_000;

async function pingDatabaseWithTimeout(): Promise<"connected" | "error"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error("DB ping timed out")),
        DB_PING_TIMEOUT_MS
      );
    });
    await Promise.race([getPool().query("SELECT 1"), timeoutPromise]);
    return "connected";
  } catch {
    return "error";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Bare GET /api/health executes zero DB queries for 5-minute UptimeRobot keep-warm pings.
// Optional GET /api/health?db=1 runs a 3s-timeout SELECT 1 connectivity probe.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const checkDb = searchParams.get("db") === "1";
  const timestamp = new Date().toISOString();

  if (!checkDb) {
    return NextResponse.json(
      {
        ok: true,
        status: "ok",
        timestamp,
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: true,
        db: "unconfigured",
        timestamp,
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  const dbStatus = await pingDatabaseWithTimeout();
  return NextResponse.json(
    {
      ok: dbStatus === "connected",
      db: dbStatus,
      timestamp,
    },
    {
      status: dbStatus === "connected" ? 200 : 503,
      headers: NO_STORE_HEADERS,
    }
  );
}
