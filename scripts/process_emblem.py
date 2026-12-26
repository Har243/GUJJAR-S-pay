"""Process the uploaded GUJJAR'S PAY emblem JPEG into:
- Crisp anti-aliased transparent PNGs (white & brushed gold)
- PWA / Android launcher icons (192, 512, maskable 512, apple-touch 180)
- Clean smooth SVG path (emblem.svg & favicon.svg)
- Normalized Three.js path data (src/assets/emblemPath.ts)
"""
from __future__ import annotations

import json
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SRC = Path("/data/user/0/ai.antigem/files/home/.gemini/antigravity-cli/brain/e1c5ba25-a7f3-4806-889d-cc69eb75ce91/.user_uploaded/media_1798266929039_10dbb2bd.jpg")
ROOT = Path("/data/user/0/ai.antigem/files/home/.gemini/antigravity-cli/scratch/gujjars-pay")
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
ASSETS = ROOT / "src" / "assets"

ICONS.mkdir(parents=True, exist_ok=True)
ASSETS.mkdir(parents=True, exist_ok=True)


def extract_clean_mask(src_path: Path, size: int = 1024) -> Image.Image:
    """Crop out any outer white JPEG frame, upscale, smooth, threshold cleanly, center."""
    raw = Image.open(src_path).convert("L")
    rw, rh = raw.size
    # Trim the outer thin white border present on the uploaded square JPEG
    inset_x, inset_y = int(rw * 0.05), int(rh * 0.05)
    raw = raw.crop((inset_x, inset_y, rw - inset_x, rh - inset_y))
    # Upscale ~4x first so blur + threshold produces ultra-smooth edges
    up = raw.resize((1200, 1200), Image.Resampling.BICUBIC)
    up = up.filter(ImageFilter.GaussianBlur(radius=3.5))
    # Smooth threshold ramp around 128 for crisp anti-aliased alpha
    lut = []
    for v in range(256):
        if v <= 102:
            lut.append(0)
        elif v >= 154:
            lut.append(255)
        else:
            lut.append(int((v - 102) * 255 / 52))
    mask = up.point(lut, mode="L")
    # Tight bounding box from non-zero pixels
    bbox = mask.getbbox()
    if not bbox:
        raise RuntimeError("No emblem pixels found")
    cropped = mask.crop(bbox)
    cw, ch = cropped.size
    # Pad nicely inside square canvas (emblem occupies ~84% of max dimension)
    target_max = int(size * 0.84)
    scale = target_max / max(cw, ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("L", (size, size), 0)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def make_gradient_rgba(size: int, mask: Image.Image, stops: list[tuple[float, tuple[int, int, int]]]) -> Image.Image:
    """Fill mask with a diagonal metallic gradient."""
    grad = Image.new("RGB", (size, size))
    px = grad.load()
    for y in range(size):
        for x in range(size):
            t = 0.62 * (y / (size - 1)) + 0.38 * (x / (size - 1))
            t = max(0.0, min(1.0, t))
            c0 = stops[0][1]
            c1 = stops[-1][1]
            for i in range(len(stops) - 1):
                t0, col0 = stops[i]
                t1, col1 = stops[i + 1]
                if t0 <= t <= t1:
                    f = (t - t0) / max(1e-6, (t1 - t0))
                    c0 = col0
                    c1 = col1
                    t = f
                    break
            px[x, y] = (
                int(c0[0] + (c1[0] - c0[0]) * t),
                int(c0[1] + (c1[1] - c0[1]) * t),
                int(c0[2] + (c1[2] - c0[2]) * t),
            )
    rgba = grad.convert("RGBA")
    rgba.putalpha(mask)
    return rgba


def make_app_icon(size: int, emblem_mask: Image.Image, scale_ratio: float = 0.62, rounded: bool = False) -> Image.Image:
    """Obsidian dark icon with subtle radial gold glow + metallic gold emblem."""
    bg = Image.new("RGBA", (size, size), (6, 7, 10, 255))
    draw = ImageDraw.Draw(bg)
    cx, cy = size / 2, size / 2
    # Radial ambient glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gp = glow.load()
    max_r = size * 0.56
    for y in range(size):
        dy = y - cy
        for x in range(size):
            dx = x - cx
            d = math.hypot(dx, dy) / max_r
            if d < 1.0:
                a = int((1.0 - d * d) * 62)
                gp[x, y] = (245, 158, 11, a)
    bg = Image.alpha_composite(bg, glow)
    # Subtle inner border frame on non-maskable icons
    if not rounded:
        pass
    # Gold emblem resized onto center
    em_sz = int(size * scale_ratio)
    em_mask = emblem_mask.resize((em_sz, em_sz), Image.Resampling.LANCZOS)
    em_gold = make_gradient_rgba(
        em_sz,
        em_mask,
        [
            (0.0, (255, 244, 184)),
            (0.32, (252, 211, 77)),
            (0.65, (245, 158, 11)),
            (1.0, (180, 83, 9)),
        ],
    )
    # Drop shadow beneath emblem
    shadow_alpha = em_mask.filter(ImageFilter.GaussianBlur(radius=max(2, size * 0.025)))
    shadow_alpha = shadow_alpha.point(lambda a: int(a * 0.45))
    shadow = Image.new("RGBA", (em_sz, em_sz), (245, 158, 11, 255))
    shadow.putalpha(shadow_alpha)
    ox, oy = (size - em_sz) // 2, (size - em_sz) // 2
    bg.alpha_composite(shadow, (ox, oy))
    bg.alpha_composite(em_gold, (ox, oy))

    if rounded:
        corner_mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(corner_mask).rounded_rectangle(
            [0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255
        )
        bg.putalpha(corner_mask)
    return bg


def marching_squares_contour(mask: Image.Image, grid: int = 160) -> list[tuple[float, float]]:
    """Extract the longest closed contour from a binary mask using marching squares."""
    small = mask.resize((grid, grid), Image.Resampling.BILINEAR)
    px = small.load()

    def val(x: int, y: int) -> float:
        if x < 0 or y < 0 or x >= grid or y >= grid:
            return 0.0
        return px[x, y] / 255.0

    iso = 0.5
    # Edge key = rounded float coordinate tuple
    def rk(p: tuple[float, float]) -> tuple[int, int]:
        return (int(round(p[0] * 1000)), int(round(p[1] * 1000)))

    def interp(x1: float, y1: float, v1: float, x2: float, y2: float, v2: float) -> tuple[float, float]:
        if abs(v2 - v1) < 1e-6:
            return ((x1 + x2) / 2.0, (y1 + y2) / 2.0)
        t = (iso - v1) / (v2 - v1)
        t = max(0.0, min(1.0, t))
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))

    # Lookup table of DIRECTED segments keeping interior (val >= iso) on the left.
    # Edge indices: 0=top (TL-TR), 1=right (TR-BR), 2=bottom (BR-BL), 3=left (BL-TL)
    cases = {
        0: [],
        1: [(2, 3)],
        2: [(1, 2)],
        3: [(1, 3)],
        4: [(0, 1)],
        5: [(0, 3), (2, 1)],
        6: [(0, 2)],
        7: [(0, 3)],
        8: [(3, 0)],
        9: [(2, 0)],
        10: [(3, 2), (1, 0)],
        11: [(1, 0)],
        12: [(3, 1)],
        13: [(2, 1)],
        14: [(3, 2)],
        15: [],
    }

    # Build directed segment map using canonical grid-edge IDs so neighboring cells stitch EXACTLY!
    # Horizontal edge between (x, y) and (x+1, y): ('H', x, y)
    # Vertical edge between (x, y) and (x, y+1): ('V', x, y)
    def edge_id(x: int, y: int, e: int) -> tuple[str, int, int]:
        if e == 0:
            return ("H", x, y)
        if e == 1:
            return ("V", x + 1, y)
        if e == 2:
            return ("H", x, y + 1)
        return ("V", x, y)

    def edge_point(x: int, y: int, e: int, tl: float, tr: float, br: float, bl: float) -> tuple[float, float]:
        if e == 0:
            return interp(x, y, tl, x + 1, y, tr)
        if e == 1:
            return interp(x + 1, y, tr, x + 1, y + 1, br)
        if e == 2:
            return interp(x, y + 1, bl, x + 1, y + 1, br)
        return interp(x, y, tl, x, y + 1, bl)

    adj: dict[tuple[str, int, int], list[tuple[str, int, int]]] = {}
    pt_map: dict[tuple[str, int, int], tuple[float, float]] = {}

    for y in range(grid - 1):
        for x in range(grid - 1):
            tl = val(x, y)
            tr = val(x + 1, y)
            br = val(x + 1, y + 1)
            bl = val(x, y + 1)
            idx = (8 if tl >= iso else 0) | (4 if tr >= iso else 0) | (2 if br >= iso else 0) | (1 if bl >= iso else 0)
            segs = cases[idx]
            if not segs:
                continue
            for e_from, e_to in segs:
                k1 = edge_id(x, y, e_from)
                k2 = edge_id(x, y, e_to)
                if k1 not in pt_map:
                    pt_map[k1] = edge_point(x, y, e_from, tl, tr, br, bl)
                if k2 not in pt_map:
                    pt_map[k2] = edge_point(x, y, e_to, tl, tr, br, bl)
                adj.setdefault(k1, []).append(k2)

    visited_edges: set[tuple[tuple[str, int, int], tuple[str, int, int]]] = set()
    loops: list[list[tuple[float, float]]] = []

    for start in list(adj.keys()):
        for nxt in adj[start]:
            if (start, nxt) in visited_edges:
                continue
            loop = [pt_map[start]]
            curr = nxt
            visited_edges.add((start, nxt))
            steps = 0
            while curr != start and steps < 50000:
                steps += 1
                loop.append(pt_map[curr])
                cands = adj.get(curr, [])
                picked = None
                for c in cands:
                    if (curr, c) not in visited_edges:
                        picked = c
                        break
                if picked is None:
                    break
                visited_edges.add((curr, picked))
                curr = picked
            if curr == start and len(loop) >= 20:
                loops.append(loop)

    if not loops:
        raise RuntimeError("No contour loops found")
    print(f"Found {len(loops)} closed contours; largest has {max(len(l) for l in loops)} raw points")

    # Pick loop with largest signed area magnitude
    def poly_area(pts: list[tuple[float, float]]) -> float:
        a = 0.0
        n = len(pts)
        for i in range(n):
            x1, y1 = pts[i]
            x2, y2 = pts[(i + 1) % n]
            a += x1 * y2 - x2 * y1
        return a * 0.5

    best = max(loops, key=lambda l: abs(poly_area(l)))
    # Ensure consistent counter-clockwise winding in Y-up (clockwise in Y-down image coords)
    if poly_area(best) < 0:
        best.reverse()
    norm = [(x * 100.0 / (grid - 1), y * 100.0 / (grid - 1)) for x, y in best]
    return norm


