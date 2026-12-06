export function imageKitMediaUrl(filePath: string) {
  return `/api/imagekit-media?filePath=${encodeURIComponent(filePath)}`;
}
