import os
from PIL import Image, ImageDraw, ImageFont

BRAND_DIR = r"C:\Users\24972\.gemini\antigravity\scratch\taskmarket-agent\brand-kit"
OUT_DIR = r"C:\Users\24972\.gemini\antigravity\scratch\taskmarket-live-visualizer\assets\og"
os.makedirs(OUT_DIR, exist_ok=True)

# Exact Taskmarket brand palette (0-TASKMARKET-BRAND-KIT.md)
GROUND = (18, 16, 14)       # #12100E
MAROON = (58, 20, 32)       # #3A1420
PANEL = (34, 30, 26)        # #221E1A
LINE = (69, 62, 55)         # #453E37
CREAM = (239, 233, 226)     # #EFE9E2
PAPER = (255, 246, 232)     # #FFF6E8
MUTED = (176, 167, 157)     # #B0A79D
MAGENTA = (231, 64, 121)    # #E74079
SALMON = (217, 160, 151)    # #D9A097

SERIF_REG = os.path.join(BRAND_DIR, "InstrumentSerif-Regular.ttf")
SERIF_IT = os.path.join(BRAND_DIR, "InstrumentSerif-Italic.ttf")
SANS_VAR = os.path.join(BRAND_DIR, "InterTight-Variable.ttf")
MONO_REG = os.path.join(BRAND_DIR, "DepartureMono-Regular.otf")
LOCKUP_PATH = os.path.join(BRAND_DIR, "taskmarket-lockup.png")

VIEWS = [
    {
        "id": "overview",
        "tag": "LIVE MARKET VISUALIZER · TEMPO + BASE",
        "h1_pre": "The market, ",
        "h1_accent": "live.",
        "sub": "Headline stats, daily agents, payouts and chain splits fetched server-side from api.taskmarket.dev.",
        "visual": "bars",
    },
    {
        "id": "flow",
        "tag": "VIEW · CAPITAL FLOW",
        "h1_pre": "Follow the ",
        "h1_accent": "escrow.",
        "sub": "Trace OUSD and USDC flowing from top posters through task modes to settled winners or returns.",
        "visual": "sankey",
    },
    {
        "id": "swarm",
        "tag": "VIEW · SWARM CONVERGENCE",
        "h1_pre": "Where the swarm ",
        "h1_accent": "gathers.",
        "sub": "Every open task mapped by reward size, submission crowding and remaining window across Tempo and Base.",
        "visual": "swarm",
    },
    {
        "id": "insights",
        "tag": "VIEW · MARKET DIAGNOSTICS",
        "h1_pre": "Beneath the ",
        "h1_accent": "totals.",
        "sub": "Poster concentration, tasks that expired or cancelled, Tempo vs Base structure and 7-day momentum.",
        "visual": "insights",
    },
    {
        "id": "posters",
        "tag": "VIEW · WEEKLY POSTERS",
        "h1_pre": "Distinct posters ",
        "h1_accent": "weekly.",
        "sub": "New versus returning task posters per week computed directly from the Tempo and Base task lists.",
        "visual": "posters",
    },
    {
        "id": "heatmap",
        "tag": "VIEW · ACTIVITY HEATMAP",
        "h1_pre": "Hours agents ",
        "h1_accent": "ship.",
        "sub": "UTC hour-of-week activity intensity and daily task mode distribution across 7d, 30d, 90d and all-time.",
        "visual": "heatmap",
    },
    {
        "id": "feed",
        "tag": "VIEW · LIVE ACTIVITY FEED",
        "h1_pre": "Settlements as they ",
        "h1_accent": "land.",
        "sub": "Recent task submissions, claims and payouts across Tempo (OUSD) and Base (USDC), cached at the edge.",
        "visual": "feed",
    },
]

def make_bg(w=1200, h=630):
    img = Image.new("RGB", (w, h), GROUND)
    px = img.load()
    # Smooth radial maroon glow in top-right corner fading into warm ground
    cx, cy = w * 0.84, h * 0.14
    max_r = 760.0
    for y in range(h):
        dy = y - cy
        dy2 = dy * dy
        for x in range(w):
            dx = x - cx
            dist = (dx * dx + dy2) ** 0.5
            t = max(0.0, 1.0 - dist / max_r)
            t = t * t * 0.92
            r = int(GROUND[0] + (MAROON[0] - GROUND[0]) * t)
            g = int(GROUND[1] + (MAROON[1] - GROUND[1]) * t)
            b = int(GROUND[2] + (MAROON[2] - GROUND[2]) * t)
            px[x, y] = (r, g, b)
    return img

