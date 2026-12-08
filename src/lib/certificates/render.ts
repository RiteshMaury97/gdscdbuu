import type {
  CertificateField,
  CertificateTemplate,
  CertificateValues,
} from "./types";
import QRCode from "qrcode";
import { imageKitMediaUrl } from "@/lib/imagekit/url";
import { fitFontSize } from "./autofit";

function textFor(field: CertificateField, values: CertificateValues) {
  return (field.token ?? "").replace(
    /\{\{\s*([\w]+)\s*\}\}/g,
    (_, key: string) => values[key] ?? "",
  );
}

const qrMatrixCache = new Map<string, ReturnType<typeof QRCode.create>>();
function certificateQr(value: string, correction: "L" | "M" | "Q" | "H") {
  const key = `${correction}:${value}`;
  const cached = qrMatrixCache.get(key);
  if (cached) return cached;
  const matrix = QRCode.create(value, { errorCorrectionLevel: correction });
  if (qrMatrixCache.size > 500) qrMatrixCache.delete(qrMatrixCache.keys().next().value!);
  qrMatrixCache.set(key, matrix);
  return matrix;
}

function contrastOnWhite(color: string) {
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match) return 1;
  const channels = match[1].match(/[\da-f]{2}/gi)!.map((value) => parseInt(value, 16) / 255);
  const luminance = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  return 1.05 / (luminance + 0.05);
}
export function qrColorPassesContrast(color: string) {
  return contrastOnWhite(color) >= 7;
}

function drawCertificateQr(ctx: CanvasRenderingContext2D, field: CertificateField, verifyUrl: string, w: number, h: number) {
  const correction = field.qrBracketsLogo ? "H" : field.qrErrorCorrection ?? "Q";
  const matrix = certificateQr(verifyUrl, correction);
  const hasCaption = field.qrCaption ?? true;
  const hasId = field.qrPrintCertId ?? true;
  const lowerTextHeight = (hasCaption ? 10 : 0) + (hasId ? 9 : 0);
  const tileSize = Math.min(w, Math.max(1, h - lowerTextHeight));
  const left = Math.round(-w / 2 + (w - tileSize) / 2);
  const top = Math.round(-h / 2);
  const radius = Math.min(16, Math.max(0, field.qrRadius ?? 0));
  const quiet = 4;
  const moduleCount = matrix.modules.size;
  const unit = tileSize / (moduleCount + quiet * 2);
  const quietLeft = Math.round(left + quiet * unit);
  const quietTop = Math.round(top + quiet * unit);
  const quietSize = Math.round((moduleCount + quiet * 2) * unit);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(field.qrTransparent ? quietLeft - 4 * unit : left, field.qrTransparent ? quietTop - 4 * unit : top, field.qrTransparent ? quietSize : tileSize, field.qrTransparent ? quietSize : tileSize, field.qrTransparent ? 0 : radius);
  ctx.fill();
  ctx.fillStyle = contrastOnWhite(field.qrForeground ?? "#202124") >= 7 ? field.qrForeground ?? "#202124" : "#202124";
  for (let row = 0; row < moduleCount; row += 1) {
    for (let column = 0; column < moduleCount; column += 1) {
      if (matrix.modules.get(row, column)) {
        const x0 = Math.round(quietLeft + column * unit);
        const y0 = Math.round(quietTop + row * unit);
        const x1 = Math.round(quietLeft + (column + 1) * unit);
        const y1 = Math.round(quietTop + (row + 1) * unit);
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      }
    }
  }
  if (field.qrBracketsLogo) {
    const logoSize = Math.min(tileSize * 0.2, tileSize * 0.2);
    const logoX = -logoSize / 2;
    const logoY = top + tileSize / 2 - logoSize / 2;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(logoX - 2, logoY - 2, logoSize + 4, logoSize + 4, 3);
    ctx.fill();
    const stroke = logoSize * 0.2;
    ctx.lineWidth = stroke;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#4285F4";
    ctx.beginPath(); ctx.moveTo(logoX + logoSize * 0.32, logoY + logoSize * 0.2); ctx.lineTo(logoX + logoSize * 0.13, logoY + logoSize * 0.5); ctx.lineTo(logoX + logoSize * 0.32, logoY + logoSize * 0.8); ctx.stroke();
    ctx.strokeStyle = "#EA4335";
    ctx.beginPath(); ctx.moveTo(logoX + logoSize * 0.45, logoY + logoSize * 0.2); ctx.lineTo(logoX + logoSize * 0.4, logoY + logoSize * 0.8); ctx.stroke();
    ctx.strokeStyle = "#FBBC04";
    ctx.beginPath(); ctx.moveTo(logoX + logoSize * 0.6, logoY + logoSize * 0.2); ctx.lineTo(logoX + logoSize * 0.65, logoY + logoSize * 0.8); ctx.stroke();
    ctx.strokeStyle = "#34A853";
    ctx.beginPath(); ctx.moveTo(logoX + logoSize * 0.68, logoY + logoSize * 0.2); ctx.lineTo(logoX + logoSize * 0.87, logoY + logoSize * 0.5); ctx.lineTo(logoX + logoSize * 0.68, logoY + logoSize * 0.8); ctx.stroke();
  }
  const maxLabelSize = Math.max(6, Math.min(field.fontSize, tileSize * 0.07));
  const labelSize = field.autoFit
    ? fitFontSize({ text: "Scan to verify", family: field.fontFamily, weight: field.fontWeight, italic: field.italic, boxWidthPx: w, maxSize: maxLabelSize, minSize: 6 })
    : maxLabelSize;
  ctx.fillStyle = qrColorPassesContrast(field.color) ? field.color : "#202124";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `${field.fontWeight || 500} ${labelSize}px "${field.fontFamily || "Outfit"}"`;
  let labelY = top + tileSize + 2;
  if (hasCaption) {
    ctx.fillText("Scan to verify", 0, labelY, w);
    labelY += labelSize + 1;
  }
  if (hasId) {
    const id = /\/verify\/([^?]+)/.exec(verifyUrl)?.[1] ?? "";
    ctx.font = `400 ${Math.max(5, labelSize * 0.8)}px monospace`;
    ctx.fillText(decodeURIComponent(id), 0, labelY, w);
  }
}

