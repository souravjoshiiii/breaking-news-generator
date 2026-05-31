import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { databaseSetupMessage, isDatabaseConnectionError } from "@/lib/database-health";
import { apiError } from "@/lib/http";
import { historyQuerySchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const query = historyQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    const where: Prisma.GeneratedPostWhereInput = {
      ...(query.type ? { outputType: query.type } : {}),
      ...(query.search
        ? {
            OR: [
              { headline: { contains: query.search, mode: "insensitive" } },
              { summary: { contains: query.search, mode: "insensitive" } },
              { fullContent: { contains: query.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const posts = await prisma.generatedPost.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100
    });

    return NextResponse.json(posts);
  } catch (error) {
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json({ error: databaseSetupMessage() }, { status: 503 });
    }
    return apiError(error);
  }
}