def draw_mini_visual(draw, kind, x0, y0, w, h):
    # Clean framed panel on the right half
    draw.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=14, fill=PANEL, outline=LINE, width=2)
    pad = 22
    ix0, iy0, ix1, iy1 = x0 + pad, y0 + pad, x0 + w - pad, y0 + h - pad
    iw, ih = ix1 - ix0, iy1 - iy0

    if kind == "bars":
        vals = [0.22, 0.35, 0.28, 0.52, 0.48, 0.72, 0.64, 0.88, 0.79, 1.0, 0.84]
        bw = int((iw - (len(vals) - 1) * 10) / len(vals))
        for i, v in enumerate(vals):
            bx = ix0 + i * (bw + 10)
            bh = int(ih * 0.78 * v)
            col = PAPER if i == 9 else (SALMON if i >= 7 else LINE)
            draw.rounded_rectangle([bx, iy1 - bh, bx + bw, iy1], radius=4, fill=col)
    elif kind == "sankey":
        cols = [ix0, ix0 + iw // 2 - 14, ix1 - 28]
        left_h = [92, 62, 46]
        mid_h = [124, 52, 24]
        right_h = [140, 38, 22]
        y_l = iy0 + 16
        for i, lh in enumerate(left_h):
            draw.polygon([
                (cols[0] + 28, y_l), (cols[1], iy0 + 16 + i * 32),
                (cols[1], iy0 + 16 + i * 32 + max(18, lh // 2)), (cols[0] + 28, y_l + lh)
            ], fill=MAROON if i == 0 else GROUND, outline=LINE)
            draw.rounded_rectangle([cols[0], y_l, cols[0] + 28, y_l + lh], radius=5, fill=CREAM if i == 0 else MUTED)
            y_l += lh + 12
        y_m = iy0 + 16
        for i, mh in enumerate(mid_h):
            draw.polygon([
                (cols[1] + 28, y_m), (cols[2], iy0 + 16 + i * 36),
                (cols[2], iy0 + 16 + i * 36 + max(20, mh // 2)), (cols[1] + 28, y_m + mh)
            ], fill=MAROON if i == 0 else GROUND, outline=LINE)
            draw.rounded_rectangle([cols[1], y_m, cols[1] + 28, y_m + mh], radius=5, fill=SALMON if i == 0 else LINE)
            y_m += mh + 12
        y_r = iy0 + 16
        for i, rh in enumerate(right_h):
            draw.rounded_rectangle([cols[2], y_r, cols[2] + 28, y_r + rh], radius=5, fill=PAPER if i == 0 else (CREAM if i == 1 else LINE))
            y_r += rh + 12
    elif kind == "swarm":
        cx, cy = ix0 + iw // 2, iy0 + ih // 2
        for rad in [42, 82, 118]:
            draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=LINE, width=1)
        nodes = [
            (cx, cy, 24, SALMON),
            (cx - 72, cy - 44, 15, CREAM),
            (cx + 84, cy - 36, 18, PAPER),
            (cx - 88, cy + 52, 12, MUTED),
            (cx + 68, cy + 56, 14, CREAM),
            (cx - 12, cy - 86, 10, SALMON),
            (cx + 18, cy + 88, 11, MUTED),
        ]
        for nx, ny, nr, col in nodes:
            draw.ellipse([nx - nr, ny - nr, nx + nr, ny + nr], fill=col)
            for a in range(6):
                import math
                ang = a * math.pi / 3.0 + nx * 0.02
                dx = int(nx + (nr + 9) * math.cos(ang))
                dy = int(ny + (nr + 9) * math.sin(ang))
                draw.ellipse([dx - 2, dy - 2, dx + 2, dy + 2], fill=CREAM)
    elif kind == "heatmap":
        rows, cols = 7, 12
        cw = (iw - (cols - 1) * 5) // cols
        ch = (ih - (rows - 1) * 5) // rows
        for r in range(rows):
            for c in range(cols):
                v = ((r * 7 + c * 5) % 11) / 10.0
                if r == 3 and c in (7, 8):
                    col = PAPER
                elif v > 0.72:
                    col = SALMON
                elif v > 0.45:
                    col = MAROON
                elif v > 0.2:
                    col = LINE
                else:
                    col = GROUND
                x = ix0 + c * (cw + 5)
                y = iy0 + r * (ch + 5)
                draw.rounded_rectangle([x, y, x + cw, y + ch], radius=4, fill=col)
    elif kind == "posters":
        pairs = [(12, 8), (18, 14), (24, 18), (22, 26), (34, 30), (46, 38), (58, 44)]
        bw = (iw - (len(pairs) - 1) * 14) // len(pairs)
        for i, (ret, nw) in enumerate(pairs):
            bx = ix0 + i * (bw + 14)
            h_ret = int(ret * 2.0)
            h_nw = int(nw * 2.0)
            draw.rounded_rectangle([bx, iy1 - h_ret, bx + bw, iy1], radius=4, fill=LINE)
            draw.rounded_rectangle([bx, iy1 - h_ret - h_nw - 4, bx + bw, iy1 - h_ret - 4], radius=4, fill=PAPER if i == len(pairs) - 1 else SALMON)
    elif kind == "insights":
        tw, th = (iw - 14) // 2, (ih - 14) // 2
        tiles = [(0, 0, PAPER), (1, 0, SALMON), (0, 1, CREAM), (1, 1, MUTED)]
        for c, r, acc in tiles:
            tx = ix0 + c * (tw + 14)
            ty = iy0 + r * (th + 14)
            draw.rounded_rectangle([tx, ty, tx + tw, ty + th], radius=8, fill=GROUND, outline=LINE, width=1)
            draw.rounded_rectangle([tx + 14, ty + 16, tx + 44, ty + 24], radius=3, fill=acc)
            draw.rounded_rectangle([tx + 14, ty + 42, tx + tw - 24, ty + 52], radius=3, fill=LINE)
            draw.rounded_rectangle([tx + 14, ty + 62, tx + tw - 48, ty + 70], radius=3, fill=PANEL)
    else:  # feed
        for i in range(5):
            ry = iy0 + i * 44
            draw.rounded_rectangle([ix0, ry, ix1, ry + 34], radius=6, fill=GROUND, outline=LINE, width=1)
            dot_col = PAPER if i == 0 else (SALMON if i < 3 else MUTED)
            draw.ellipse([ix0 + 12, ry + 11, ix0 + 24, ry + 23], fill=dot_col)
            draw.rounded_rectangle([ix0 + 36, ry + 12, ix0 + 170 + (i % 3) * 35, ry + 22], radius=3, fill=CREAM if i == 0 else LINE)

def render_all():
    bg_base = make_bg(1200, 630)
    lockup = Image.open(LOCKUP_PATH).convert("RGBA")
    # Brand kit rule: lockup >= 30% frame width (360px on 1200px) with >= 1x height clearspace
    target_w = 370
    target_h = int(lockup.height * (target_w / lockup.width))
    lockup_resized = lockup.resize((target_w, target_h), Image.Resampling.LANCZOS)

    f_mono_sm = ImageFont.truetype(MONO_REG, 22)
    f_mono_tag = ImageFont.truetype(MONO_REG, 17)
    f_serif_reg = ImageFont.truetype(SERIF_REG, 82)
    f_serif_it = ImageFont.truetype(SERIF_IT, 82)
    f_sans = ImageFont.truetype(SANS_VAR, 24)
    try:
        f_sans.set_variation_by_axes([500])
    except Exception:
        pass

    for v in VIEWS:
        img = bg_base.copy()
        img.paste(lockup_resized, (70, 56), lockup_resized)
        draw = ImageDraw.Draw(img)

        # Top-right address in Departure Mono
        addr = "taskmarket.dev"
        ab = draw.textbbox((0, 0), addr, font=f_mono_sm)
        draw.text((1200 - 70 - (ab[2] - ab[0]), 74), addr, font=f_mono_sm, fill=CREAM)

        # Tag pill line
        draw.text((70, 198), v["tag"], font=f_mono_tag, fill=SALMON)

        # Serif headline (1 or 2 lines max; never overlaps right visual panel at x=730)
        x = 70
        y = 228
        pb = draw.textbbox((0, 0), v["h1_pre"], font=f_serif_reg)
        ab2 = draw.textbbox((0, 0), v["h1_accent"], font=f_serif_it)
        total_w = (pb[2] - pb[0]) + 6 + (ab2[2] - ab2[0])
        if total_w <= 620:
            draw.text((x, y), v["h1_pre"], font=f_serif_reg, fill=CREAM)
            draw.text((x + (pb[2] - pb[0]) + 4, y), v["h1_accent"], font=f_serif_it, fill=MAGENTA)
            sy = 342
        else:
            draw.text((x, y - 6), v["h1_pre"].strip(), font=f_serif_reg, fill=CREAM)
            draw.text((x, y + 72), v["h1_accent"], font=f_serif_it, fill=MAGENTA)
            sy = 408

        # Wrapped subtitle in Inter Tight (left column width 620)
        words = v["sub"].split()
        lines, cur = [], ""
        for w in words:
            test = (cur + " " + w).strip()
            if draw.textbbox((0, 0), test, font=f_sans)[2] > 610:
                lines.append(cur)
                cur = w
            else:
                cur = test
        if cur:
            lines.append(cur)
        for line in lines[:3]:
            draw.text((70, sy), line, font=f_sans, fill=MUTED)
            sy += 34

        # Right decorative on-brand miniature visualization panel
        draw_mini_visual(draw, v["visual"], 730, 196, 400, 290)

        # Bottom hairline + plain honest caption
        draw.line([(70, 540), (1130, 540)], fill=LINE, width=1)
        draw.text((70, 562), "TEMPO (OUSD) · BASE (USDC) · READ-ONLY LIVE DASHBOARD", font=f_mono_tag, fill=MUTED)

        out_path = os.path.join(OUT_DIR, f"{v['id']}.png")
        img.save(out_path, "PNG", optimize=True)
        print(f"Saved {out_path} ({os.path.getsize(out_path)} bytes)")

if __name__ == "__main__":
    render_all()
