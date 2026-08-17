import { NextResponse } from "next/server";

const FACEBOOK_PROFILE_URL = "https://www.facebook.com/sumit.sharma.376695";
const FALLBACK_HEADLINE = "Sumit Sharma की ताजा फेसबुक अपडेट";

function decodeHtml(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (_, code: string) => String.fromCharCode(Number.parseInt(code, 16)));
}

function cleanCaption(value: string) {
  return decodeHtml(value)
    .replace(/\s+/g, " ")
    .replace(/^Log in or sign up to view.*$/i, "")
    .replace(/^See posts, photos and more on Facebook\.?$/i, "")
    .trim()
    .slice(0, 180);
}

function extractMeta(html: string, property: string) {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+name=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${escaped}["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${escaped}["'][^>]*>`, "i")
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern)?.[1];
    if (match) return cleanCaption(match);
  }

  return "";
}

function extractFirstPostUrl(html: string) {
  const permalink = html.match(/https:\/\/www\.facebook\.com\/[^"'<>]+\/posts\/[^"'<>\\]+/i)?.[0];
  const story = html.match(/https:\/\/www\.facebook\.com\/story\.php\?[^"'<>\\]+/i)?.[0];
  return decodeHtml(permalink || story || FACEBOOK_PROFILE_URL);
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const response = await fetch(FACEBOOK_PROFILE_URL, {
      cache: "no-store",
      headers: {
        accept: "text/html,application/xhtml+xml",
        "accept-language": "hi-IN,hi;q=0.9,en;q=0.8",
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
      }
    });

    if (!response.ok) {
      throw new Error(`Facebook returned ${response.status}`);
    }

    const html = await response.text();
    const headline =
      extractMeta(html, "og:description") ||
      extractMeta(html, "description") ||
      extractMeta(html, "twitter:description") ||
      FALLBACK_HEADLINE;

    const safeHeadline = cleanCaption(headline) || FALLBACK_HEADLINE;

    return NextResponse.json({
      ok: safeHeadline !== FALLBACK_HEADLINE,
      headline: safeHeadline,
      url: extractFirstPostUrl(html),
      profileUrl: FACEBOOK_PROFILE_URL,
      fetchedAt: new Date().toISOString()
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      headline: FALLBACK_HEADLINE,
      url: FACEBOOK_PROFILE_URL,
      profileUrl: FACEBOOK_PROFILE_URL,
      error: error instanceof Error ? error.message : "Unable to fetch Facebook profile",
      fetchedAt: new Date().toISOString()
    });
  }
}
