import { z } from "zod";

export const generationRequestSchema = z.object({
  newsDate: z.string().min(1, "News date is required"),
  newsContent: z.string().trim().optional(),
  aspectRatio: z.enum(["VERTICAL", "SQUARE", "LANDSCAPE"]).default("VERTICAL")
});

export const historyQuerySchema = z.object({
  search: z.string().optional(),
  type: z.enum(["POSTER", "VIDEO"]).optional()
});

export type GenerationRequestInput = z.infer<typeof generationRequestSchema>;
