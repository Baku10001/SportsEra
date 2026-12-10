import { NextResponse } from "next/server";

import { getLivePayload } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await getLivePayload();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
