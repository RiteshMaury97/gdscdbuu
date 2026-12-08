export type GoogleFont = {
  family: string;
  category: string;
  variants: string[];
};

const queryFont = (family: string) =>
  encodeURIComponent(family).replace(/%20/g, "+");
const loaded = new Set<string>();
const previews = new Set<string>();

function addStylesheet(href: string, id: string) {
  if (typeof document === "undefined" || document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

export function ensureFontPreview(family: string) {
  if (previews.has(family)) return;
  previews.add(family);
  addStylesheet(
    `https://fonts.googleapis.com/css2?family=${queryFont(family)}&text=${encodeURIComponent(family)}&display=swap`,
    `certificate-font-preview-${encodeURIComponent(family)}`,
  );
}

export async function loadGoogleFont(
  family: string,
  weights: number[] = [400, 500, 700],
) {
  if (typeof document === "undefined") return;
  const key = `${family}:${weights.join(",")}`;
  if (!loaded.has(key)) {
    loaded.add(key);
    const variants = [...new Set(weights)].sort((a, b) => a - b).join(";");
    addStylesheet(
      `https://fonts.googleapis.com/css2?family=${queryFont(family)}:wght@${variants}&display=swap`,
      `certificate-font-use-${encodeURIComponent(key)}`,
    );
  }
  await Promise.all(
    weights.map((weight) =>
      document.fonts.load(`${weight} 16px "${family}"`).catch(() => []),
    ),
  );
}
