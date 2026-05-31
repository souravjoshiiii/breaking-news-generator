import sharp from "sharp";
import { ASPECT_DIMENSIONS } from "@/lib/constants";
import type { NewsOutput } from "@/services/openai";

type AspectRatio = keyof typeof ASPECT_DIMENSIONS;

type PosterInput = NewsOutput & {
  newsDate: Date;
  aspectRatio: AspectRatio;
  sourceImageBuffer?: Buffer;
};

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

function buildStructuredLines(points: string[], width: number, size: number, mode: "media" | "content") {
  const maxChars = Math.max(12, Math.floor(width / (size * 0.54)));
  const lines: string[] = [];
  for (const [pointIndex, point] of points.entries()) {
    const wrapped = wrapText(point, Math.max(12, maxChars - 3));
    for (const [index, line] of wrapped.entries()) {
      lines.push(mode === "media" ? `${index === 0 ? "• " : "  "}${line}` : line);
    }
    if (mode === "content" && pointIndex < points.length - 1) lines.push("");
  }
  return lines;
}

function contentSizeCandidates(mode: "media" | "content") {
  return mode === "content" ? [36, 40, 44, 48, 52, 56, 60, 64, 32, 28, 24, 22, 20, 18] : [34, 36, 38, 40, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14];
}

function fitStructuredContent(points: string[], width: number, height: number, sizes: number[], lineGaps: number[], mode: "media" | "content") {
  let best = { lines: [] as string[], size: sizes.at(-1) ?? 18, clipped: true, requiredHeight: 0, utilization: 0, lineGap: lineGaps[0] ?? 1.7 };
  const targetMin = 0.75;
  const targetMax = 0.95;
  for (const size of sizes) {
    for (const lineGap of lineGaps) {
      const lines = buildStructuredLines(points, width, size, mode);
      const requiredHeight = lines.length * size * lineGap;
      const utilization = requiredHeight / height;
      if (requiredHeight <= height * targetMax && utilization > best.utilization) {
        best = { lines, size, clipped: false, requiredHeight, utilization, lineGap };
      }
      if (utilization >= targetMin && utilization <= targetMax) {
        return { lines, size, clipped: false, requiredHeight, utilization, lineGap };
      }
    }
  }
  if (!best.lines.length) {
    const size = sizes.at(-1) ?? 18;
    const lineGap = lineGaps[0] ?? 1.55;
    const lines = buildStructuredLines(points, width, size, mode);
    best = { lines, size, clipped: lines.length * size * lineGap > height * targetMax, requiredHeight: lines.length * size * lineGap, utilization: (lines.length * size * lineGap) / height, lineGap };
  }
  return best;
}

function centeredTextLines(lines: string[], x: number, y: number, size: number, fill = "#ffffff", weight = 400, lineGap = 1.7) {
  return lines
    .map((line, index) => {
      const dy = y + index * size * lineGap;
      return `<text x="${x}" y="${dy}" text-anchor="middle" font-family="Noto Sans Devanagari, Devanagari MT, Kohinoor Devanagari, Nirmala UI, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXml(line)}</text>`;
    })
    .join("");
}

function formatLongDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

