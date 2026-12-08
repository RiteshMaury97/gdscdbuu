"use client";

import { useEffect, useMemo, useState } from "react";
import { ensureFontPreview, type GoogleFont } from "@/lib/certificates/fonts";

type FontResponse = { fonts?: GoogleFont[]; source?: string };
const CATEGORIES = ["All", "Sans", "Serif", "Display", "Script", "Mono"];
const categoryName = (category: string) => category.toLowerCase() === "handwriting" ? "Script" : category.toLowerCase() === "monospace" ? "Mono" : category[0]?.toUpperCase() + category.slice(1);

export default function FontPicker({ value, onChange }: { value: string; onChange: (family: string) => void }) {
  const [fonts, setFonts] = useState<GoogleFont[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [scrollTop, setScrollTop] = useState(0);
  useEffect(() => {
    let mounted = true;
    fetch("/api/fonts").then((response) => response.json() as Promise<FontResponse>)
      .then((data) => { if (mounted && Array.isArray(data.fonts)) setFonts(data.fonts); })
      .catch(() => undefined);
    return () => { mounted = false; };
  }, []);
  const filtered = useMemo(() => fonts.filter((font) =>
    font.family.toLowerCase().includes(query.toLowerCase()) &&
    (category === "All" || categoryName(font.category) === category),
  ), [fonts, query, category]);
  const rowHeight = 40;
  const viewportHeight = 200;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
  const visible = filtered.slice(start, start + Math.ceil(viewportHeight / rowHeight) + 4);
  useEffect(() => { ensureFontPreview(value); }, [value]);
  return (
    <div className="space-y-2">
      <label className="block text-sm">Font family
        <input aria-label="Search Google Fonts" value={query} onChange={(event) => { setQuery(event.target.value); setScrollTop(0); }} placeholder="Search Google Fonts" className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2" />
      </label>
      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => { setCategory(item); setScrollTop(0); }} className={`rounded-full border px-2 py-1 text-xs ${category === item ? "border-gblue text-gblue" : "border-border text-mute"}`}>{item}</button>)}
      </div>
      <div onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)} className="h-[200px] overflow-y-auto rounded-xl border border-border" role="listbox" aria-label="Google Fonts">
        <div style={{ height: filtered.length * rowHeight, position: "relative" }}>
          {visible.map((font, index) => {
            const position = start + index;
            ensureFontPreview(font.family);
            return <button type="button" role="option" aria-selected={value === font.family} key={font.family} onClick={() => onChange(font.family)} className={`absolute left-0 flex h-10 w-full items-center justify-between px-3 text-left hover:bg-wash ${value === font.family ? "bg-gblue/10" : ""}`} style={{ top: position * rowHeight, fontFamily: `"${font.family}", sans-serif` }}><span>{font.family}</span><span className="text-xs text-mute" style={{ fontFamily: "var(--font-outfit), sans-serif" }}>{categoryName(font.category)}</span></button>;
          })}
          {!filtered.length && <p className="p-3 text-sm text-mute">No fonts found.</p>}
        </div>
      </div>
      <p className="text-xs text-mute">{fonts.length ? `${filtered.length} of ${fonts.length.toLocaleString()} fonts shown` : "Loading font list…"}</p>
    </div>
  );
}
