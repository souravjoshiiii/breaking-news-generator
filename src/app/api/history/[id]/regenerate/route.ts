import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { databaseSetupMessage, isDatabaseConnectionError } from "@/lib/database-health";
import { apiError } from "@/lib/http";
import { generateFromText } from "@/services/openai";
import { renderPoster } from "@/services/poster-renderer";
import { uploadBuffer } from "@/services/cloudinary";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const post = await prisma.generatedPost.findUniqueOrThrow({ where: { id } });
    if (post.outputType !== "POSTER") {
      return NextResponse.json({ error: "Only poster regeneration is supported from stored text." }, { status: 422 });
    }

    const news = await generateFromText(post.rawText || post.fullContent || post.summary || "");
    const png = await renderPoster({ ...news, newsDate: post.newsDate, aspectRatio: post.aspectRatio }, "png");
    const jpg = await renderPoster({ ...news, newsDate: post.newsDate, aspectRatio: post.aspectRatio }, "jpg");
    const [pngUpload, jpgUpload] = await Promise.all([
      uploadBuffer(png, { resourceType: "image", filename: `${post.id}-poster-png-regenerated` }),
      uploadBuffer(jpg, { resourceType: "image", filename: `${post.id}-poster-jpg-regenerated` })
    ]);

    const updated = await prisma.generatedPost.update({
      where: { id },
      data: {
        status: "COMPLETED",
        headline: news.headline,
        summary: news.summary,
        fullContent: news.fullContent,
        posterPngUrl: pngUpload.url,
        posterJpgUrl: jpgUpload.url,
        error: null
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json({ error: databaseSetupMessage() }, { status: 503 });
    }
    return apiError(error);
  }
}
