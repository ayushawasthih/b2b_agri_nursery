import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  db,
  distributorLeads,
  isDatabaseConfigured,
  proformaInquiries,
} from "@/db";
import { verifyAdminToken } from "@/lib/admin-auth";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          auth.reason === "UNCONFIGURED"
            ? "ADMIN_SECRET_TOKEN is not configured on the server."
            : "Unauthorized: valid ADMIN_SECRET_TOKEN required.",
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: true,
        mode: "demo",
        proformaInquiries: [],
        distributorLeads: [],
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const [quotes, leads] = await Promise.all([
      db
        .select({
          quoteNumber: proformaInquiries.quoteNumber,
          buyerType: proformaInquiries.buyerType,
          organizationName: proformaInquiries.organizationName,
          contactName: proformaInquiries.contactName,
          phone: proformaInquiries.phone,
          gstin: proformaInquiries.gstin,
          deliveryDistrict: proformaInquiries.deliveryDistrict,
          deliveryState: proformaInquiries.deliveryState,
          totalUnits: proformaInquiries.totalUnits,
          totalInr: proformaInquiries.totalInr,
          recommendedTruck: proformaInquiries.recommendedTruck,
          status: proformaInquiries.status,
          createdAt: proformaInquiries.createdAt,
        })
        .from(proformaInquiries)
        .orderBy(desc(proformaInquiries.id))
        .limit(50),
      db
        .select({
          tierCode: distributorLeads.tierCode,
          organizationName: distributorLeads.organizationName,
          contactName: distributorLeads.contactName,
          phone: distributorLeads.phone,
          regType: distributorLeads.regType,
          regNumber: distributorLeads.regNumber,
          seasonalVolumeUnits: distributorLeads.seasonalVolumeUnits,
          createdAt: distributorLeads.createdAt,
        })
        .from(distributorLeads)
        .orderBy(desc(distributorLeads.id))
        .limit(50),
    ]);

    return NextResponse.json(
      {
        ok: true,
        mode: "mysql",
        proformaInquiries: quotes.map((q) => ({
          ...q,
          createdAt: q.createdAt.toISOString(),
        })),
        distributorLeads: leads.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        })),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `Failed to load inquiries: ${error.message}`
            : "Failed to load inquiries.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
