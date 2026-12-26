export type StoredImage = {
  url: string;
  fileId: string;
  filePath: string;
  width: number;
  height: number;
  name: string;
  backgroundRemoved?: boolean;
};

export const IMAGEKIT_FOLDERS = [
  "/gdg-dbuu/certificate-templates",
  "/gdg-dbuu/certificate-assets",
  "/gdg-dbuu/fonts",
  "/gdg-dbuu/profiles",
  "/gdg-dbuu/team",
  "/gdg-dbuu/events",
] as const;
export type ImageKitFolder = (typeof IMAGEKIT_FOLDERS)[number];
