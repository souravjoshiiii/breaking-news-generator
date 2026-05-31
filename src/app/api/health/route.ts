import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "SKS News 24x7",
    timestamp: new Date().toISOString()
  });
}
