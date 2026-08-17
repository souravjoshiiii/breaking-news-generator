"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Download, ImageIcon, Loader2, Send, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type GeneratedPost = {
  id: string;
  outputType: "POSTER" | "VIDEO";
  headline: string | null;
  summary: string | null;
  fullContent: string | null;
  posterPngUrl: string | null;
  posterJpgUrl: string | null;
  outputMp4Url: string | null;
};

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

function formatCardDate(value: string) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return new Intl.DateTimeFormat("en-GB").format(new Date());
  return new Intl.DateTimeFormat("en-GB").format(date);
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapText(text: string, maxChars: number, maxLines = Number.POSITIVE_INFINITY) {
  const words = text
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .flatMap((word) => {
      if (word.length <= maxChars) return [word];
      const chunks: string[] = [];
      for (let index = 0; index < word.length; index += maxChars) chunks.push(word.slice(index, index + maxChars));
      return chunks;
    });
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

function buildStructuredLines(points: string[], width: number, size: number, hasImage: boolean) {
  const maxChars = Math.max(12, Math.floor(width / (size * 0.54)));
  const lines: string[] = [];
  for (const [pointIndex, point] of points.entries()) {
    const wrapped = wrapText(point, Math.max(12, maxChars - 3));
    for (const [index, line] of wrapped.entries()) {
      lines.push(hasImage ? `${index === 0 ? "• " : "  "}${line}` : line);
    }
    if (!hasImage && pointIndex < points.length - 1) lines.push("");
  }
  return lines;
}

function contentSizeCandidates(hasImage: boolean) {
  return hasImage ? [34, 36, 38, 40, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14] : [36, 40, 44, 48, 52, 56, 60, 64, 32, 28, 24, 22, 20, 18];
}

function fitStructuredContent(points: string[], width: number, height: number, sizes: number[], lineGaps: number[], hasImage: boolean) {
  let best = { lines: [] as string[], size: sizes.at(-1) ?? 18, lineGap: lineGaps[0] ?? 1.7, utilization: 0 };
  for (const size of sizes) {
    for (const lineGap of lineGaps) {
      const lines = buildStructuredLines(points, width, size, hasImage);
      const utilization = (lines.length * size * lineGap) / height;
      if (utilization <= 0.95 && utilization > best.utilization) best = { lines, size, lineGap, utilization };
      if (utilization >= 0.75 && utilization <= 0.95) return { lines, size, lineGap, utilization };
    }
  }
  if (best.lines.length) return best;
  const size = sizes.at(-1) ?? 18;
  const lineGap = lineGaps[0] ?? 1.7;
  return { lines: buildStructuredLines(points, width, size, hasImage), size, lineGap, utilization: 1 };
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Unable to read image"));
    reader.readAsDataURL(file);
  });
}

