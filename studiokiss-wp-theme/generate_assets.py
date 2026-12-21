import math
import os
import struct
import zlib

OUT_DIR = r"D:\project\studiokiss-wp-theme\studiokiss"
IMG_DIR = os.path.join(OUT_DIR, "assets", "img")
os.makedirs(IMG_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Generate bespoke WordPress theme preview screenshot.png (1200x900 PNG)
# ---------------------------------------------------------------------------
def write_png(path, width, height, pixel_fn):
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter type 0
        for x in range(width):
            r, g, b = pixel_fn(x, y, width, height)
            raw.extend((r, g, b))

    def chunk(tag, data):
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 2, 0, 0, 0)
    compressed = zlib.compress(bytes(raw), level=6)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", compressed))
        f.write(chunk(b"IEND", b""))


def clamp(v):
    return 0 if v < 0 else (255 if v > 255 else int(v))


def lerp(a, b, t):
    return a + (b - a) * t


def screenshot_pixel(x, y, w, h):
    nx = x / w
    ny = y / h
    # Warm luxury editorial background gradient (deep espresso left -> blush rose/gold right)
    if ny < 0.085:
        # Top bar mimicking StudioKiss header
        r, g, b = 30, 23, 20
        if ny > 0.080:
            r, g, b = 212, 175, 122
        return r, g, b

    # Base cream-blush canvas
    r = lerp(250, 232, nx * 0.7 + ny * 0.3)
    g = lerp(245, 211, nx * 0.7 + ny * 0.3)
    b = lerp(236, 198, nx * 0.7 + ny * 0.3)

    # Dark hero split panel on the left
    if nx < 0.56 and ny > 0.14 and ny < 0.76:
        t = (ny - 0.14) / 0.62
        r = lerp(38, 62, nx)
        g = lerp(28, 42, t)
        b = lerp(25, 36, t)
        # Subtle golden accent bar
        if 0.18 < ny < 0.188 and 0.06 < nx < 0.18:
            return 212, 175, 122
        # Stylized text block placeholders inside hero
        if 0.25 < ny < 0.29 and 0.06 < nx < 0.44:
            return 250, 245, 238
        if 0.31 < ny < 0.35 and 0.06 < nx < 0.36:
            return 250, 245, 238
        if 0.40 < ny < 0.415 and 0.06 < nx < 0.40:
            return 198, 178, 165
        if 0.435 < ny < 0.45 and 0.06 < nx < 0.32:
            return 198, 178, 165
        # Rose-gold CTA pill button
        if 0.51 < ny < 0.57 and 0.06 < nx < 0.24:
            return 192, 132, 120

    # Arched studio window illustration on the right
    cx, cy = 0.76 * w, 0.47 * h
    dx, dy = (x - cx) / (0.145 * w), (y - cy) / (0.29 * h)
    in_arch = (abs(dx) <= 1.0 and dy >= 0.0 and dy <= 1.0) or (dy < 0.0 and dx * dx + dy * dy <= 1.0)
    if in_arch:
        # Sunlit interior gradient inside arch
        wt = max(0.0, min(1.0, (dy + 1.0) * 0.5))
        r = lerp(252, 192, wt)
        g = lerp(236, 136, wt)
        b = lerp(206, 122, wt)
        # Bokeh sun orb
        dist_sun = math.hypot((x - 0.79 * w) / w, (y - 0.34 * h) / h)
        if dist_sun < 0.065:
            glow = (1 - dist_sun / 0.065)
            r = clamp(r + 65 * glow)
            g = clamp(g + 55 * glow)
            b = clamp(b + 35 * glow)
        # Camera lens ring silhouette in center of arch
        dist_lens = math.hypot((x - cx) / w, (y - 0.51 * h) / h)
        if 0.048 < dist_lens < 0.056:
            return 36, 26, 22
        if 0.022 < dist_lens < 0.030:
            return 212, 175, 122
        if dist_lens < 0.015:
            return 45, 34, 30
        # Window mullion lines
        if abs(dx) < 0.02 or abs(dy - 0.25) < 0.015:
            return 250, 246, 240

    # Gold border around arch
    out_arch = (abs(dx) <= 1.04 and dy >= 0.0 and dy <= 1.03) or (dy < 0.0 and dx * dx + dy * dy <= 1.08)
    if out_arch and not in_arch:
        return 212, 175, 122

    # Three service cards strip at the bottom
    if 0.80 < ny < 0.94:
        for i in range(3):
            x0 = 0.06 + i * 0.305
            x1 = x0 + 0.27
            if x0 < nx < x1:
                if ny < 0.806 or ny > 0.934 or nx < x0 + 0.004 or nx > x1 - 0.004:
                    return 225, 212, 198
                if ny < 0.88:
                    # Card tint
                    c = [(216, 176, 166), (222, 198, 162), (168, 146, 158)][i]
                    return c
                return 255, 255, 255

    # Soft header brand logo pill
    if 0.018 < ny < 0.065 and 0.05 < nx < 0.085:
        return 192, 132, 120

    return clamp(r), clamp(g), clamp(b)


