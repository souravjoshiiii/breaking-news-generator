export const BRAND = {
  channelName: "SKS News 24x7",
  topBanner: "BREAKING NEWS",
  bottomBranding: "SKS News 24x7",
  socials: ["Instagram", "Facebook", "X", "YouTube"] as const
};

export const ASPECT_DIMENSIONS = {
  VERTICAL: { width: 1080, height: 1920 },
  SQUARE: { width: 1080, height: 1080 },
  LANDSCAPE: { width: 1920, height: 1080 }
} as const;

export const MAX_UPLOAD_BYTES = {
  image: 10 * 1024 * 1024,
  video: 250 * 1024 * 1024
};
