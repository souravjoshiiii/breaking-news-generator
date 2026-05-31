import { NextRequest, NextResponse } from "next/server";
import { OutputType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MAX_UPLOAD_BYTES } from "@/lib/constants";
import { databaseSetupMessage, isDatabaseConnectionError } from "@/lib/database-health";
import { apiError } from "@/lib/http";
import { generationRequestSchema } from "@/lib/validators";
import { uploadBuffer, uploadFile } from "@/services/cloudinary";
import { cleanupDir, persistGeneratedFile, writeTempFile } from "@/services/files";
import { generateFromImage, generateFromText, generateFromVideo, describeVideoFrame, transcribeAudio } from "@/services/openai";
import { renderPoster } from "@/services/poster-renderer";
import { composeBreakingNewsVideo, composeLocalFallbackVideo, extractAudio, extractKeyFrame } from "@/services/video-renderer";

export const runtime = "nodejs";
export const maxDuration = 300;

function extFromName(name: string, fallback: string) {
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  return ext || fallback;
}

async function fileToBuffer(file: File) {
  return Buffer.from(await file.arrayBuffer());
}

async function localFallback(input: {
  newsDate: string;
  newsContent?: string;
  aspectRatio: "VERTICAL" | "SQUARE" | "LANDSCAPE";
  imageFile?: File;
  videoFile?: File;
}) {
  const subject = input.newsContent?.trim() || input.imageFile?.name || input.videoFile?.name || "ताजा घटनाक्रम";
  const headline = subject.length > 70 ? `${subject.slice(0, 67)}...` : subject;
  const fallbackContent =
    input.newsContent?.trim() ||
    "प्राप्त दृश्य सामग्री के आधार पर यह ब्रेकिंग न्यूज अपडेट तैयार किया गया है। पूरी जानकारी की पुष्टि के बाद दर्शकों को अगली जानकारी दी जाएगी। बने रहें SKS News 24x7 के साथ।";
  const news = {
    headline: `बड़ी खबर: ${headline}`,
    summary: "SKS News 24x7 के लिए तैयार ब्रेकिंग न्यूज अपडेट।",
    fullContent: fallbackContent
  };

  if (input.videoFile) {
    const videoBuffer = await fileToBuffer(input.videoFile);
    const temp = await writeTempFile(videoBuffer, extFromName(input.videoFile.name, ".mp4"));
    try {
      const outputPath = await composeLocalFallbackVideo({
        sourceVideoPath: temp.filePath,
        outDir: temp.dir,
        aspectRatio: input.aspectRatio,
        headline: news.headline,
        content: news.fullContent
      });
      let outputMp4Url: string | undefined;
      try {
        const upload = await uploadFile(outputPath, {
          resourceType: "video",
          filename: `local-video-${Date.now()}`
        });
        outputMp4Url = upload.url;
      } catch {
        outputMp4Url = (await persistGeneratedFile(outputPath, ".mp4")).url;
      }
      return NextResponse.json({
        id: `local-video-${Date.now()}`,
        status: "COMPLETED",
        outputType: "VIDEO",
        headline: news.headline,
        summary: news.summary,
        fullContent: news.fullContent,
        posterPngUrl: null,
        posterJpgUrl: null,
        outputMp4Url,
        localFallback: true
      });
    } finally {
      await cleanupDir(temp.dir);
    }
  }

  const sourceImageBuffer = input.imageFile ? await fileToBuffer(input.imageFile) : undefined;
  const [png, jpg] = await Promise.all([
    renderPoster({ ...news, newsDate: new Date(input.newsDate), aspectRatio: input.aspectRatio, sourceImageBuffer }, "png"),
    renderPoster({ ...news, newsDate: new Date(input.newsDate), aspectRatio: input.aspectRatio, sourceImageBuffer }, "jpg")
  ]);

  return NextResponse.json({
    id: `local-${Date.now()}`,
    status: "COMPLETED",
    outputType: "POSTER",
    headline: news.headline,
    summary: news.summary,
    fullContent: news.fullContent,
    posterPngUrl: `data:image/png;base64,${png.toString("base64")}`,
    posterJpgUrl: `data:image/jpeg;base64,${jpg.toString("base64")}`,
    outputMp4Url: null,
    localFallback: true
  });
}

