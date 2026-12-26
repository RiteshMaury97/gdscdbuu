export async function removePhotoBackground(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const isLargeEnough = bitmap.width >= 300 && bitmap.height >= 300;
  bitmap.close();
  if (!isLargeEnough) {
    throw new Error("Choose a photo at least 300 × 300 pixels.");
  }

  const { removeBackground } = await import("@imgly/background-removal");
  const transparentPng = await removeBackground(file, {
    model: "isnet_quint8",
    output: { format: "image/png" },
    progress: (_stage, current, total) => {
      if (total > 0) onProgress?.(Math.min(100, Math.round((current / total) * 100)));
    },
  });

  const baseName = file.name.replace(/\.[^.]+$/, "") || "team-photo";
  return new File([transparentPng], `${baseName}.png`, {
    type: "image/png",
    lastModified: Date.now(),
  });
}
