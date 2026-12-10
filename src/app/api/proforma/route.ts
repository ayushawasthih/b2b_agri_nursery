import { NextResponse } from "next/server";
import {
  db,
  isDatabaseConfigured,
  proformaInquiries,
  type ProformaLineItem,
} from "@/db";
import { evaluateAndBuildProformaQuote } from "@/lib/proforma";
import {
  NO_STORE_HEADERS,
  checkIpRateLimit,
  readBoundedJsonBody,
} from "@/lib/rate-limit";

const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  const rate = checkIpRateLimit("proforma", request, {
    maxRequests: RATE_LIMIT_MAX_REQUESTS,
    windowMs: RATE_LIMIT_WINDOW_MS,
    maxEntries: 1_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Rate limit exceeded. Maximum ${RATE_LIMIT_MAX_REQUESTS} proforma submissions per 10 minutes.`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, 32_768);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { ok: false, error: bodyResult.error },
      { status: bodyResult.status, headers: NO_STORE_HEADERS }
    );
  }

  const result = await evaluateAndBuildProformaQuote(bodyResult.data);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
        lineErrors: result.lineErrors,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { quote } = result;
  let persisted = false;
  let persistenceMode: "mysql" | "demo-unpersisted" | "db-fallback" =
    "demo-unpersisted";

  if (isDatabaseConfigured()) {
    try {
      const dbLineItems: ProformaLineItem[] = quote.items.map((item) => ({
        cultivarId: item.cultivarId,
        slug: item.slug,
        name: item.name,
        category: item.category,
        polybagSize: item.polybagSize,
        quantity: item.quantity,
        unitLabel: item.unitLabel,
        unitPriceInr: item.unitPriceInr,
        gstRatePct: item.gstRatePct,
        lineTotalInr: item.lineTotalInr,
        batchCode: item.batchCode,
      }));

      await db
        .insert(proformaInquiries)
        .values({
          quoteNumber: quote.quoteNumber,
          buyerType: quote.buyerType,
          organizationName: quote.organizationName,
          contactName: quote.contactName,
          phone: quote.phone,
          gstin: quote.gstin,
          deliveryState: quote.deliveryState,
          deliveryDistrict: quote.deliveryDistrict,
          lineItems: dbLineItems,
          totalUnits: quote.totalUnits,
          subtotalInr: quote.subtotalInr.toFixed(2),
          gstInr: quote.gstInr.toFixed(2),
          totalInr: quote.totalInr.toFixed(2),
          recommendedTruck: quote.recommendedTruck.slice(0, 64),
          truckUtilizationPct: quote.truckUtilizationPct.toFixed(2),
          whatsappDispatched: false,
          status: "new",
        })
        .onDuplicateKeyUpdate({
          set: {
            organizationName: quote.organizationName,
            contactName: quote.contactName,
            gstin: quote.gstin,
            deliveryState: quote.deliveryState,
            deliveryDistrict: quote.deliveryDistrict,
            lineItems: dbLineItems,
            totalUnits: quote.totalUnits,
            subtotalInr: quote.subtotalInr.toFixed(2),
            gstInr: quote.gstInr.toFixed(2),
            totalInr: quote.totalInr.toFixed(2),
            recommendedTruck: quote.recommendedTruck.slice(0, 64),
            truckUtilizationPct: quote.truckUtilizationPct.toFixed(2),
          },
        });

      persisted = true;
      persistenceMode = "mysql";
    } catch (error) {
      console.warn(
        "[proforma] MySQL insert failed; returning canonical quote in fallback mode.",
        error instanceof Error ? error.message : String(error)
      );
      persisted = false;
      persistenceMode = "db-fallback";
    }
  }

  return NextResponse.json(
    {
      ok: true,
      persisted,
      persistenceMode,
      quote,
    },
    { status: 201, headers: NO_STORE_HEADERS }
  );
}
