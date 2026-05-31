import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

const generatedDir = path.join(os.tmpdir(), "sks-news-generated");

export async function writeTempFile(buffer: Buffer, extension: string) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sumitpadla-news-"));
  const filePath = path.join(dir, `${randomUUID()}${extension}`);
  await fs.writeFile(filePath, buffer);
  return { dir, filePath };
}

export async function cleanupDir(dir: string) {
  await fs.rm(dir, { recursive: true, force: true });
}

export async function persistGeneratedFile(sourcePath: string, extension: string) {
  const safeExtension = extension.startsWith(".") ? extension : `.${extension}`;
  const filename = `${randomUUID()}${safeExtension}`;
  await fs.mkdir(generatedDir, { recursive: true });
  await fs.copyFile(sourcePath, path.join(generatedDir, filename));
  return { filename, url: `/api/media/${filename}` };
}

export function generatedFilePath(filename: string) {
  const safeName = path.basename(filename);
  return path.join(generatedDir, safeName);
}
