import { readFileSync } from "node:fs";
import path from "node:path";
import { crc32, deflateSync, inflateSync } from "node:zlib";

// Obsah FIKTIVNÍCH ukázkových zpráv (seed/zpravy.json) s daty relativně k dnešku, aby demo nezastaralo.
// Bez importů přes "@/", ať ho použije i scripts/seed.mjs. Fotky stránek jsou seed/zprava-N.png
// s prázdnými místy pro data; ta se dokreslí z obrázků číslic v seed/stranky.json
// (oboje vyrábí scripts/render-seed-pages.py), takže fotka vždy sedí s přepisem.

type SeedReport = {
  file: string;
  title: string;
  days_ago: number;
  doctor_name: string;
  facility: string;
  specialty: string;
  tags: string[];
  transcript: string;
  terms: [string, string, string][];
  summary: string;
  explanation: string;
  diagnoses: [string, string][];
};

type Glyph = { advance: number; width: number; height: number; alpha: string };
type Slot = { x: number; y: number; kind: "datum" | "mesic"; days: number; suffix: string };
type PagesData = { ink: [number, number, number]; glyphs: Record<string, Glyph>; pages: Record<string, Slot[]> };

export type DemoReport = Omit<SeedReport, "days_ago" | "file"> & { reportDate: string; file: string };

const seedDir = () => path.join(process.cwd(), "seed");
const readJson = <T,>(name: string): T => JSON.parse(readFileSync(path.join(seedDir(), name), "utf8")) as T;

/** Den `days` dní před `today` (kalendářně, bez ohledu na čas a časové pásmo). */
export function daysAgo(today: Date, days: number): Date {
  return new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - days));
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Text místa pro datum: `datum` = „5. 3. 2025“, `mesic` = „3/2025“. */
export function slotText(kind: string, days: number, today: Date): string {
  const d = daysAgo(today, days);
  return kind === "mesic"
    ? `${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`
    : `${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${d.getUTCFullYear()}`;
}

/** Nahradí {{datum:N}} a {{mesic:N}} skutečnými daty vůči `today`. */
export function fillDates(text: string, today: Date): string {
  return text.replace(/\{\{(datum|mesic):(\d+)\}\}/g, (_, kind: string, days: string) => slotText(kind, Number(days), today));
}

/** Ukázkové zprávy s daty vůči `today`. */
export function demoReports(today = new Date()): DemoReport[] {
  return readJson<SeedReport[]>("zpravy.json").map(({ days_ago, ...r }) => ({
    ...r,
    reportDate: isoDate(daysAgo(today, days_ago)),
    transcript: fillDates(r.transcript, today),
  }));
}

/** Fotka stránky ukázkové zprávy (PNG) s daty dokreslenými vůči `today`. */
export function renderDemoPage(file: string, today = new Date()): Buffer {
  const data = readJson<PagesData>("stranky.json");
  const image = decodePng(readFileSync(path.join(seedDir(), file)));
  for (const slot of data.pages[file] ?? []) {
    let x = slot.x;
    for (const ch of slotText(slot.kind, slot.days, today) + slot.suffix) {
      const glyph = data.glyphs[ch];
      if (!glyph) throw new Error(`Chybí obrázek znaku „${ch}“ v seed/stranky.json`);
      drawGlyph(image, glyph, Math.round(x), slot.y, data.ink);
      x += glyph.advance;
    }
  }
  return encodePng(image);
}

type Rgb = { width: number; height: number; pixels: Buffer };

function drawGlyph(image: Rgb, glyph: Glyph, left: number, top: number, ink: number[]) {
  const alpha = Buffer.from(glyph.alpha, "base64");
  for (let gy = 0; gy < glyph.height; gy++) {
    for (let gx = 0; gx < glyph.width; gx++) {
      const a = alpha[gy * glyph.width + gx] / 255;
      const x = left + gx;
      const y = top + gy;
      if (!a || x >= image.width || y >= image.height) continue;
      const i = (y * image.width + x) * 3;
      for (let c = 0; c < 3; c++) image.pixels[i + c] = Math.round(image.pixels[i + c] * (1 - a) + ink[c] * a);
    }
  }
}

// Minimální PNG: 8bit RGB, bez prokládání, každý řádek s filtrem 0 (tak ho zapisuje render-seed-pages.py).

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePng(png: Buffer): Rgb {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error("Není PNG");
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  for (let pos = 8; pos < png.length; ) {
    const length = png.readUInt32BE(pos);
    const type = png.toString("ascii", pos + 4, pos + 8);
    const body = png.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 2 || body[12] !== 0) throw new Error("Podporované je jen 8bit RGB PNG");
    } else if (type === "IDAT") idat.push(body);
    pos += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 3;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    if (raw[y * (stride + 1)] !== 0) throw new Error("Podporovaný je jen filtr 0");
    raw.copy(pixels, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1));
  }
  return { width, height, pixels };
}

export function encodePng({ width, height, pixels }: Rgb): Buffer {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

function chunk(type: string, body: Buffer) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, crc]);
}
