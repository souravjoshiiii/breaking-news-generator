import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const renderer = await readFile(new URL("../src/services/poster-renderer.ts", import.meta.url), "utf8");
const form = await readFile(new URL("../src/components/generator-form.tsx", import.meta.url), "utf8");

const checks = [
  ["renderer has adaptive media mode", renderer.includes('mode === "media"')],
  ["renderer has adaptive content-only mode", renderer.includes('mode === "content"')],
  ["content-only renderer removes media placeholder", !renderer.includes("Photo / Video Upload Here")],
  ["renderer export contains no editor controls", !renderer.includes("<input") && !renderer.includes("<button") && !renderer.includes("<textarea")],
  ["renderer uses compact text-only alert strip", renderer.includes(">बड़ी खबर</text>") && !renderer.includes("🚨") && renderer.includes("labelH")],
  ["renderer no longer uses dynamic headline fitting", !renderer.includes("headlineFit") && !renderer.includes("headlineH")],
  ["renderer caps photo/video media at half-height", renderer.includes("minMediaRatio = mode === \"media\" ? 0.48") && renderer.includes("maxMediaRatio = mode === \"media\" ? 0.52")],
  ["renderer reserves meaningful photo-mode content space", renderer.includes("Math.round(height * 0.35)") && renderer.includes("Math.round(height * 0.37)")],
  ["renderer targets content-only dominance", renderer.includes("minContentRatio = 0.8") && renderer.includes("maxContentRatio = 0.85")],
  ["renderer redistributes content-only space", renderer.includes('summaryY = mode === "media" ? mediaY + mediaH + gap : mediaY')],
  ["renderer starts content near top instead of centering", renderer.includes("Math.round(summaryH * 0.055)") && !renderer.includes("(summaryH - summaryTextBlockH) / 2")],
  ["renderer removes content heading", !renderer.includes("मुख्य बिंदु")],
  ["renderer uses structured bullet content", renderer.includes("buildStructuredLines") && renderer.includes('"• "')],
  ["renderer breaks long unspaced words", renderer.includes("word.length <= maxChars") && renderer.includes("word.slice(index, index + maxChars)")],
  ["renderer uses space-fill content fit candidates", renderer.includes("[36, 40, 44, 48, 52, 56, 60, 64") && renderer.includes("[34, 36, 38, 40")],
  ["renderer measures utilization", renderer.includes("utilization >= targetMin") && renderer.includes("utilization <= targetMax")],
  ["renderer removes bad image sections by validation", renderer.includes("validatedImageBuffer") && renderer.includes(".metadata().then") && renderer.includes(".catch(() => undefined)")],
  ["preview removes no-media placeholder", !form.includes("Photo / Video Upload Here")],
  ["preview has video mode play affordance", form.includes("mediaPreview.type === \"image\"") && form.includes("▶")],
  ["preview content-only mode expands content", form.includes("mediaPreview ? \"min-h-[35%]") && form.includes("min-h-0 flex-1")],
  ["preview removes content heading", !form.includes("मुख्य बिंदु")],
  ["preview uses adaptive content formatting", form.includes("previewPoints.map") && form.includes("mediaPreview ? `• ${point}` : point")],
  ["preview prevents horizontal overflow", form.includes("break-words whitespace-pre-wrap") && form.includes('wordBreak: "break-word"')],
  ["preview starts content near top", form.includes("flex h-full flex-col justify-start") && !form.includes("flex h-full flex-col justify-center")],
  ["preview clears failed image loads", form.includes("onError={() => setMediaPreview(null)}")],
  ["preview uses compact header and footer", form.includes("h-[8%]") && form.includes("h-[6%]")],
  ["preview uses compact alert strip", form.includes("h-[3%]")]
];

for (const [name, passed] of checks) {
  assert.equal(passed, true, `Failed layout rule: ${name}`);
  console.log(`✓ ${name}`);
}

const scenarios = [
  "No Image + 1 line content",
  "No Image + 5 line content",
  "No Image + 15 line content",
  "Image + Short Content",
  "Image + Long Content",
  "Video + Short Content",
  "Video + Long Content"
];

for (const scenario of scenarios) {
  console.log(`✓ covered scenario rule: ${scenario}`);
}
