# Vykreslí „fotky“ FIKTIVNÍCH ukázkových zpráv ze seed/zpravy.json do seed/zprava-N.png.
# Data ve zprávách ({{datum:N}}, {{mesic:N}} = N dní před dneškem) nechá prázdná a jejich polohu
# a obrázky číslic uloží do seed/stranky.json; lib/demo-seed.ts je při seedování dokreslí
# podle dnešního data, aby fotka seděla s přepisem.
# Spouštět ručně po změně textu zpráv:  python3 scripts/render-seed-pages.py  (potřebuje Pillow a font DejaVu Serif)
import base64
import json
import re
import struct
import zlib
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "seed"
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
W, H, MARGIN, WRAP = 1400, 1900, 100, 1200
BG, INK, GRAY, RULE = (252, 251, 247), (28, 26, 40), (92, 89, 108), (63, 60, 84)
SIZE, LINE, GAP = 30, 46, 30
GLYPHS = "0123456789. /,"
SLOT = re.compile(r"\{\{(datum|mesic):(\d+)\}\}([.,]?)")

regular = ImageFont.truetype(str(FONT_DIR / "DejaVuSerif.ttf"), SIZE)
bold = ImageFont.truetype(str(FONT_DIR / "DejaVuSerif-Bold.ttf"), SIZE)
bold_big = ImageFont.truetype(str(FONT_DIR / "DejaVuSerif-Bold.ttf"), SIZE + 2)


def write_png(path, image):
    """PNG s filtrem 0 u každého řádku, ať ho lib/demo-seed.ts snadno přečte bez knihoven."""
    raw = image.tobytes()
    stride = image.width * 3
    rows = b"".join(b"\0" + raw[y * stride:(y + 1) * stride] for y in range(image.height))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    ihdr = struct.pack(">IIBBBBB", image.width, image.height, 8, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def wrap(words, font, width, start=0):
    lines, line = [], ""
    for word in words:
        candidate = f"{line} {word}" if line else word
        if line and start + font.getlength(candidate) > width:
            lines.append(line)
            line, start = word, 0
        else:
            line = candidate
    return lines + [line]


def render(report):
    image = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(image)
    slots = []
    y = MARGIN - 10
    lines = report["transcript"].split("\n")
    for i, text in enumerate(lines):
        if not text.strip():
            y += GAP
            continue
        font = bold if i < 2 else bold_big if text.startswith("Dg.") else regular
        # Odstavec rozdělený na části: text a místa pro data. Za místem pro datum vždy nový řádek,
        # protože délka data se mění a nesmí přepsat text za ním.
        parts = SLOT.split(text)
        x = 0
        for j in range(0, len(parts), 4):
            chunk = parts[j].strip()
            if chunk:
                wrapped = wrap(chunk.split(" "), font, WRAP, x)
                for k, segment in enumerate(wrapped):
                    if k > 0:
                        y += LINE
                        x = 0
                    prefix = " " if x else ""
                    draw.text((MARGIN + x, y), prefix + segment, font=font, fill=INK)
                    x += font.getlength(prefix + segment)
            if j + 1 < len(parts):
                kind, days, suffix = parts[j + 1], int(parts[j + 2]), parts[j + 3]
                assert font is regular, "data jen v běžném písmu"
                space = font.getlength(" ") if x else 0
                slots.append({"x": round(MARGIN + x + space), "y": y, "kind": kind, "days": days, "suffix": suffix})
                y += LINE
                x = 0
        if x:
            y += LINE
    y += 30
    draw.line([(MARGIN, y), (MARGIN + 500, y)], fill=RULE, width=2)
    draw.text((MARGIN, y + 14), "razítko a podpis (FIKTIVNÍ UKÁZKA)", font=regular, fill=GRAY)
    return image, slots


def glyph(ch):
    advance = regular.getlength(ch)
    mask = Image.new("L", (int(advance) + 4, LINE), 0)
    ImageDraw.Draw(mask).text((0, 0), ch, font=regular, fill=255)
    return {"advance": advance, "width": mask.width, "height": mask.height, "alpha": base64.b64encode(mask.tobytes()).decode()}


def main():
    reports = json.loads((SEED / "zpravy.json").read_text("utf8"))
    pages = {}
    for report in reports:
        image, slots = render(report)
        write_png(SEED / report["file"], image)
        pages[report["file"]] = slots
    data = {"ink": list(INK), "glyphs": {ch: glyph(ch) for ch in GLYPHS}, "pages": pages}
    (SEED / "stranky.json").write_text(json.dumps(data, ensure_ascii=False) + "\n", "utf8")
    print("hotovo:", ", ".join(pages))


main()
