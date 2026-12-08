export type FieldKind =
  | "title"
  | "name"
  | "event"
  | "date"
  | "certId"
  | "role"
  | "college"
  | "issuer"
  | "custom";

const MAX_RATIO: Record<FieldKind, number> = {
  title: 0.039,
  name: 0.055,
  event: 0.022,
  role: 0.02,
  college: 0.02,
  date: 0.017,
  issuer: 0.015,
  certId: 0.014,
  custom: 0.016,
};
const BOX_PCT: Record<FieldKind, number> = {
  title: 72,
  name: 48,
  event: 62,
  role: 40,
  college: 50,
  date: 20,
  issuer: 24,
  certId: 22,
  custom: 50,
};

export function defaultMaxSize(kind: FieldKind, templateWidth: number) {
  return Math.round(templateWidth * MAX_RATIO[kind]);
}

export function defaultBoxPct(kind: FieldKind) {
  return BOX_PCT[kind];
}

export function fieldKind(token?: string): FieldKind {
  const value = (token ?? "").toLowerCase();
  if (value.includes("name")) return "name";
  if (value.includes("event")) return "event";
  if (value.includes("date")) return "date";
  if (value.includes("certid")) return "certId";
  if (value.includes("role")) return "role";
  if (value.includes("college") || value.includes("course")) return "college";
  if (value.includes("issuer")) return "issuer";
  if (value.includes("title")) return "title";
  return "custom";
}

let context:
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D
  | null = null;
function measureContext() {
  if (context) return context;
  if (typeof OffscreenCanvas !== "undefined") {
    context = new OffscreenCanvas(1, 1).getContext("2d");
  } else if (typeof document !== "undefined") {
    context = document.createElement("canvas").getContext("2d");
  }
  return context;
}

export function fitFontSize(options: {
  text: string;
  family: string;
  weight: number;
  italic?: boolean;
  letterSpacing?: number;
  boxWidthPx: number;
  maxSize: number;
  minSize?: number;
}) {
  const ctx = measureContext();
  if (!ctx || !options.text || options.boxWidthPx <= 0) return options.maxSize;
  let low = options.minSize ?? 8;
  let high = Math.max(low, options.maxSize);
  for (let index = 0; index < 14; index += 1) {
    const size = (low + high) / 2;
    ctx.font = `${options.italic ? "italic " : ""}${options.weight} ${size}px "${options.family}"`;
    const width =
      ctx.measureText(options.text).width +
      (options.letterSpacing ?? 0) * options.text.length;
    if (width <= options.boxWidthPx) low = size;
    else high = size;
  }
  return Math.max(options.minSize ?? 8, Math.floor(low));
}