async function makeLocalPoster(formData: FormData): Promise<GeneratedPost> {
  const rawText = String(formData.get("newsContent") || "").trim();
  const date = String(formData.get("newsDate") || new Date().toISOString().slice(0, 10));
  const image = formData.get("image");
  const video = formData.get("video");
  const fileName =
    image instanceof File && image.size > 0
      ? image.name
      : video instanceof File && video.size > 0
        ? video.name
        : "";
  const content =
    rawText ||
    (fileName
      ? `${fileName} से जुड़ी दृश्य सामग्री के आधार पर यह ब्रेकिंग न्यूज पोस्टर तैयार किया गया है। पूरी जानकारी की पुष्टि के बाद आगे का अपडेट दिया जाएगा।`
      : "ताजा घटनाक्रम पर SKS News 24x7 की विशेष ब्रेकिंग न्यूज रिपोर्ट।");
  const headline = "बड़ी खबर";
  const bodyCopy = content;
  const imageDataUrl = image instanceof File && image.size > 0 ? await fileToDataUrl(image) : "";
  const displayDate = new Intl.DateTimeFormat("hi-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(date));
  const summaryPoints = bodyCopy
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[।.!?])\s+/)
    .filter(Boolean)
    .filter(Boolean);
  const contentPoints = summaryPoints.length ? summaryPoints : [bodyCopy];
  const width = 1080;
  const height = 1920;
  const headerH = Math.round(height * 0.08);
  const footerH = Math.round(height * 0.06);
  const gap = Math.round(height * 0.005);
  const outerPad = 48;
  const hasImage = Boolean(imageDataUrl);
  const labelH = Math.round(height * 0.03);
  const labelY = headerH + gap;
  const mediaY = labelY + labelH + gap;
  const summaryBudget = hasImage ? Math.round(height * 0.35) : Math.round(height * 0.84);
  const summaryLineGaps = hasImage ? [1.55, 1.7, 1.85, 2] : [1.65, 1.8, 1.95, 2.1, 2.25];
  const fittedContent = fitStructuredContent(contentPoints, hasImage ? 886 : 908, summaryBudget, contentSizeCandidates(hasImage), summaryLineGaps, hasImage);
  let summaryLineGap = fittedContent.lineGap;
  let summaryH = hasImage ? Math.round(height * 0.35) : Math.min(Math.round(height * 0.85), Math.max(Math.round(height * 0.8), height - footerH - gap - mediaY));
  let mediaH = hasImage ? height - footerH - gap - summaryH - gap - mediaY : 0;
  const minMediaH = Math.round(height * 0.48);
  const maxMediaH = Math.round(height * 0.52);
  if (hasImage && mediaH < minMediaH) {
    mediaH = minMediaH;
    summaryH = height - footerH - gap - (mediaY + mediaH + gap);
    const refit = fitStructuredContent(contentPoints, 886, summaryH, contentSizeCandidates(hasImage), summaryLineGaps, hasImage);
    fittedContent.lines = refit.lines;
    fittedContent.size = refit.size;
    summaryLineGap = refit.lineGap;
  }
  if (hasImage && mediaH > maxMediaH) {
    mediaH = maxMediaH;
    summaryH = height - footerH - gap - (mediaY + mediaH + gap);
  }
  const summaryY = hasImage ? mediaY + mediaH + gap : mediaY;
  const summaryTextY = hasImage
    ? summaryY + 24 + fittedContent.size
    : summaryY + Math.max(16, Math.round(summaryH * 0.055)) + fittedContent.size;
  const centerText = (lines: string[], x: number, y: number, size: number, weight = 800, lineGap = 1.48) =>
    lines
      .map((line, index) => `<text x="${x}" y="${y + index * size * lineGap}" text-anchor="middle" font-family="Noto Sans Devanagari, Mukta, Devanagari MT, Kohinoor Devanagari, Nirmala UI, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="#fff">${escapeXml(line)}</text>`)
      .join("");
  const svg = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pageBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#150000"/><stop offset="48%" stop-color="#bd0000"/><stop offset="100%" stop-color="#250000"/></linearGradient>
      <linearGradient id="headerGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#330000"/><stop offset="48%" stop-color="#ce0000"/><stop offset="100%" stop-color="#160000"/></linearGradient>
      <linearGradient id="footerGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#050505"/><stop offset="50%" stop-color="#252525"/><stop offset="100%" stop-color="#080808"/></linearGradient>
      <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0a0"/><stop offset="45%" stop-color="#ffd700"/><stop offset="100%" stop-color="#b47a00"/></linearGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000" flood-opacity="0.42"/></filter>
      <clipPath id="photoClip"><rect x="${outerPad}" y="${mediaY}" width="${width - outerPad * 2}" height="${mediaH}" rx="14"/></clipPath>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#pageBg)"/>
    <rect x="0" y="0" width="${width}" height="${headerH}" fill="url(#headerGrad)" filter="url(#shadow)"/>
    <rect x="0" y="0" width="${width}" height="58" fill="#fff" opacity="0.1"/>
    <rect x="0" y="${headerH - 7}" width="${width}" height="7" fill="url(#goldGrad)"/>
    <circle cx="66" cy="90" r="11" fill="#ff1a1a"/>
    <text x="88" y="103" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="900" fill="#fff">LIVE</text>
    <text x="540" y="110" text-anchor="middle" font-family="Montserrat, Inter, Arial Black, Arial, sans-serif" font-size="62" font-weight="900" fill="#fff">BREAKING <tspan fill="#FFD700">NEWS</tspan></text>
    <rect x="838" y="25" width="194" height="124" rx="14" fill="#111" opacity="0.9" stroke="url(#goldGrad)" stroke-width="2"/>
    <rect x="846" y="32" width="178" height="42" rx="9" fill="#fff" opacity="0.08"/>
    <text x="935" y="69" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="25" font-weight="900" fill="#fff">SKS NEWS</text>
    <text x="935" y="101" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="23" font-weight="900" fill="#FFD700">24×7</text>
    <text x="935" y="127" text-anchor="middle" font-family="Noto Sans Devanagari, Mukta, Arial, sans-serif" font-size="14" font-weight="800" fill="#f2f2f2">सच के साथ</text>
    <text x="540" y="152" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="800" fill="#FFD700">${escapeXml(displayDate)}</text>

    <rect x="${outerPad}" y="${labelY}" width="${width - outerPad * 2}" height="${labelH}" rx="12" fill="#1b0505" opacity="0.72" stroke="#FFD700" stroke-opacity="0.28"/>
    <text x="540" y="${labelY + Math.round(labelH * 0.68)}" text-anchor="middle" font-family="Noto Sans Devanagari, Mukta, Arial, sans-serif" font-size="39" font-weight="900" fill="#fff">बड़ी खबर</text>

    ${
      imageDataUrl
        ? `<rect x="${outerPad}" y="${mediaY}" width="${width - outerPad * 2}" height="${mediaH}" rx="14" fill="#000" filter="url(#shadow)"/>
           <image href="${imageDataUrl}" x="${outerPad}" y="${mediaY}" width="${width - outerPad * 2}" height="${mediaH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#photoClip)"/>`
        : ""
    }
    <rect x="${outerPad}" y="${summaryY}" width="${width - outerPad * 2}" height="${summaryH}" rx="14" fill="#150000" opacity="0.58" stroke="#fff" stroke-opacity="0.14"/>
    ${centerText(fittedContent.lines, 540, summaryTextY, fittedContent.size, 650, summaryLineGap)}

    <rect x="0" y="${height - footerH}" width="${width}" height="${footerH}" fill="url(#footerGrad)" filter="url(#shadow)"/>
    <rect x="0" y="${height - footerH}" width="${width}" height="4" fill="url(#goldGrad)"/>
    <text x="${outerPad}" y="${height - 58}" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800" fill="#fff">www.sksnews24x7.com</text>
    <circle cx="468" cy="${height - 64}" r="14" fill="#1877F2"/><text x="468" y="${height - 59}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">f</text>
    <circle cx="504" cy="${height - 64}" r="14" fill="#25D366"/><text x="504" y="${height - 59}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">W</text>
    <circle cx="540" cy="${height - 64}" r="14" fill="#000"/><text x="540" y="${height - 59}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">X</text>
    <circle cx="576" cy="${height - 64}" r="14" fill="#FF0000"/><text x="576" y="${height - 59}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">▶</text>
    <circle cx="612" cy="${height - 64}" r="14" fill="#cc2366"/><text x="612" y="${height - 59}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">⊡</text>
    <text x="${width - outerPad}" y="${height - 70}" text-anchor="end" font-family="Montserrat, Arial Black, Arial, sans-serif" font-size="25" font-weight="900" fill="#FFD700">SKS NEWS 24×7</text>
    <text x="${width - outerPad}" y="${height - 36}" text-anchor="end" font-family="Noto Sans Devanagari, Arial, sans-serif" font-size="16" font-weight="800" fill="#fff">सच के साथ</text>
  </svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  return {
    id: `browser-local-${Date.now()}`,
    outputType: "POSTER",
    headline,
    summary: "Browser fallback poster generated locally.",
    fullContent: bodyCopy,
    posterPngUrl: url,
    posterJpgUrl: url,
    outputMp4Url: null
  };
}