export function renderCertificateQrPreview(verifyUrl: string, field: CertificateField, size = 512) {
  if (typeof document === "undefined") throw new Error("QR preview is only available in a browser.");
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create QR preview.");
  ctx.translate(size / 2, size / 2);
  drawCertificateQr(ctx, { ...field, qrCaption: false, qrPrintCertId: false }, verifyUrl, size, size);
  return canvas.toDataURL("image/png");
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
      try {
        await document.fonts.load(
          `${field.italic ? "italic " : ""}${field.fontWeight} ${field.fontSize}px "${field.fontFamily}"`,
        );
      } catch { /* Fall back to the browser's generic font if unavailable. */ }
      const rendered =
        field.textTransform === "uppercase"
          ? value.toUpperCase()
          : field.textTransform === "capitalize"
            ? value.replace(/\b\w/g, (c) => c.toUpperCase())
            : value;
      const fontSize = field.autoFit && rendered
        ? fitFontSize({ text: rendered, family: field.fontFamily, weight: field.fontWeight, italic: field.italic, letterSpacing: field.letterSpacing, boxWidthPx: w, maxSize: field.fontSize })
        : field.fontSize;
      ctx.font = `${field.italic ? "italic " : ""}${field.fontWeight} ${fontSize}px "${field.fontFamily}"`;
      ctx.fillStyle = field.color;
      ctx.textAlign = field.align;
      ctx.textBaseline = "middle";
      const alignX =
        field.align === "left" ? -w / 2 : field.align === "right" ? w / 2 : 0;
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
      const verifyUrl = values.verifyUrl;
      if (!verifyUrl || !/^https?:\/\//i.test(verifyUrl)) {
        throw new Error("A public verification URL is required to render this certificate QR code.");
      }
      try { await document.fonts.load(`${field.italic ? "italic " : ""}${field.fontWeight} ${field.fontSize}px "${field.fontFamily}"`); } catch { /* Use a local fallback font. */ }
      drawCertificateQr(ctx, field, verifyUrl, w, h);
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
