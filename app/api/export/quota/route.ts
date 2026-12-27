import { NextRequest, NextResponse } from "next/server";
import { getExportPolicy } from "@/lib/export-access";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { access, maxLimit, dailyLimit } = await getExportPolicy(request);
  return NextResponse.json(
    {
      paid: access.paid,
      maxLimit,
      dailyLimit,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}

