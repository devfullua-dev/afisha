/** `pnpm covers` — regenerates the local SVG covers in public/covers. */
import fs from "node:fs";
import path from "node:path";
import { CATEGORIES, COVER_VARIANTS } from "@/lib/db/seed-data";

const PALETTES: Record<string, readonly [string, string][]> = {
  concerts: [["#3b0764", "#db2777"], ["#1e1b4b", "#6366f1"], ["#4a044e", "#f97316"]],
  theatre: [["#450a0a", "#b91c1c"], ["#1c1917", "#a16207"], ["#3f0d12", "#e11d48"]],
  exhibitions: [["#042f2e", "#14b8a6"], ["#0c4a6e", "#38bdf8"], ["#1e293b", "#94a3b8"]],
  standup: [["#422006", "#eab308"], ["#431407", "#fb923c"], ["#3f3f46", "#facc15"]],
  kids: [["#052e16", "#4ade80"], ["#164e63", "#22d3ee"], ["#4c1d95", "#f472b6"]],
  lectures: [["#172554", "#3b82f6"], ["#1f2937", "#10b981"], ["#312e81", "#a78bfa"]],
};

function shapes(slug: string, variant: number): string {
  const o = variant * 37;
  switch (slug) {
    case "concerts":
      return Array.from({ length: 9 }, (_, i) => {
        const h = 60 + ((i * 53 + o) % 220);
        return `<rect x="${110 + i * 70}" y="${420 - h}" width="40" height="${h}" rx="20" fill="#fff" opacity="0.28"/>`;
      }).join("");
    case "theatre":
      return `<path d="M0 0 H360 Q300 250 380 450 H0Z" fill="#000" opacity="0.25"/><path d="M800 0 H440 Q500 250 420 450 H800Z" fill="#000" opacity="0.25"/><circle cx="400" cy="${210 + (o % 40)}" r="70" fill="#fff" opacity="0.3"/>`;
    case "exhibitions":
      return `<rect x="${170 + (o % 60)}" y="110" width="200" height="240" fill="none" stroke="#fff" stroke-width="10" opacity="0.5"/><rect x="430" y="${140 + (o % 30)}" width="190" height="150" fill="#fff" opacity="0.25"/>`;
    case "standup":
      return `<rect x="392" y="150" width="16" height="260" fill="#fff" opacity="0.35"/><rect x="370" y="120" width="60" height="90" rx="30" fill="#fff" opacity="0.5"/><circle cx="400" cy="${80 + (o % 30)}" r="260" fill="#fff" opacity="0.08"/>`;
    case "kids":
      return Array.from({ length: 7 }, (_, i) =>
        `<circle cx="${(90 + i * 110 + o) % 800}" cy="${120 + ((i * 97 + o) % 240)}" r="${30 + ((i * 13) % 40)}" fill="#fff" opacity="0.3"/>`,
      ).join("");
    default:
      return `<path d="M120 380 L400 ${90 + (o % 40)} L680 380" fill="none" stroke="#fff" stroke-width="14" opacity="0.4"/><circle cx="400" cy="${90 + (o % 40)}" r="26" fill="#fff" opacity="0.6"/>`;
  }
}

const outDir = path.join(process.cwd(), "public", "covers");
fs.mkdirSync(outDir, { recursive: true });
for (const category of CATEGORIES) {
  const palette = PALETTES[category.slug] ?? [];
  for (let v = 1; v <= COVER_VARIANTS; v += 1) {
    const [from, to] = palette[v - 1] ?? ["#111827", "#6b7280"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" role="img" aria-label="${category.name}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="800" height="450" fill="url(#g)"/>${shapes(category.slug, v)}
<text x="40" y="410" font-family="Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#fff" opacity="0.9">${category.name}</text>
</svg>
`;
    fs.writeFileSync(path.join(outDir, `${category.slug}-${v}.svg`), svg);
  }
}
console.log(`Covers written to ${outDir}`);
