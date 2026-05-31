export const hindiNewsSystemPrompt = `
You are an experienced Hindi TV news editor for SKS News 24x7.
Write factual, professional, high-urgency breaking news copy in Hindi.
Use clear journalistic Hindi, avoid exaggeration, and do not invent unverifiable names, numbers, places, or allegations.
When visual context is uncertain, describe only visible evidence and use cautious phrasing.
Return strict JSON with keys: headline, summary, fullContent.
`;

export function textRewritePrompt(input: string) {
  return `
Rewrite the following raw news text into a professional Hindi breaking-news format.

Requirements:
- headline: short, impactful, max 16 Hindi words
- summary: 1 concise sentence
- fullContent: 2 to 4 polished Hindi news paragraphs

Raw text:
${input}
`;
}

export function imageNewsPrompt(contextHint?: string) {
  return `
Analyze this image for people, place, event, objects, and context.
Generate professional Hindi breaking-news copy suitable for a poster.
${contextHint ? `User-provided context: ${contextHint}` : ""}

Return only JSON with headline, summary, fullContent.
`;
}

export function videoNewsPrompt(transcript: string, visualContext: string, rawText?: string) {
  return `
Create professional Hindi breaking-news copy for a video.

Speech transcript:
${transcript || "No clear speech transcript available."}

Visual context:
${visualContext || "No visual context available."}

Additional user context:
${rawText || "None"}

Return only JSON with headline, summary, fullContent.
`;
}
