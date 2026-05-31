import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { env, requireEnv } from "@/lib/env";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true
});

export type UploadedAsset = {
  url: string;
  publicId: string;
  resourceType: "image" | "video" | "raw";
};

function ensureCloudinary() {
  requireEnv("CLOUDINARY_CLOUD_NAME");
  requireEnv("CLOUDINARY_API_KEY");
  requireEnv("CLOUDINARY_API_SECRET");
}

export async function uploadBuffer(
  buffer: Buffer,
  options: { folder?: string; resourceType: "image" | "video" | "raw"; filename?: string }
): Promise<UploadedAsset> {
  ensureCloudinary();

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder ?? env.CLOUDINARY_FOLDER,
        resource_type: options.resourceType,
        public_id: options.filename,
        overwrite: true
      },
      (error, uploadResult) => {
        if (error || !uploadResult) reject(error ?? new Error("Cloudinary upload failed"));
        else resolve(uploadResult);
      }
    );
    stream.end(buffer);
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: options.resourceType
  };
}

export async function uploadFile(
  filePath: string,
  options: { folder?: string; resourceType: "image" | "video" | "raw"; filename?: string }
): Promise<UploadedAsset> {
  ensureCloudinary();
  const result = await cloudinary.uploader.upload(filePath, {
    folder: options.folder ?? env.CLOUDINARY_FOLDER,
    resource_type: options.resourceType,
    public_id: options.filename,
    overwrite: true
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: options.resourceType
  };
}
