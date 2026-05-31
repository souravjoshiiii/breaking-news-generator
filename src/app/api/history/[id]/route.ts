import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { databaseSetupMessage, isDatabaseConnectionError } from "@/lib/database-health";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    await prisma.generatedPost.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json({ error: databaseSetupMessage() }, { status: 503 });
    }
    return apiError(error);
  }
}