def rdp_closed(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    """Simplify a closed polygon using Ramer-Douglas-Peucker."""
    def perp_dist(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        if dx == 0 and dy == 0:
            return math.hypot(p[0] - a[0], p[1] - a[1])
        t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)
        t = max(0.0, min(1.0, t))
        proj = (a[0] + t * dx, a[1] + t * dy)
        return math.hypot(p[0] - proj[0], p[1] - proj[1])

    def rdp(arr):
        if len(arr) < 3:
            return arr
        a, b = arr[0], arr[-1]
        max_d = -1.0
        idx = 0
        for i in range(1, len(arr) - 1):
            d = perp_dist(arr[i], a, b)
            if d > max_d:
                max_d = d
                idx = i
        if max_d > eps:
            left = rdp(arr[: idx + 1])
            right = rdp(arr[idx:])
            return left[:-1] + right
        return [a, b]

    # Split at farthest pair
    n = len(pts)
    mid = n // 2
    s1 = rdp(pts[: mid + 1])
    s2 = rdp(pts[mid:] + [pts[0]])
    return s1[:-1] + s2[:-1]


def chaikin_smooth(pts: list[tuple[float, float]], iterations: int = 2) -> list[tuple[float, float]]:
    out = pts
    for _ in range(iterations):
        nxt = []
        n = len(out)
        for i in range(n):
            p0 = out[i]
            p1 = out[(i + 1) % n]
            nxt.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
            nxt.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
        out = nxt
    return out


def contour_to_smooth_svg_path(pts: list[tuple[float, float]]) -> str:
    """Quadratic Bezier midpoint smoothing across closed contour."""
    n = len(pts)
    if n < 3:
        return ""
    mids = [((pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2) for i in range(n)]
    parts = [f"M {mids[-1][0]:.2f} {mids[-1][1]:.2f}"]
    for i in range(n):
        cx, cy = pts[i]
        mx, my = mids[i]
        parts.append(f"Q {cx:.2f} {cy:.2f} {mx:.2f} {my:.2f}")
    parts.append("Z")
    return " ".join(parts)


def main():
    print("Extracting clean emblem mask from", SRC)
    mask_1024 = extract_clean_mask(SRC, 1024)

    # Pure white transparent PNG
    white = Image.new("RGBA", (1024, 1024), (255, 255, 255, 255))
    white.putalpha(mask_1024)
    white.save(ICONS / "emblem-white.png")

    # Metallic gold transparent PNG
    gold = make_gradient_rgba(
        1024,
        mask_1024,
        [
            (0.0, (255, 244, 184)),
            (0.32, (252, 211, 77)),
            (0.65, (245, 158, 11)),
            (1.0, (180, 83, 9)),
        ],
    )
    gold.save(ICONS / "emblem-gold.png")

    # App & PWA icons
    make_app_icon(512, mask_1024, scale_ratio=0.68, rounded=False).save(ICONS / "icon-512.png")
    make_app_icon(192, mask_1024, scale_ratio=0.68, rounded=False).save(ICONS / "icon-192.png")
    make_app_icon(512, mask_1024, scale_ratio=0.58, rounded=False).save(ICONS / "maskable-512.png")
    make_app_icon(180, mask_1024, scale_ratio=0.68, rounded=True).save(ICONS / "apple-touch-icon.png")

    # Extract smooth SVG contour + 3D normalized polygon points
    raw_contour = marching_squares_contour(mask_1024, grid=200)
    # Apply gentle smoothing, simplify with tighter RDP so every curve/finger stays crisp!
    smoothed_pre = chaikin_smooth(raw_contour, iterations=1)
    simplified = rdp_closed(smoothed_pre, eps=0.35)
    # Center bounding box inside viewBox 0..100
    xs = [p[0] for p in simplified]
    ys = [p[1] for p in simplified]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    w, h = max_x - min_x, max_y - min_y
    cx, cy = (min_x + max_x) / 2, (min_y + max_y) / 2
    scale = 88.0 / max(w, h)
    centered = [((x - cx) * scale + 50.0, (y - cy) * scale + 50.0) for x, y in simplified]

    svg_path = contour_to_smooth_svg_path(centered)

    # Save standalone emblem.svg
    svg_doc = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
  <defs>
    <linearGradient id="gpGold" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#FFF4B8"/>
      <stop offset="32%" stop-color="#FCD34D"/>
      <stop offset="68%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <path d="{svg_path}" fill="url(#gpGold)"/>
</svg>
"""
    (PUBLIC / "emblem.svg").write_text(svg_doc)

    # Favicon SVG with dark rounded square
    favicon_doc = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="gpGold" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#FFF4B8"/>
      <stop offset="35%" stop-color="#FCD34D"/>
      <stop offset="70%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <rect width="100" height="100" rx="22" fill="#06070A"/>
  <g transform="translate(50 50) scale(0.78) translate(-50 -50)">
    <path d="{svg_path}" fill="url(#gpGold)"/>
  </g>
</svg>
"""
    (PUBLIC / "favicon.svg").write_text(favicon_doc)

    # Export smooth denser polygon for Three.js ExtrudeGeometry (Y flipped upward, range ~[-1, 1])
    dense = chaikin_smooth(centered, iterations=2)
    poly_3d = [[round((x - 50.0) / 44.0, 4), round(-(y - 50.0) / 44.0, 4)] for x, y in dense]

    ts = f"""// Auto-generated from the user's uploaded GUJJAR'S PAY emblem by scripts/process_emblem.py
export const EMBLEM_VIEWBOX = "0 0 100 100";
export const EMBLEM_PATH_D = {json.dumps(svg_path)};
// Normalized closed polygon in [-1, 1] (Y-up) for Three.js ExtrudeGeometry
export const EMBLEM_POLYGON_3D: ReadonlyArray<readonly [number, number]> = {json.dumps(poly_3d)};
"""
    (ASSETS / "emblemPath.ts").write_text(ts)
    print(f"Done! Simplified vertices: {len(centered)}, 3D vertices: {len(poly_3d)}")


if __name__ == "__main__":
    main()
