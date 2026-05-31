import path from "node:path";
import ffmpeg from "fluent-ffmpeg";
import sharp from "sharp";
import { ASPECT_DIMENSIONS } from "@/lib/constants";
import { env } from "@/lib/env";
import type { NewsOutput } from "@/services/openai";

type AspectRatio = keyof typeof ASPECT_DIMENSIONS;

if (env.FFMPEG_PATH) ffmpeg.setFfmpegPath(env.FFMPEG_PATH);
if (env.FFPROBE_PATH) ffmpeg.setFfprobePath(env.FFPROBE_PATH);

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapText(text: string, maxChars: number, maxLines: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
    if (lines.length >= maxLines) break;
  }

  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function svgTextLines(lines: string[], x: number, y: number, size: number, fill = "#ffffff") {
  return lines
    .map((line, index) => {
      const dy = y + index * size * 1.35;
      return `<text x="${x}" y="${dy}" font-family="Devanagari MT, Kohinoor Devanagari, Noto Sans Devanagari, Nirmala UI, Arial, sans-serif" font-size="${size}" font-weight="900" fill="${fill}">${escapeXml(line)}</text>`;
    })
    .join("");
}

export async function extractAudio(videoPath: string, outDir: string) {
  const audioPath = path.join(outDir, "audio.wav");
  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions(["-vn", "-ac 1", "-ar 16000"])
      .save(audioPath)
      .on("end", () => resolve())
      .on("error", reject);
  });
  return audioPath;
}

export async function extractKeyFrame(videoPath: string, outDir: string) {
  const framePath = path.join(outDir, "frame.jpg");
  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoPath)
      .screenshots({ count: 1, timemarks: ["25%"], filename: "frame.jpg", folder: outDir })
      .on("end", () => resolve())
      .on("error", reject);
  });
  return framePath;
}

export async function composeBreakingNewsVideo(input: {
  sourceVideoPath: string;
  outDir: string;
  newsDate: Date;
  aspectRatio: AspectRatio;
  news: NewsOutput;
}) {
  return composeLocalFallbackVideo({
    sourceVideoPath: input.sourceVideoPath,
    outDir: input.outDir,
    aspectRatio: input.aspectRatio,
    headline: input.news.headline,
    content: input.news.fullContent
  });
}

export async function composeLocalFallbackVideo(input: {
  sourceVideoPath: string;
  outDir: string;
  aspectRatio: AspectRatio;
  headline: string;
  content?: string;
}) {
  const { width, height } = ASPECT_DIMENSIONS[input.aspectRatio];
  const outputPath = path.join(input.outDir, "sks-breaking-news.mp4");
  const overlayPath = path.join(input.outDir, "sks-video-overlay.png");
  const headerH = Math.round(height * 0.12);
  const footerH = Math.round(height * 0.13);
  const lowerThirdH = Math.round(height * 0.19);
  const lowerThirdY = height - footerH - lowerThirdH;
  const font = "Devanagari MT, Kohinoor Devanagari, Noto Sans Devanagari, Nirmala UI, Arial, sans-serif";
  const newsText = input.content?.trim() || input.headline.replace(/^बड़ी खबर:\s*/i, "").trim() || "बने रहें SKS News 24x7 के साथ।";
  const contentSize = Math.round(width * 0.029);
  const contentLines = wrapText(newsText, Math.max(22, Math.floor(width / (contentSize * 0.58))), 3);
  const overlaySvg = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${width}" height="${headerH}" fill="#c70000" opacity="0.96"/>
      <polygon points="0,0 ${Math.round(width * 0.22)},0 0,${Math.round(headerH * 0.75)}" fill="#8d0000" opacity="0.55"/>
      <rect x="${Math.round(width * 0.05)}" y="${Math.round(headerH * 0.23)}" width="${Math.round(width * 0.58)}" height="${Math.round(headerH * 0.54)}" rx="18" fill="#ffffff"/>
      <text x="${Math.round(width * 0.34)}" y="${Math.round(headerH * 0.59)}" text-anchor="middle" font-family="${font}" font-size="${Math.round(width * 0.052)}" font-weight="900" fill="#c70000">BREAKING NEWS</text>
      <rect x="${Math.round(width * 0.72)}" y="${Math.round(headerH * 0.2)}" width="${Math.round(width * 0.22)}" height="${Math.round(headerH * 0.6)}" rx="14" fill="#ffffff"/>
      <text x="${Math.round(width * 0.83)}" y="${Math.round(headerH * 0.45)}" text-anchor="middle" font-family="${font}" font-size="${Math.round(width * 0.027)}" font-weight="900" fill="#c70000">SKS News</text>
      <text x="${Math.round(width * 0.83)}" y="${Math.round(headerH * 0.66)}" text-anchor="middle" font-family="${font}" font-size="${Math.round(width * 0.03)}" font-weight="900" fill="#151515">24x7</text>

      <rect x="0" y="${lowerThirdY}" width="${width}" height="${lowerThirdH}" fill="#c70000" opacity="0.92"/>
      <rect x="${Math.round(width * 0.05)}" y="${lowerThirdY + Math.round(height * 0.018)}" width="${Math.round(width * 0.9)}" height="${Math.round(height * 0.04)}" rx="6" fill="#ffcf33"/>
      <text x="${Math.round(width * 0.07)}" y="${lowerThirdY + Math.round(height * 0.049)}" font-family="${font}" font-size="${Math.round(width * 0.032)}" font-weight="900" fill="#151515">बड़ी खबर</text>
      ${svgTextLines(contentLines, Math.round(width * 0.07), lowerThirdY + Math.round(height * 0.093), contentSize)}

      <rect x="0" y="${height - footerH}" width="${width}" height="${footerH}" fill="#151515" opacity="0.96"/>
      <rect x="0" y="${height - footerH}" width="${width}" height="${Math.round(height * 0.009)}" fill="#ffcf33"/>
      <text x="${Math.round(width * 0.05)}" y="${height - Math.round(footerH * 0.55)}" font-family="${font}" font-size="${Math.round(width * 0.04)}" font-weight="900" fill="#ffffff">SKS News 24x7</text>
      <text x="${Math.round(width * 0.05)}" y="${height - Math.round(footerH * 0.24)}" font-family="${font}" font-size="${Math.round(width * 0.022)}" font-weight="800" fill="#ffcf33">Instagram  •  Facebook  •  X  •  YouTube</text>
    </svg>`;
  await sharp(Buffer.from(overlaySvg)).png().toFile(overlayPath);

  const vf = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    "setsar=1"
  ].join(",");

  await new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(input.sourceVideoPath)
      .input(overlayPath)
      .complexFilter(`[0:v]${vf}[base];[1:v]format=rgba[overlay];[base][overlay]overlay=0:0,format=yuv420p[v]`)
      .outputOptions([
        "-map [v]",
        "-map 0:a?",
        "-c:v libx264",
        "-preset veryfast",
        "-crf 24",
        "-pix_fmt yuv420p",
        "-c:a aac",
        "-b:a 128k",
        "-movflags +faststart",
        "-t 30"
      ])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", reject)
      .run();
  });

  return outputPath;
}