export function GeneratorForm() {
  const [newsDate, setNewsDate] = useState(todayInputValue);
  const [newsContent, setNewsContent] = useState("");
  const [mediaPreview, setMediaPreview] = useState<{ url: string; type: "image" | "video"; name: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedPost | null>(null);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview.url);
    };
  }, [mediaPreview]);

  function onMediaChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setMediaPreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      if (!file) return null;
      return {
        url: URL.createObjectURL(file),
        type: file.type.startsWith("video/") ? "video" : "image",
        name: file.name
      };
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const media = formData.get("media");
    formData.delete("image");
    formData.delete("video");
    if (media instanceof File && media.size > 0) {
      if (media.type.startsWith("video/")) formData.set("video", media);
      else formData.set("image", media);
    }
    const hasVideo = formData.get("video") instanceof File && (formData.get("video") as File).size > 0;

    try {
      const response = await fetch("/api/generate", { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({ error: "Server returned an invalid response." }));
      if (!response.ok) {
        setError(payload.error || "Generation failed");
        return;
      }
      setResult(payload);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Server generation failed.";
      if (hasVideo) {
        setError(`Video generation failed: ${message}`);
        return;
      }
      setResult(await makeLocalPoster(formData));
      setError("Server generation is unavailable, so a local poster was created in the browser.");
    } finally {
      setLoading(false);
    }
  }

  const previewPoints = (
    newsContent.trim()
      ? newsContent
          .replace(/\s+/g, " ")
          .trim()
          .split(/(?<=[।.!?])\s+/)
          .filter(Boolean)
      : ["पूरी खबर यहाँ लिखें..."]
  );

  return (
    <div className="space-y-6 lg:col-span-2">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardHeader>
            <CardTitle>Create Breaking News</CardTitle>
            <p className="text-sm text-muted-foreground">Upload text, an image, or a video. The output always keeps SKS News 24x7 branding fixed.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="newsDate" className="flex items-center gap-2">
                    <CalendarDays className="size-4" />
                    News Date
                  </Label>
                  <Input id="newsDate" name="newsDate" type="date" required value={newsDate} onChange={(event) => setNewsDate(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="aspectRatio">Output Size</Label>
                  <select id="aspectRatio" name="aspectRatio" className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                    <option value="VERTICAL">1080 x 1920</option>
                    <option value="SQUARE">1080 x 1080</option>
                    <option value="LANDSCAPE">1920 x 1080</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="media" className="flex items-center gap-2">
                  <ImageIcon className="size-4" />
                  <Video className="size-4" />
                  Photo / Video Upload
                </Label>
                <Input id="media" name="media" type="file" accept="image/*,video/*" onChange={onMediaChange} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="newsContent">News Content</Label>
                <Textarea
                  id="newsContent"
                  name="newsContent"
                  rows={6}
                  placeholder="पूरी खबर यहाँ लिखें..."
                  value={newsContent}
                  onChange={(event) => setNewsContent(event.target.value)}
                />
              </div>

              {error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Generate
              </Button>
            </form>
          </CardContent>
        </Card>

        <aside className="flex justify-center">
          <div
            id="news-card"
            className="flex h-[min(760px,calc(100vh-120px))] min-h-[560px] w-full max-w-[420px] flex-col overflow-hidden rounded-[14px] bg-[linear-gradient(135deg,#150000_0%,#bd0000_48%,#250000_100%)] font-['Noto_Sans_Devanagari',Arial,sans-serif] shadow-2xl ring-1 ring-black/30 max-[380px]:min-h-[520px] lg:w-[420px]"
          >
            <section className="grid h-[8%] min-h-[58px] w-full grid-cols-[56px_minmax(0,1fr)_64px] items-center gap-1.5 bg-[linear-gradient(90deg,#330000_0%,#ce0000_48%,#160000_100%)] px-2.5 shadow-lg sm:grid-cols-[74px_minmax(0,1fr)_78px] sm:gap-2 sm:px-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#ff1a1a]" />
                <span className="font-['Inter',Arial,sans-serif] text-[11px] font-black text-white sm:text-[13px]">LIVE</span>
              </div>
              <div className="min-w-0 text-center">
                <div className="truncate font-['Montserrat',Inter,Arial,sans-serif] text-[clamp(15px,4.8vw,28px)] font-black leading-none tracking-normal text-white sm:tracking-wide">
                  BREAKING <span className="text-[#FFD700]">NEWS</span>
                </div>
                <div className="mt-1 truncate text-[10px] font-extrabold text-[#FFD700]">{formatCardDate(newsDate)}</div>
              </div>
              <div className="rounded-md border border-[#FFD700]/80 bg-black/70 px-1 py-1 text-center shadow-[0_0_18px_rgba(255,215,0,0.22)] sm:rounded-lg sm:px-1.5">
                <span className="block text-[7px] font-black leading-tight text-white sm:text-[9px]">SKS NEWS</span>
                <span className="block text-[9px] font-black leading-tight text-[#FFD700] sm:text-[11px]">24×7</span>
                <span className="block text-[6px] font-bold leading-tight text-white/85 sm:text-[8px]">सच के साथ</span>
              </div>
            </section>

            <section className="mx-3 mt-2 flex h-[3%] min-h-[24px] shrink-0 items-center justify-center rounded-md border border-[#FFD700]/25 bg-black/45 text-center shadow-md">
              <div className="font-['Noto_Sans_Devanagari',Mukta,sans-serif] text-[20px] font-black leading-none text-white">
                बड़ी खबर
              </div>
            </section>

            {mediaPreview ? (
              <section className="min-h-0 flex-[0_0_52%] px-3 pt-2">
                <div className="relative h-full overflow-hidden rounded-xl bg-black shadow-2xl">
                  {mediaPreview.type === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaPreview.url} alt={mediaPreview.name} className="h-full w-full object-cover" onError={() => setMediaPreview(null)} />
                  ) : (
                    <>
                      <video src={mediaPreview.url} controls className="h-full w-full bg-black object-cover" />
                      <span className="pointer-events-none absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-xl font-black text-white ring-2 ring-white/70">
                        ▶
                      </span>
                    </>
                  )}
                </div>
              </section>
            ) : null}

            <section
              className={`${mediaPreview ? "min-h-[35%] shrink-0 px-3 py-2 text-[clamp(16px,3.4vw,22px)]" : "min-h-0 flex-1 px-3 py-4 text-[clamp(36px,9vw,64px)]"} mx-3 my-2 overflow-hidden rounded-xl border border-white/10 bg-black/45 text-left font-['Noto_Sans_Devanagari',Mukta,sans-serif] font-semibold leading-[1.85] tracking-wide text-white break-words whitespace-pre-wrap [overflow-wrap:anywhere]`}
              style={{ wordBreak: "break-word" }}
            >
              <div className={`${mediaPreview ? "space-y-2" : "flex h-full flex-col justify-start space-y-6 pt-2"} mx-auto max-w-[84%]`}>
                {previewPoints.map((point, index) => (
                  <p key={`${point}-${index}`}>{mediaPreview ? `• ${point}` : point}</p>
                ))}
              </div>
            </section>

            <section className="grid h-[6%] min-h-[44px] grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[linear-gradient(90deg,#050505_0%,#252525_50%,#080808_100%)] px-3 text-white">
              <span className="text-[10px] font-extrabold text-white/90">sksnews24x7.com</span>
              <div className="flex items-center justify-center gap-1.5">
                <span className="flex size-5 items-center justify-center rounded-full bg-[#1877F2] text-[10px] font-black text-white">f</span>
                <span className="flex size-5 items-center justify-center rounded-full bg-[#25D366] text-[10px] font-black text-white">W</span>
                <span className="flex size-5 items-center justify-center rounded-full bg-black text-[10px] font-black text-white">X</span>
                <span className="flex size-5 items-center justify-center rounded-full bg-[#FF0000] text-[10px] font-black text-white">▶</span>
                <span className="flex size-5 items-center justify-center rounded-full bg-[linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)] text-[10px] font-black text-white">⊡</span>
              </div>
              <span className="text-right text-[11px] font-black leading-tight text-[#FFD700]">
                SKS NEWS 24×7
                <span className="block text-[9px] text-white">सच के साथ</span>
              </span>
            </section>
          </div>
        </aside>
      </div>

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle>Generated Breaking News</CardTitle>
            <p className="text-sm text-muted-foreground">{result.summary}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.outputType === "POSTER" && result.posterPngUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={result.posterPngUrl}
                alt="Generated breaking news poster"
                className="max-h-[720px] max-w-full rounded-md border object-contain"
              />
            ) : null}
            {result.outputType === "VIDEO" && result.outputMp4Url ? (
              <video src={result.outputMp4Url} controls className="max-h-[720px] max-w-full rounded-md border" />
            ) : null}
            <div className="flex flex-wrap gap-3">
              {result.posterPngUrl ? (
                <Button asChild variant="outline">
                  <a href={result.posterPngUrl} download>
                    <Download className="size-4" /> PNG
                  </a>
                </Button>
              ) : null}
              {result.posterJpgUrl ? (
                <Button asChild variant="outline">
                  <a href={result.posterJpgUrl} download>
                    <Download className="size-4" /> JPG
                  </a>
                </Button>
              ) : null}
              {result.outputMp4Url ? (
                <Button asChild variant="outline">
                  <a href={result.outputMp4Url} download>
                    <Download className="size-4" /> MP4
                  </a>
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