export async function POST(request: NextRequest) {
  let tempDir: string | undefined;
  let fallbackInput:
    | {
        newsDate: string;
        newsContent?: string;
        aspectRatio: "VERTICAL" | "SQUARE" | "LANDSCAPE";
        imageFile?: File;
        videoFile?: File;
      }
    | undefined;

  try {
    const formData = await request.formData();
    const parsed = generationRequestSchema.parse({
      newsDate: formData.get("newsDate"),
      newsContent: formData.get("newsContent") || undefined,
      aspectRatio: formData.get("aspectRatio") || "VERTICAL"
    });

    const image = formData.get("image");
    const video = formData.get("video");
    const imageFile = image instanceof File && image.size > 0 ? image : undefined;
    const videoFile = video instanceof File && video.size > 0 ? video : undefined;
    const hasText = Boolean(parsed.newsContent?.trim());

    if (!hasText && !imageFile && !videoFile) {
      return NextResponse.json({ error: "Provide news text, an image, or a video." }, { status: 422 });
    }
    if (imageFile && imageFile.size > MAX_UPLOAD_BYTES.image) {
      return NextResponse.json({ error: "Image upload must be 10MB or smaller." }, { status: 413 });
    }
    if (videoFile && videoFile.size > MAX_UPLOAD_BYTES.video) {
      return NextResponse.json({ error: "Video upload must be 250MB or smaller." }, { status: 413 });
    }
    fallbackInput = {
      newsDate: parsed.newsDate,
      newsContent: parsed.newsContent,
      aspectRatio: parsed.aspectRatio,
      imageFile,
      videoFile
    };

    const outputType = videoFile ? OutputType.VIDEO : OutputType.POSTER;
    const post = await prisma.generatedPost
      .create({
        data: {
          status: "PROCESSING",
          outputType,
          aspectRatio: parsed.aspectRatio,
          newsDate: new Date(parsed.newsDate),
          rawText: parsed.newsContent
        }
      })
      .catch(async (error) => {
        if (isDatabaseConnectionError(error)) {
          return null;
        }
        throw error;
      });

    if (!post) {
      return localFallback({
        newsDate: parsed.newsDate,
        newsContent: parsed.newsContent,
        aspectRatio: parsed.aspectRatio,
        imageFile,
        videoFile
      });
    }

    try {
      if (videoFile) {
        const videoBuffer = await fileToBuffer(videoFile);
        const uploadedVideo = await uploadBuffer(videoBuffer, {
          resourceType: "video",
          filename: `${post.id}-source-video`
        });
        const temp = await writeTempFile(videoBuffer, extFromName(videoFile.name, ".mp4"));
        tempDir = temp.dir;
        const framePath = await extractKeyFrame(temp.filePath, temp.dir);
        const audioPath = await extractAudio(temp.filePath, temp.dir);
        const frameUpload = await uploadFile(framePath, {
          resourceType: "image",
          filename: `${post.id}-key-frame`
        });
        const [transcript, visualContext] = await Promise.all([
          transcribeAudio(audioPath),
          describeVideoFrame(frameUpload.url)
        ]);
        const news = await generateFromVideo({
          transcript,
          visualContext,
          rawText: parsed.newsContent
        });
        const outputPath = await composeBreakingNewsVideo({
          sourceVideoPath: temp.filePath,
          outDir: temp.dir,
          newsDate: new Date(parsed.newsDate),
          aspectRatio: parsed.aspectRatio,
          news
        });
        const outputVideo = await uploadFile(outputPath, {
          resourceType: "video",
          filename: `${post.id}-breaking-news`
        });

        const updated = await prisma.generatedPost.update({
          where: { id: post.id },
          data: {
            status: "COMPLETED",
            videoUrl: uploadedVideo.url,
            outputMp4Url: outputVideo.url,
            headline: news.headline,
            summary: news.summary,
            fullContent: news.fullContent,
            aiMetadata: { transcript, visualContext, frameUrl: frameUpload.url }
          }
        });
        return NextResponse.json(updated);
      }

      let imageUrl: string | undefined;
      let sourceImageBuffer: Buffer | undefined;
      let news;
      if (imageFile) {
        const imageBuffer = await fileToBuffer(imageFile);
        sourceImageBuffer = imageBuffer;
        const uploadedImage = await uploadBuffer(imageBuffer, {
          resourceType: "image",
          filename: `${post.id}-source-image`
        });
        imageUrl = uploadedImage.url;
        news = await generateFromImage(uploadedImage.url, parsed.newsContent);
      } else {
        news = await generateFromText(parsed.newsContent ?? "");
      }

      const png = await renderPoster(
        { ...news, newsDate: new Date(parsed.newsDate), aspectRatio: parsed.aspectRatio, sourceImageBuffer },
        "png"
      );
      const jpg = await renderPoster(
        { ...news, newsDate: new Date(parsed.newsDate), aspectRatio: parsed.aspectRatio, sourceImageBuffer },
        "jpg"
      );
      const [pngUpload, jpgUpload] = await Promise.all([
        uploadBuffer(png, { resourceType: "image", filename: `${post.id}-poster-png` }),
        uploadBuffer(jpg, { resourceType: "image", filename: `${post.id}-poster-jpg` })
      ]);
      const aiMetadata =
        "visualContext" in news && typeof news.visualContext === "string"
          ? { visualContext: news.visualContext }
          : undefined;

      const updated = await prisma.generatedPost.update({
        where: { id: post.id },
        data: {
          status: "COMPLETED",
          imageUrl,
          headline: news.headline,
          summary: news.summary,
          fullContent: news.fullContent,
          posterPngUrl: pngUpload.url,
          posterJpgUrl: jpgUpload.url,
          aiMetadata
        }
      });

      return NextResponse.json(updated);
    } catch (error) {
      await prisma.generatedPost.update({
        where: { id: post.id },
        data: { status: "FAILED", error: error instanceof Error ? error.message : "Generation failed" }
      });
      throw error;
    }
  } catch (error) {
    if (fallbackInput) {
      return localFallback(fallbackInput);
    }
    if (isDatabaseConnectionError(error)) return NextResponse.json({ error: databaseSetupMessage() }, { status: 503 });
    return apiError(error);
  } finally {
    if (tempDir) await cleanupDir(tempDir);
  }
}
