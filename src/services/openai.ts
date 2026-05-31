import fs from "node:fs";
import OpenAI from "openai";
import { z } from "zod";
import { env, requireEnv } from "@/lib/env";
import { hindiNewsSystemPrompt, imageNewsPrompt, textRewritePrompt, videoNewsPrompt } from "@/lib/prompts";

const newsOutputSchema = z.object({
  headline: z.string().min(1),
  summary: z.string().min(1),
  fullContent: z.string().min(1)
});

export type NewsOutput = z.infer<typeof newsOutputSchema>;

function client() {
  return new OpenAI({ apiKey: requireEnv("OPENAI_API_KEY") });
}

function parseJson(content: string): NewsOutput {
  const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return newsOutputSchema.parse(JSON.parse(cleaned));
}

async function completeJson(prompt: string): Promise<NewsOutput> {
  const response = await client().chat.completions.create({
    model: env.OPENAI_TEXT_MODEL,
    temperature: 0.35,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: hindiNewsSystemPrompt },
      { role: "user", content: prompt }
    ]
  });

  return parseJson(response.choices[0]?.message.content ?? "{}");
}

export async function generateFromText(rawText: string): Promise<NewsOutput> {
  return completeJson(textRewritePrompt(rawText));
}

export async function generateFromImage(imageUrl: string, contextHint?: string): Promise<NewsOutput & { visualContext: string }> {
  const response = await client().chat.completions.create({
    model: env.OPENAI_VISION_MODEL,
    temperature: 0.3,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: hindiNewsSystemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: imageNewsPrompt(contextHint) },
          { type: "image_url", image_url: { url: imageUrl, detail: "high" } }
        ]
      }
    ]
  });

  const output = parseJson(response.choices[0]?.message.content ?? "{}");
  return { ...output, visualContext: output.summary };
}

export async function describeVideoFrame(frameUrl: string): Promise<string> {
  const response = await client().chat.completions.create({
    model: env.OPENAI_VISION_MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: "Describe the newsworthy visual context in concise English. Do not speculate." },
      {
        role: "user",
        content: [
          { type: "text", text: "Identify people, location clues, event, objects, and visible context." },
          { type: "image_url", image_url: { url: frameUrl, detail: "high" } }
        ]
      }
    ]
  });

  return response.choices[0]?.message.content ?? "";
}

export async function transcribeAudio(filePath: string): Promise<string> {
  const response = await client().audio.transcriptions.create({
    model: env.OPENAI_TRANSCRIBE_MODEL,
    file: fs.createReadStream(filePath)
  });
  return response.text;
}

export async function generateFromVideo(input: {
  transcript: string;
  visualContext: string;
  rawText?: string;
}): Promise<NewsOutput> {
  return completeJson(videoNewsPrompt(input.transcript, input.visualContext, input.rawText));
}
