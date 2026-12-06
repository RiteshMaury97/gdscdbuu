import type {
  CertificateField,
  CertificateTemplate,
  CertificateValues,
} from "./types";
import QRCode from "qrcode";
import { imageKitMediaUrl } from "@/lib/imagekit/url";

function textFor(field: CertificateField, values: CertificateValues) {
  return (field.token ?? "").replace(
    /\{\{\s*([\w]+)\s*\}\}/g,
    (_, key: string) => values[key] ?? "",
  );
}

export async function renderCertificate(
  template: CertificateTemplate,
  values: CertificateValues,
): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = template.image?.filePath
    ? imageKitMediaUrl(template.image.filePath)
    : template.imageUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = template.width || image.naturalWidth;
  canvas.height = template.height || image.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx)
    throw new Error("Your browser could not create a certificate preview.");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const field of [...template.fields].sort(
    (a, b) => a.zIndex - b.zIndex,
  )) {
    const x = (field.x / 100) * canvas.width,
      y = (field.y / 100) * canvas.height;
    const w = (field.w / 100) * canvas.width,
      h = (field.h / 100) * canvas.height;
    ctx.save();
    ctx.globalAlpha = field.opacity;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((field.rotation * Math.PI) / 180);
    if (field.type === "text") {
      const value = textFor(field, values);
      await document.fonts.load(
        `${field.italic ? "italic " : ""}${field.fontWeight} ${field.fontSize}px "${field.fontFamily}"`,
      );
      ctx.font = `${field.italic ? "italic " : ""}${field.fontWeight} ${field.fontSize}px "${field.fontFamily}"`;
      if (field.autoFit && value) {
        let size = field.fontSize;
        while (size > 8 && ctx.measureText(value).width > w) {
          size -= 1;
          ctx.font = `${field.italic ? "italic " : ""}${field.fontWeight} ${size}px "${field.fontFamily}"`;
        }
      }
      ctx.fillStyle = field.color;
      ctx.textAlign = field.align;
      ctx.textBaseline = "middle";
      const alignX =
        field.align === "left" ? -w / 2 : field.align === "right" ? w / 2 : 0;
      const rendered =
        field.textTransform === "uppercase"
          ? value.toUpperCase()
          : field.textTransform === "capitalize"
            ? value.replace(/\b\w/g, (c) => c.toUpperCase())
            : value;
      ctx.fillText(rendered, alignX, 0, w);
      if (field.underline) {
        const metrics = ctx.measureText(rendered);
        const lineY = Math.min(h / 2 - 2, field.fontSize * 0.45);
        ctx.beginPath();
        ctx.moveTo(alignX - metrics.width / 2, lineY);
        ctx.lineTo(alignX + metrics.width / 2, lineY);
        ctx.strokeStyle = field.color;
        ctx.stroke();
      }
    } else if (field.type === "image" && field.imageUrl) {
      const overlay = new Image();
      overlay.crossOrigin = "anonymous";
      overlay.src = field.image?.filePath
        ? imageKitMediaUrl(field.image.filePath)
        : field.imageUrl;
      await overlay.decode();
      ctx.drawImage(overlay, -w / 2, -h / 2, w, h);
    } else if (field.type === "qr") {
      const qrUrl = await QRCode.toDataURL(values.verifyUrl ?? "", {
        margin: 0,
        width: Math.max(128, Math.round(Math.min(w, h))),
      });
      const qrImage = new Image();
      qrImage.src = qrUrl;
      await qrImage.decode();
      ctx.drawImage(qrImage, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }
  return canvas;
}

export async function downloadCertificate(
  template: CertificateTemplate,
  values: CertificateValues,
  format: "png" | "jpg" = "png",
) {
  const canvas = await renderCertificate(template, values);
  const link = document.createElement("a");
  link.download = `${values.certId || "certificate"}.${format}`;
  link.href = canvas.toDataURL(
    format === "jpg" ? "image/jpeg" : "image/png",
    0.94,
  );
  link.click();
}