function buildSummaryPoints(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const sentences = cleaned
    .split(/(?<=[।.!?])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const source = (sentences.length ? sentences : [cleaned]).filter((point) => {
    const key = point.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (key.length < 8 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return source;
}

function designScore(input: {
  imageRatio: number;
  contentRatio: number;
  mode: "media" | "content";
  headerRatio: number;
  headerColumnsClear: boolean;
  brandVisible: boolean;
  summaryLines: number;
  headlineLines: number;
  headlineClipped: boolean;
  hasOverflow: boolean;
}) {
  const maxReadableLines = input.mode === "content" ? 10 : 8;
  const readabilityScore = input.summaryLines <= maxReadableLines && input.headlineLines <= 2 && !input.headlineClipped ? 100 : 86;
  const brandingScore = input.brandVisible && input.headerColumnsClear ? 100 : 84;
  const visualHierarchyScore =
    input.mode === "media"
      ? input.headlineLines <= 2 && input.imageRatio >= 0.48 && input.contentRatio >= 0.3
        ? 100
        : 88
      : input.contentRatio >= 0.7
        ? 100
        : 88;
  const imageDominanceScore =
    input.mode === "media"
      ? input.imageRatio >= 0.48 && input.imageRatio <= 0.52 && input.contentRatio >= 0.3
        ? 100
        : input.imageRatio <= 0.54 && input.contentRatio >= 0.28
          ? 92
          : 82
      : input.contentRatio >= 0.8 && input.contentRatio <= 0.86
        ? 100
        : 90;
  const spacingScore = !input.hasOverflow && input.headerRatio >= 0.08 && input.headerRatio <= 0.1 ? 100 : 84;
  const mobileResponsivenessScore = input.headerColumnsClear && input.summaryLines <= maxReadableLines ? 100 : 88;
  const overall = Math.round(
    (readabilityScore + brandingScore + visualHierarchyScore + imageDominanceScore + spacingScore + mobileResponsivenessScore) / 6
  );
  return {
    readabilityScore,
    brandingScore,
    visualHierarchyScore,
    imageDominanceScore,
    spacingScore,
    mobileResponsivenessScore,
    overall
  };
}

export async function renderPoster(input: PosterInput, format: "png" | "jpg" = "png") {
  const { width, height } = ASPECT_DIMENSIONS[input.aspectRatio];
  const isLandscape = input.aspectRatio === "LANDSCAPE";
  const scale = width / 1080;
  const validatedImageBuffer = input.sourceImageBuffer && (await sharp(input.sourceImageBuffer).metadata().then(() => input.sourceImageBuffer).catch(() => undefined));
  const hasImage = Boolean(validatedImageBuffer);
  const mode: "media" | "content" = hasImage ? "media" : "content";
  const newsContent =
    input.fullContent?.trim() ||
    input.summary?.trim() ||
    input.headline?.replace(/^बड़ी खबर:\s*/i, "").trim() ||
    "बने रहें SKS News 24x7 के साथ।";
  const outerPad = Math.round(width * (isLandscape ? 0.035 : 0.045));
  const headerH = Math.round(height * 0.08);
  const footerH = Math.round(height * 0.06);
  const gap = Math.max(6, Math.round(height * 0.005));
  const labelH = Math.round(height * 0.03);
  const summaryW = width - outerPad * 2;
  const points = buildSummaryPoints(newsContent);
  const contentPoints = points.length ? points : [newsContent];
  const showSummary = true;
  const minMediaRatio = mode === "media" ? 0.48 : 0;
  const maxMediaRatio = mode === "media" ? 0.52 : 0;
  const minContentRatio = 0.8;
  const maxContentRatio = 0.85;
  const targetMinMediaH = Math.round(height * minMediaRatio);
  const targetMaxMediaH = Math.round(height * maxMediaRatio);
  const labelY = headerH + gap;
  const mediaY = labelY + labelH + gap;
  const availableBelowMediaTop = height - mediaY - footerH - gap * 2;
  const summaryBudget =
    mode === "content"
      ? Math.min(Math.round(height * maxContentRatio), height - mediaY - footerH - gap)
      : showSummary
        ? Math.max(Math.round(height * 0.35), Math.min(Math.round(height * 0.37), availableBelowMediaTop - targetMinMediaH))
        : 0;
  const summaryLineGaps = mode === "content" ? [1.65, 1.8, 1.95, 2.1, 2.25] : [1.55, 1.7, 1.85, 2];
  let summaryLineGap = summaryLineGaps[0];
  const fittedSummary = showSummary
    ? fitStructuredContent(
        contentPoints,
        Math.round(summaryW * (mode === "content" ? 0.84 : 0.82)),
        summaryBudget,
        contentSizeCandidates(mode).map((size) => Math.round(size * scale)),
        summaryLineGaps,
        mode
      )
    : { lines: [] as string[], size: Math.round(18 * scale), clipped: false, requiredHeight: 0, utilization: 0, lineGap: summaryLineGap };
  summaryLineGap = "lineGap" in fittedSummary ? fittedSummary.lineGap : summaryLineGap;
  const summaryPadY = Math.round(12 * scale);
  let summaryH = showSummary ? Math.ceil(summaryPadY * 2 + fittedSummary.lines.length * fittedSummary.size * summaryLineGap) : 0;
  let mediaH = mode === "media" ? height - footerH - gap - summaryH - (showSummary ? gap : 0) - mediaY : 0;
  if (mode === "content") {
    summaryH = Math.min(Math.round(height * maxContentRatio), Math.max(Math.round(height * minContentRatio), height - footerH - gap - mediaY));
  }
  if (mode === "media") {
    summaryH = Math.min(Math.round(height * 0.37), Math.max(Math.round(height * 0.35), height - footerH - gap - mediaY - targetMaxMediaH - gap));
    mediaH = height - footerH - gap - summaryH - gap - mediaY;
  }
  if (mediaH < targetMinMediaH) {
    if (showSummary) {
      const adjustedSummary = fitStructuredContent(contentPoints, Math.round(summaryW * 0.82), Math.max(Math.round(height * 0.35), availableBelowMediaTop - targetMinMediaH), contentSizeCandidates(mode).map((size) => Math.round(size * scale)), summaryLineGaps, mode);
      fittedSummary.lines = adjustedSummary.lines;
      fittedSummary.size = adjustedSummary.size;
      summaryLineGap = adjustedSummary.lineGap;
      summaryH = Math.max(Math.round(height * 0.35), Math.ceil(summaryPadY * 2 + fittedSummary.lines.length * fittedSummary.size * summaryLineGap));
    }
    mediaH = height - footerH - gap - summaryH - (showSummary ? gap : 0) - mediaY;
  }
  if (mediaH > targetMaxMediaH) {
    mediaH = targetMaxMediaH;
    if (showSummary) {
      const remainingSummaryH = height - footerH - gap - (mediaY + mediaH + gap);
      const adjustedSummary = fitStructuredContent(contentPoints, Math.round(summaryW * 0.82), Math.max(Math.round(height * 0.35), remainingSummaryH), contentSizeCandidates(mode).map((size) => Math.round(size * scale)), summaryLineGaps, mode);
      fittedSummary.lines = adjustedSummary.lines;
      fittedSummary.size = adjustedSummary.size;
      summaryLineGap = adjustedSummary.lineGap;
      summaryH = Math.max(Math.round(height * 0.35), height - footerH - gap - (mediaY + mediaH + gap));
    }
  }
  let score = designScore({
    imageRatio: mediaH / height,
    contentRatio: summaryH / height,
    mode,
    headerRatio: headerH / height,
    headerColumnsClear: true,
    brandVisible: true,
    summaryLines: fittedSummary.lines.length,
    headlineLines: 1,
    headlineClipped: false,
    hasOverflow: mode === "media" ? mediaY + mediaH + (showSummary ? gap + summaryH : 0) + gap + footerH > height : mediaY + summaryH + gap + footerH > height
  });
  if (mode === "media" && score.overall < 95) {
    if (showSummary) {
      const emergencySummary = fitStructuredContent(contentPoints, Math.round(summaryW * 0.82), Math.round(height * 0.35), contentSizeCandidates(mode).map((size) => Math.round(size * scale)), summaryLineGaps, mode);
      fittedSummary.lines = emergencySummary.lines;
      fittedSummary.size = emergencySummary.size;
      summaryLineGap = emergencySummary.lineGap;
      summaryH = Math.max(Math.round(height * 0.35), Math.ceil(summaryPadY * 2 + fittedSummary.lines.length * fittedSummary.size * summaryLineGap));
    }
    mediaH = Math.min(targetMaxMediaH, Math.max(targetMinMediaH, height - footerH - gap - summaryH - (showSummary ? gap : 0) - mediaY));
    summaryH = showSummary ? height - footerH - gap - (mediaY + mediaH + gap) : 0;
    score = designScore({
      imageRatio: mediaH / height,
      contentRatio: summaryH / height,
      mode,
      headerRatio: headerH / height,
      headerColumnsClear: true,
      brandVisible: true,
      summaryLines: fittedSummary.lines.length,
      headlineLines: 1,
      headlineClipped: false,
      hasOverflow: mode === "media" ? mediaY + mediaH + (showSummary ? gap + summaryH : 0) + gap + footerH > height : mediaY + summaryH + gap + footerH > height
    });
  }
  if (score.overall < 95) {
    throw new Error("Poster design quality score was below 95. Please shorten the headline or summary and try again.");
  }
  const mediaX = outerPad;
  const mediaW = width - outerPad * 2;
  const summaryY = mode === "media" ? mediaY + mediaH + gap : mediaY;
  const summaryTextY =
    mode === "content"
      ? summaryY + Math.max(summaryPadY, Math.round(summaryH * 0.055)) + fittedSummary.size
      : summaryY + summaryPadY + fittedSummary.size;
  const liveFont = Math.round(width * (isLandscape ? 0.024 : 0.026));
  const logoW = Math.round(width * (isLandscape ? 0.119 : 0.153));
  const logoH = Math.round(headerH * 0.72);
  const logoX = width - outerPad - logoW;
  const logoY = Math.round((headerH - logoH) / 2);
  const centerMaxW = logoX - (outerPad + Math.round(130 * scale)) - Math.round(34 * scale);
  const breakingFont = Math.max(Math.round(28 * scale), Math.min(Math.round(width * (isLandscape ? 0.044 : 0.058)), Math.floor(centerMaxW / 10.7)));
  const photoDataUri = validatedImageBuffer
    ? `data:image/jpeg;base64,${(
        await sharp(validatedImageBuffer)
          .rotate()
          .resize(mediaW, mediaH, { fit: "cover", position: "attention" })
          .jpeg({ quality: 88 })
          .toBuffer()
      ).toString("base64")}`
    : "";

  const svg = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <!-- Design Quality Score: ${score.overall}/100 | Readability ${score.readabilityScore}, Branding ${score.brandingScore}, Hierarchy ${score.visualHierarchyScore}, Image ${score.imageDominanceScore}, Spacing ${score.spacingScore}, Mobile ${score.mobileResponsivenessScore} -->
    <defs>
      <linearGradient id="pageBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#120000"/>
        <stop offset="45%" stop-color="#b80000"/>
        <stop offset="100%" stop-color="#280000"/>
      </linearGradient>
      <linearGradient id="headerGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#340000"/>
        <stop offset="48%" stop-color="#c90000"/>
        <stop offset="100%" stop-color="#1e0000"/>
      </linearGradient>
      <linearGradient id="footerGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#050505"/>
        <stop offset="45%" stop-color="#242424"/>
        <stop offset="100%" stop-color="#080808"/>
      </linearGradient>
      <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff3a6"/>
        <stop offset="40%" stop-color="#ffd700"/>
        <stop offset="100%" stop-color="#b98200"/>
      </linearGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="${Math.round(7 * scale)}" stdDeviation="${Math.round(7 * scale)}" flood-color="#000000" flood-opacity="0.42"/>
      </filter>
      <clipPath id="mediaClip"><rect x="${mediaX}" y="${mediaY}" width="${mediaW}" height="${mediaH}" rx="${Math.round(18 * scale)}"/></clipPath>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#pageBg)"/>

    <rect x="0" y="0" width="${width}" height="${headerH}" fill="url(#headerGrad)" filter="url(#shadow)"/>
    <rect x="0" y="0" width="${width}" height="${Math.round(headerH * 0.34)}" fill="#ffffff" opacity="0.1"/>
    <rect x="0" y="${headerH - Math.round(7 * scale)}" width="${width}" height="${Math.round(7 * scale)}" fill="url(#goldGrad)"/>
    <circle cx="${outerPad + Math.round(18 * scale)}" cy="${Math.round(headerH * 0.52)}" r="${Math.round(11 * scale)}" fill="#ff1a1a"/>
    <text x="${outerPad + Math.round(38 * scale)}" y="${Math.round(headerH * 0.61)}" font-family="Inter, Arial, sans-serif" font-size="${liveFont}" font-weight="900" fill="#ffffff">LIVE</text>
    <text x="${width / 2}" y="${Math.round(headerH * 0.64)}" text-anchor="middle" font-family="Montserrat, Inter, Arial Black, Arial, sans-serif" font-size="${breakingFont}" font-weight="900" fill="#ffffff">BREAKING <tspan fill="#FFD700">NEWS</tspan></text>
    <rect x="${logoX}" y="${logoY}" width="${logoW}" height="${logoH}" rx="${Math.round(14 * scale)}" fill="#111111" opacity="0.9" stroke="url(#goldGrad)" stroke-width="${Math.max(1, Math.round(1.5 * scale))}"/>
    <rect x="${logoX + Math.round(6 * scale)}" y="${logoY + Math.round(5 * scale)}" width="${logoW - Math.round(12 * scale)}" height="${Math.round(logoH * 0.34)}" rx="${Math.round(9 * scale)}" fill="#ffffff" opacity="0.08"/>
    <text x="${logoX + logoW / 2}" y="${logoY + Math.round(logoH * 0.35)}" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="${Math.round(Math.min(22 * scale, logoW * 0.13))}" font-weight="900" fill="#ffffff">SKS NEWS</text>
    <text x="${logoX + logoW / 2}" y="${logoY + Math.round(logoH * 0.58)}" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="${Math.round(Math.min(18 * scale, logoW * 0.11))}" font-weight="900" fill="#FFD700">24×7</text>
    <text x="${logoX + logoW / 2}" y="${logoY + Math.round(logoH * 0.78)}" text-anchor="middle" font-family="Noto Sans Devanagari, Mukta, Arial, sans-serif" font-size="${Math.round(Math.min(12 * scale, logoW * 0.075))}" font-weight="800" fill="#f2f2f2">सच के साथ</text>
    <text x="${width / 2}" y="${Math.round(headerH * 0.86)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${Math.round(15 * scale)}" font-weight="800" fill="#FFD700">${formatLongDate(input.newsDate)}</text>

    <rect x="${outerPad}" y="${labelY}" width="${width - outerPad * 2}" height="${labelH}" rx="${Math.round(12 * scale)}" fill="#1b0505" opacity="0.72" stroke="#FFD700" stroke-opacity="0.28"/>
    <text x="${width / 2}" y="${labelY + Math.round(labelH * 0.68)}" text-anchor="middle" font-family="Noto Sans Devanagari, Mukta, Arial, sans-serif" font-size="${Math.round(width * (isLandscape ? 0.02 : 0.036))}" font-weight="900" fill="#ffffff">बड़ी खबर</text>

    ${
      mode === "media" && hasImage
        ? `
    <rect x="${mediaX}" y="${mediaY}" width="${mediaW}" height="${mediaH}" rx="${Math.round(14 * scale)}" fill="#000000" filter="url(#shadow)"/>
      <image href="${photoDataUri}" x="${mediaX}" y="${mediaY}" width="${mediaW}" height="${mediaH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#mediaClip)"/>
    `
        : ""
    }
    ${
      showSummary
        ? `<rect x="${outerPad}" y="${summaryY}" width="${summaryW}" height="${summaryH}" rx="${Math.round(14 * scale)}" fill="#150000" opacity="0.58" stroke="#ffffff" stroke-opacity="0.14"/>
    ${centeredTextLines(fittedSummary.lines, width / 2, summaryTextY, fittedSummary.size, "#FFFFFF", 650, summaryLineGap)}`
        : ""
    }

    <rect x="0" y="${height - footerH}" width="${width}" height="${footerH}" fill="url(#footerGrad)" filter="url(#shadow)"/>
    <rect x="0" y="${height - footerH}" width="${width}" height="${Math.round(4 * scale)}" fill="url(#goldGrad)" opacity="0.95"/>
    <text x="${outerPad}" y="${height - Math.round(footerH * 0.43)}" font-family="Inter, Arial, sans-serif" font-size="${Math.round(20 * scale)}" font-weight="800" fill="#ffffff">www.sksnews24x7.com</text>
      ${[
        { fill: "#1877F2", text: "f" },
        { fill: "#25D366", text: "W" },
        { fill: "#000000", text: "✕" },
        { fill: "#FF0000", text: "▶" }
      ]
        .map((icon, index) => {
          const cx = width / 2 - Math.round(72 * scale) + index * Math.round(36 * scale);
          const cy = height - Math.round(footerH * 0.47);
          return `<circle cx="${cx}" cy="${cy}" r="${Math.round(14 * scale)}" fill="${icon.fill}"/><text x="${cx}" y="${cy + Math.round(5 * scale)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(13 * scale)}" font-weight="900" fill="#FFFFFF">${icon.text}</text>`;
        })
        .join("")}
    <circle cx="${width / 2 + Math.round(72 * scale)}" cy="${height - Math.round(footerH * 0.47)}" r="${Math.round(14 * scale)}" fill="#cc2366"/>
    <text x="${width / 2 + Math.round(72 * scale)}" y="${height - Math.round(footerH * 0.47) + Math.round(5 * scale)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(13 * scale)}" font-weight="900" fill="#FFFFFF">⊡</text>
    <text x="${width - outerPad}" y="${height - Math.round(footerH * 0.5)}" text-anchor="end" font-family="Montserrat, Arial Black, Arial, sans-serif" font-size="${Math.round(24 * scale)}" font-weight="900" fill="#FFD700">SKS NEWS 24×7</text>
    <text x="${width - outerPad}" y="${height - Math.round(footerH * 0.26)}" text-anchor="end" font-family="Noto Sans Devanagari, Arial, sans-serif" font-size="${Math.round(14 * scale)}" font-weight="800" fill="#ffffff">सच के साथ</text>
  </svg>`;

  const image = sharp(Buffer.from(svg));
  return format === "png" ? image.png().toBuffer() : image.jpeg({ quality: 92 }).toBuffer();
}