# ---------------------------------------------------------------------------
# 2. Generate crisp editorial SVG visuals for Gallery, Studios, Services, About
# ---------------------------------------------------------------------------
SVGS = {
    "gallery-1.svg": ("СВАДЕБНАЯ ИСТОРИЯ", "Нежный утренний свет", "#3a2520", "#c99585", "#f5dcc4"),
    "gallery-2.svg": ("FASHION & EDITORIAL", "Журнальная эстетика", "#221c29", "#b07d8e", "#e6c9a8"),
    "gallery-3.svg": ("СЕМЕЙНОЕ УТРО", "Живые эмоции", "#3c3228", "#c9a684", "#f8ebd9"),
    "studio-loft.svg": ("ЗАЛ «LOFT SUNLIGHT»", "90 м² • Циклорама • Арки", "#52463a", "#cbb397", "#fbf3e7"),
    "studio-classic.svg": ("ЗАЛ «PARISIAN CLASSIC»", "80 м² • Лепнина • Бархат", "#422c2a", "#d09e94", "#f8e4dd"),
    "studio-neon.svg": ("ЗАЛ «NEON PULSE»", "65 м² • RGB • Глянец", "#151226", "#b8447e", "#f0a96b"),
    "service-portrait.svg": ("ПОРТРЕТ", "Индивидуальная съёмка", "#332622", "#c08478", "#f3dcc9"),
    "service-wedding.svg": ("LOVE STORY", "Свадебная фотосессия", "#3f2e2b", "#d4a497", "#faf0e6"),
    "service-commercial.svg": ("БИЗНЕС", "Коммерческая съёмка", "#24282b", "#9b8a78", "#e8dfd2"),
    "about-studio.svg": ("STUDIOKISS TEAM", "Искусство живого света", "#2b211c", "#b88472", "#eed9c4"),
}


def make_svg(label, subtitle, c1, c2, c3, idx):
    cx_orb = 780 + (idx % 3) * 80
    cy_orb = 240 + (idx % 2) * 90
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" width="1200" height="760">
  <defs>
    <linearGradient id="bg{idx}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="55%" stop-color="{c2}"/>
      <stop offset="100%" stop-color="{c3}"/>
    </linearGradient>
    <radialGradient id="orb{idx}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
      <stop offset="50%" stop-color="{c3}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="{c3}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="760" fill="url(#bg{idx})"/>
  <circle cx="{cx_orb}" cy="{cy_orb}" r="260" fill="url(#orb{idx})"/>
  <circle cx="260" cy="600" r="190" fill="url(#orb{idx})" opacity="0.5"/>
  <!-- Architectural arch -->
  <path d="M740 760 L740 310 A180 180 0 0 1 1100 310 L1100 760 Z" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="4"/>
  <path d="M775 760 L775 320 A145 145 0 0 1 1065 320 L1065 760 Z" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
  <line x1="920" y1="175" x2="920" y2="760" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
  <line x1="775" y1="450" x2="1065" y2="450" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
  <!-- Stylized camera aperture -->
  <g transform="translate(920, 410)">
    <circle r="74" fill="rgba(22,16,14,0.42)" stroke="rgba(255,255,255,0.75)" stroke-width="3"/>
    <circle r="50" fill="none" stroke="{c3}" stroke-width="2.5" stroke-dasharray="14 8"/>
    <circle r="22" fill="rgba(255,255,255,0.22)"/>
  </g>
  <!-- Editorial framing line -->
  <rect x="44" y="44" width="1112" height="672" rx="18" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
  <text x="90" y="610" fill="rgba(255,255,255,0.85)" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="700" letter-spacing="5">{label}</text>
  <text x="90" y="655" fill="#ffffff" font-family="Georgia, serif" font-size="38" font-weight="700">{subtitle}</text>
</svg>
"""


for i, (fname, (label, sub, c1, c2, c3)) in enumerate(SVGS.items()):
    with open(os.path.join(IMG_DIR, fname), "w", encoding="utf-8") as f:
        f.write(make_svg(label, sub, c1, c2, c3, i))

write_png(os.path.join(OUT_DIR, "screenshot.png"), 600, 450, screenshot_pixel)
print("Generated screenshot.png and", len(SVGS), "SVG assets!")
