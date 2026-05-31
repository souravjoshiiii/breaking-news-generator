import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import { generatedFilePath } from "@/services/files";

export const runtime = "nodejs";

const contentTypes: Record<string, string> = {
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

export async function GET(_request: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const filePath = generatedFilePath(file);
  const extension = file.includes(".") ? file.slice(file.lastIndexOf(".")).toLowerCase() : "";

  try {
    const data = await fs.readFile(filePath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentTypes[extension] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
        "Content-Disposition": `inline; filename="${file.replaceAll('"', "")}"`
      }
    });
  } catch {
    return NextResponse.json({ error: "Media file not found. Please regenerate the output." }, { status: 404 });
  }
}
