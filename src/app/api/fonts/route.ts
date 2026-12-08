import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";

export const revalidate = 86400;

const FALLBACK = [
  ["Outfit", "sans-serif"],
  ["Poppins", "sans-serif"],
  ["Montserrat", "sans-serif"],
  ["Roboto", "sans-serif"],
  ["Inter", "sans-serif"],
  ["Playfair Display", "serif"],
  ["Lora", "serif"],
  ["Merriweather", "serif"],
  ["Cormorant Garamond", "serif"],
  ["Great Vibes", "handwriting"],
  ["Dancing Script", "handwriting"],
  ["Pacifico", "display"],
  ["Cinzel", "serif"],
  ["Bebas Neue", "display"],
  ["Roboto Mono", "monospace"],
  ["Space Mono", "monospace"],
].map(([family, category]) => ({
  family,
  category,
  variants: ["regular", "500", "700"],
}));

export async function GET() {
  const key = serverEnv("GOOGLE_FONTS_API_KEY");
  if (!key) return NextResponse.json({ fonts: FALLBACK, source: "fallback" });
  try {
    const response = await fetch(
      `https://www.googleapis.com/webfonts/v1/webfonts?key=${encodeURIComponent(key)}&sort=popularity`,
      {
        next: { revalidate: 86400 },
      },
    );
    if (!response.ok)
      throw new Error(`Google Fonts returned ${response.status}`);
    const data = (await response.json()) as {
      items?: { family: string; category: string; variants: string[] }[];
    };
    if (!Array.isArray(data.items))
      throw new Error("Google Fonts returned an invalid font list");
    return NextResponse.json({
      fonts: data.items.map(({ family, category, variants }) => ({
        family,
        category,
        variants,
      })),
      source: "google",
    });
  } catch {
    return NextResponse.json({ fonts: FALLBACK, source: "fallback" });
  }
}
