"""Render IQROQU's 24-second portrait opening promo and its original soundtrack.

Rendering-only tools: Python 3.10+, Pillow, NumPy, fontTools and ffmpeg. Music is
synthesized here: no samples, downloaded songs, lesson audio, API, or network.
"""
import argparse
import math
import random
import subprocess
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
W, H, FPS, DURATION = 1080, 1920, 30, 24
BEAT = 0.5  # 120 BPM; every visual hit below lands on this grid.
RATE = 44100
ARABIC_FONT = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")

# Shot list in seconds. Transitions and soundtrack impacts use the same times.
SHOTS = [("raqi", 0, 3), ("logo", 3, 6), ("letters", 6, 10), ("games", 10, 14),
         ("quran", 14, 18), ("montage", 18, 21), ("finale", 21, 24)]
TRANSITIONS = {6: "whip", 10: "zoom", 14: "iris", 18: "flash", 21: "iris"}
TRANSITION_LENGTH = 0.28
IMPACTS = [1.0, 3.25, 6.0, 10.0, 14.0, 18.0, 21.0]
PALETTES = {
    "raqi": ("#8ef0de", "#138277"), "logo": ("#ffe794", "#f2862f"),
    "letters": ("#c4b5ff", "#5a3fc4"), "games": ("#b7f27e", "#2f9446"),
    "quran": ("#3f9a6f", "#0b2e23"), "finale": ("#fff3cf", "#f4a93f"),
}
MONTAGE = [("DENGAR", "iqro", "#ff8a5b"), ("TIRUKAN", "arab", "#4cc3ff"),
           ("MAIN", "sholat", "#7bd66f"), ("HAFALAN", "doa", "#b98cff"),
           ("UJIAN", "tajwid", "#ffb938"), ("HEBAT!", "nabi", "#ff6f9f")]
CONFETTI = ["#ffd23f", "#ff6f59", "#43d9ad", "#5aa9ff", "#c77dff", "#ffffff"]
INK = "#253a6b"


# ---------- timing helpers ----------
def clamp(x, low=0.0, high=1.0):
    return max(low, min(high, x))


def progress(t, start, length):
    return clamp((t - start) / length)


def lerp(a, b, x):
    return a + (b - a) * x


def ease_out_back(x, overshoot=1.9):
    x -= 1
    return 1 + x * x * ((overshoot + 1) * x + overshoot)


def ease_out_expo(x):
    return 1.0 if x >= 1 else 1 - 2 ** (-10 * x)


def ease_in_out(x):
    return x * x * (3 - 2 * x)


def beat_punch(t, start):
    """1.0 on each beat after start, decaying quickly: drives scale pulses."""
    return 0.0 if t < start else math.exp(-((t - start) % BEAT) * 10)


def rgb(color):
    color = color.lstrip("#")
    return tuple(int(color[i:i + 2], 16) for i in (0, 2, 4))


# ---------- drawing primitives ----------
def place(frame, sprite, cx, cy, scale=1.0, angle=0.0, alpha=1.0, sy=None):
    """Composite a sprite centred on (cx, cy), clipped to the frame."""
    sx, sy = scale, scale if sy is None else sy
    if min(sx, sy) <= 0.01 or alpha <= 0.01:
        return
    img = sprite.resize((max(1, int(sprite.width * sx)), max(1, int(sprite.height * sy))), Image.BICUBIC)
    if angle:
        img = img.rotate(angle, Image.BICUBIC, expand=True)
    if alpha < 1:
        img.putalpha(img.getchannel("A").point(lambda v: int(v * alpha)))
    x, y = int(cx - img.width / 2), int(cy - img.height / 2)
    left, top = max(0, x), max(0, y)
    right, bottom = min(frame.width, x + img.width), min(frame.height, y + img.height)
    if right > left and bottom > top:
        frame.alpha_composite(img.crop((left - x, top - y, right - x, bottom - y)), (left, top))


@lru_cache(maxsize=None)
def gradient(inner, outer, cy=0.42):
    y, x = np.mgrid[0:H, 0:W]
    d = np.clip(np.hypot((x - W / 2) / (W * 0.95), (y - H * cy) / (H * 0.7)), 0, 1) ** 1.3
    a, b = np.array(rgb(inner), float), np.array(rgb(outer), float)
    return Image.fromarray((a + (b - a) * d[..., None]).astype(np.uint8), "RGB").convert("RGBA")


def background(name, t, ray_speed=0.25, ray_color="#ffffff", ray_alpha=34, center=(540, 900)):
    frame = gradient(*PALETTES[name]).copy()
    layer = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    for i in range(14):
        a = t * ray_speed + i * math.tau / 14
        half = math.pi / 28
        d.polygon([(cx, cy), (cx + 2600 * math.cos(a - half), cy + 2600 * math.sin(a - half)),
                   (cx + 2600 * math.cos(a + half), cy + 2600 * math.sin(a + half))],
                  fill=(*rgb(ray_color), ray_alpha))
    frame.alpha_composite(layer)
    return frame


def star(d, cx, cy, r, color, angle=0.0):
    points = [(cx + (r if j % 2 == 0 else r * .45) * math.sin(angle + j * math.pi / 5),
               cy - (r if j % 2 == 0 else r * .45) * math.cos(angle + j * math.pi / 5)) for j in range(10)]
    d.polygon(points, fill=color)


def sparkles(frame, t, seed, count=16, color=(255, 255, 255)):
    rng = random.Random(seed)
    d = ImageDraw.Draw(frame, "RGBA")
    for _ in range(count):
        x, y, phase, size = rng.uniform(40, W - 40), rng.uniform(80, H - 80), rng.uniform(0, 6), rng.uniform(10, 26)
        twinkle = (math.sin(t * 5 + phase) + 1) / 2
        star(d, x, y + 18 * math.sin(t * 1.3 + phase), size * (0.4 + twinkle * 0.6), (*color, int(90 + 165 * twinkle)), t + phase)


def shockwave(frame, t, start, center, color=(255, 255, 255), length=0.55):
    p = progress(t, start, length)
    if t < start or p >= 1:
        return
    r = 60 + ease_out_expo(p) * 900
    width = max(2, int(42 * (1 - p)))
    ImageDraw.Draw(frame, "RGBA").ellipse((center[0] - r, center[1] - r, center[0] + r, center[1] + r),
                                          outline=(*color, int(230 * (1 - p))), width=width)


class Burst:
    """Deterministic confetti burst with drag and gravity."""

    def __init__(self, start, center, count, seed, speed=1700):
        rng = random.Random(seed)
        self.start, self.center = start, center
        self.parts = [(rng.uniform(0, math.tau), rng.uniform(.3, 1) * speed, rng.choice(CONFETTI),
                       rng.uniform(12, 26), rng.uniform(-9, 9)) for _ in range(count)]

    def draw(self, frame, t):
        dt = t - self.start
        if not 0 <= dt <= 1.8:
            return
        d = ImageDraw.Draw(frame, "RGBA")
        travel = (1 - math.exp(-3.2 * dt)) / 3.2
        fade = int(255 * clamp((1.8 - dt) / 0.5))
        for angle, speed, color, size, spin in self.parts:
            x = self.center[0] + math.cos(angle) * speed * travel
            y = self.center[1] + math.sin(angle) * speed * travel + 520 * dt * dt
            a = spin * dt
            corners = [(x + size * math.cos(a + k), y + size * .55 * math.sin(a + k)) for k in (0.6, 2.5, 3.7, 5.7)]
            d.polygon(corners, fill=(*rgb(color), fade))


def iris(base, inside, p, center=(540, 960), ring=(255, 214, 92)):
    r = ease_in_out(p) * 1200
    mask = Image.new("L", (W, H))
    ImageDraw.Draw(mask).ellipse((center[0] - r, center[1] - r, center[0] + r, center[1] + r), fill=255)
    out = Image.composite(inside, base, mask)
    if 0 < p < 1:
        ImageDraw.Draw(out, "RGBA").ellipse((center[0] - r, center[1] - r, center[0] + r, center[1] + r),
                                            outline=(*ring, 255), width=26)
    return out


def smear(img, amount):
    """Cheap horizontal motion blur for whip pans."""
    if amount < 0.05:
        return img
    small = img.resize((max(8, int(W / (1 + 30 * amount))), H), Image.BILINEAR)
    return Image.blend(img, small.resize((W, H), Image.BILINEAR), clamp(amount))


# ---------- assets ----------
class Assets:
    def __init__(self, out):
        if not ARABIC_FONT.is_file():
            raise SystemExit(f"Missing Arabic font {ARABIC_FONT}; install fonts-dejavu-core")
        font = instantiateVariableFont(TTFont(ROOT / "assets/fonts/Fredoka-Latin.woff"), {"wght": 700}, inplace=True)
        font.flavor = None
        self.font_path = out / "Fredoka-Bold.ttf"
        font.save(self.font_path)
        image = lambda name: Image.open(ROOT / "assets/images" / name).convert("RGBA")
        self.raqi = image("mascot.webp")
        self.logo = image("logo.webp")
        friends = image("running-friends.webp")
        cell = friends.width // 3
        self.kids = [[self.trim(friends.crop((i * cell, row * cell, (i + 1) * cell, (row + 1) * cell)))
                      for row in (0, 1)] for i in range(3)]
        self.cards = {name: self.card(image(f"card-{name}.webp"))
                      for name in ("iqro", "arab", "nabi", "doa", "sholat", "tajwid")}

    @staticmethod
    def trim(img):
        return img.crop(img.getchannel("A").getbbox())

    @staticmethod
    def card(art, w=440, h=294, border=14):
        art = ImageOps.fit(art, (w, h))
        mask = Image.new("L", (w, h))
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), 34, fill=255)
        out = Image.new("RGBA", (w + border * 2, h + border * 2 + 14))
        d = ImageDraw.Draw(out)
        d.rounded_rectangle((0, 14, w + border * 2 - 1, h + border * 2 + 13), 46, fill=(20, 30, 60, 90))
        d.rounded_rectangle((0, 0, w + border * 2 - 1, h + border * 2 - 1), 46, fill="#ffffff")
        out.paste(art, (border, border), mask)
        return out

    @lru_cache(maxsize=None)
    def font(self, size, arabic=False):
        if arabic:
            return ImageFont.truetype(str(ARABIC_FONT), size, layout_engine=ImageFont.Layout.RAQM)
        return ImageFont.truetype(str(self.font_path), size)

    @lru_cache(maxsize=None)
    def text(self, label, size, fill="#ffffff", stroke=INK, arabic=False):
        """Chunky game-style word: outline plus a soft drop shadow."""
        font = self.font(size, arabic)
        sw = max(4, size // 10)
        left, top, right, bottom = font.getbbox(label, stroke_width=sw)
        pad, drop = 20, max(6, size // 12)
        img = Image.new("RGBA", (right - left + pad * 2, bottom - top + pad * 2 + drop))
        d = ImageDraw.Draw(img)
        d.text((pad - left, pad - top + drop), label, font=font, fill=(10, 20, 50, 90),
               stroke_width=sw, stroke_fill=(10, 20, 50, 90))
        d.text((pad - left, pad - top), label, font=font, fill=fill, stroke_width=sw, stroke_fill=stroke)
        return img

    @lru_cache(maxsize=None)
    def pill(self, label, size, fill, color=INK, pad_x=44, pad_y=22):
        font = self.font(size)
        left, top, right, bottom = font.getbbox(label)
        w, h = right - left + pad_x * 2, bottom - top + pad_y * 2
        img = Image.new("RGBA", (w, h + 10))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((0, 10, w - 1, h + 9), h // 2, fill=(10, 20, 50, 80))
        d.rounded_rectangle((0, 0, w - 1, h - 1), h // 2, fill=fill)
        d.text((pad_x - left, pad_y - top), label, font=font, fill=color)
        return img

    @lru_cache(maxsize=None)
    def letter_tile(self, letter, size, color):
        img = Image.new("RGBA", (size + 12, size + 12))
        d = ImageDraw.Draw(img)
        d.ellipse((0, 12, size, size + 11), fill=(20, 10, 60, 80))
        d.ellipse((0, 0, size, size), fill="#fffaf0")
        d.text((size // 2, size // 2), letter, font=self.font(int(size * .55), True), fill=color, anchor="mm")
        return img


# ---------- shots ----------
BURSTS = [Burst(1.0, (540, 1000), 70, 1), Burst(3.25, (540, 640), 90, 2),
          Burst(21.15, (540, 460), 90, 3), Burst(14.0, (540, 960), 40, 4)]


def shot_raqi(a, t):
    f = background("raqi", t, 0.35)
    sparkles(f, t, 1)
    enter = ease_out_back(progress(t, 0.35, 0.65), 1.5)
    wobble = 0.12 * math.sin((t - 1.0) * 22) * math.exp(-(t - 1.0) * 6) if t > 1 else 0
    zoom = 1 + 0.7 * progress(t, 2.55, 0.45) ** 3
    place(f, a.raqi, 540, lerp(H + 500, 1060, enter) + 14 * math.sin(t * 3), 1.32 * zoom * (1 + wobble),
          4 * math.sin(t * 2.6), sy=1.32 * zoom * (1 - wobble))
    shockwave(f, t, 1.0, (540, 1080))
    BURSTS[0].draw(f, t)
    if t >= 1.5:
        pop = ease_out_back(progress(t, 1.5, 0.3))
        place(f, a.pill("Assalamu'alaikum!", 64, "#ffffff"), 540, 430, pop * (1 + .06 * beat_punch(t, 1.5)))
    if t >= 2.0:
        place(f, a.text("ayo main bareng Raqi", 58, "#fff4c2"), 540, 560, ease_out_back(progress(t, 2.0, .3)))
    if t < 0.4:  # open from black
        f = iris(Image.new("RGBA", (W, H), "#0b1430"), f, progress(t, 0, 0.4), (540, 1000), (255, 255, 255))
    return f


def shot_logo(a, t):
    f = background("logo", t, 0.9, ray_alpha=44, center=(540, 640))
    sparkles(f, t, 2, 20, (255, 255, 230))
    slam = progress(t, 3.0, 0.25)
    scale = lerp(4.2, 1.55, slam ** 2) * (1 + 0.05 * beat_punch(t, 3.5))
    place(f, a.logo, 540, 640 + 10 * math.sin(t * 3), scale, alpha=clamp(slam * 3))
    shockwave(f, t, 3.25, (540, 640), (255, 255, 255), 0.6)
    BURSTS[1].draw(f, t)
    shine = progress(t, 4.0, 0.45)
    if 0 < shine < 1:
        band = Image.new("RGBA", (W, H))
        x = lerp(-300, W + 300, shine)
        ImageDraw.Draw(band).polygon([(x, 380), (x + 90, 380), (x - 60, 900), (x - 150, 900)], fill=(255, 255, 255, 150))
        f.alpha_composite(band)
    for i, (word, x, y) in enumerate([("BELAJAR", 540, 1010), ("IQRO", 540, 1150), ("SAMBIL", 540, 1300), ("MAIN!", 540, 1440)]):
        start = 4.0 + i * BEAT
        if t >= start:
            place(f, a.text(word, 132, "#ffffff" if i % 2 == 0 else "#fff27a"), x, y,
                  ease_out_back(progress(t, start, .22), 2.4), 4 * math.sin(t * 4 + i))
    peek = ease_out_back(progress(t, 4.5, 0.4))
    place(f, a.raqi, lerp(W + 300, 900, peek), 1700, 0.95, -12 + 6 * math.sin(t * 5))
    return f


LETTERS = "ابتثجحخدذرزس"


def shot_letters(a, t):
    f = background("letters", t, -0.3, center=(540, 960))
    sparkles(f, t, 3)
    lt = t - 6
    for i, letter in enumerate(LETTERS):
        arrive = ease_out_back(progress(lt, 0.05 * i, 0.75), 1.2)
        angle = i * math.tau / len(LETTERS) + lt * 0.7
        radius = lerp(1500, 410, arrive)
        place(f, a.letter_tile(letter, 132, ["#5a3fc4", "#e2557b", "#1f8f6b"][i % 3]),
              540 + radius * math.cos(angle), 960 + radius * 1.05 * math.sin(angle), 1, 10 * math.sin(lt * 3 + i))
    if lt >= 0.5:
        index = min(2, int((lt - 0.5) / BEAT) % 3)
        punch = beat_punch(t, 6.5)
        center = Image.new("RGBA", (560, 560))
        d = ImageDraw.Draw(center)
        d.ellipse((0, 20, 540, 560), fill=(20, 10, 60, 90))
        d.ellipse((10, 0, 550, 540), fill="#fff6dd", outline="#ffd23f", width=16)
        d.text((280, 250), ["بَ", "بِ", "بُ"][index], font=a.font(300, True), fill="#3b2a99", anchor="mm")
        place(f, center, 540, 960, ease_out_back(progress(lt, 0.5, .3)) * (1 + .12 * punch))
        place(f, a.text(["ba", "bi", "bu"][index], 120, "#ffd23f"), 540, 1300, 1 + .25 * punch)
    drop = ease_out_back(progress(lt, 0.3, 0.4))
    place(f, a.text("LATIHAN IQRO", 118, "#ffffff"), 540, lerp(-200, 260, drop))
    place(f, a.pill("105 kartu  ·  fathah · kasrah · dhammah", 40, "#ffd23f"), 540, lerp(-200, 390, drop))
    return f


def shot_games(a, t):
    lt = t - 10
    f = background("games", t, 0.2, center=(540, 1300))
    d = ImageDraw.Draw(f, "RGBA")
    for i in range(18):  # speed lines rushing left
        y = 520 + (i * 97) % 900
        x = W - ((lt * 2600 + i * 410) % (W + 900))
        d.rounded_rectangle((x, y, x + 260 + (i % 3) * 80, y + 10), 5, fill=(255, 255, 255, 110))
    d.rectangle((0, 1640, W, H), fill="#f6d48a")
    for i in range(8):
        x = W - ((lt * 1400 + i * 260) % (W + 260))
        d.rounded_rectangle((x, 1700, x + 150, 1722), 11, fill="#e2b45c")
    names = ["iqro", "arab", "sholat", "doa", "tajwid", "nabi"]
    for i, name in enumerate(names):
        start = 0.5 + i * BEAT / 2
        if lt >= start:
            p = ease_out_back(progress(lt, start, .35), 1.6)
            col, row = i % 3, i // 3
            place(f, a.cards[name], 190 + col * 350, lerp(-300, 640 + row * 270, p), 0.66,
                  (-6, 5, -3, 6, -5, 3)[i] * (1 + 0.4 * math.sin(lt * 4 + i)))
    for i in range(3):
        p = ease_out_expo(progress(lt, 0.0 + i * 0.2, 0.6))
        x = lerp(-300, 220 + i * 320, p)
        bounce = abs(math.sin((lt + i * .17) * math.pi * 4)) * 46
        pose = a.kids[i][int((lt + i * .1) * 8) % 2]
        place(f, pose, x, 1470 - bounce, 1.1, 5 * math.sin(lt * 12 + i))
    pop = ease_out_back(progress(lt, 0.2, .3), 2.2)
    place(f, a.text("11 CARA MAIN", 128, "#ffffff"), 540, 220, pop * (1 + .06 * beat_punch(t, 10.5)))
    place(f, a.pill("lomba lari · balon · kunang-kunang", 40, "#ffffff"), 540, 350, pop)
    return f


SURAHS = ["Al-Fatihah", "An-Nas", "Al-Falaq", "Al-Ikhlas", "Al-Kautsar", "Al-'Asr", "Al-Kafirun", "Ad-Duha", "Al-Qadr", "Al-Fil"]


def shot_quran(a, t):
    lt = t - 14
    f = background("quran", t, 0.18, "#ffd36b", 40, center=(540, 1150))
    sparkles(f, t, 5, 30, (255, 236, 170))
    for i, name in enumerate(SURAHS):  # surah names drifting up behind Raqi
        y = H + 120 - ((lt * 380 + i * 260) % (H + 400))
        x = 140 + (i * 233) % 800
        place(f, a.pill(name, 34, "#fff3cf", "#1d5a40"), x, y, 1, 8 * math.sin(lt + i), 0.85)
    glow = Image.new("RGBA", (W, H))
    r = 380 + 30 * beat_punch(t, 14)
    ImageDraw.Draw(glow).ellipse((540 - r, 1150 - r, 540 + r, 1150 + r), fill=(255, 214, 92, 60))
    f.alpha_composite(glow)
    place(f, a.raqi, 540, 1180 + 16 * math.sin(t * 2.4), 1.28 * ease_out_back(progress(lt, 0.1, .5)))
    count = int(23 * ease_out_expo(progress(lt, 0.3, 1.1)))
    place(f, a.text(str(count), 250, "#ffd23f", "#123d2c"), 540, 300, 1 + .1 * beat_punch(t, 14.5))
    place(f, a.text("SURAH LENGKAP", 92, "#ffffff", "#123d2c"), 540, 470, ease_out_back(progress(lt, 0.5, .3)))
    if lt >= 1.5:
        place(f, a.pill("164 ayat", 46, "#ffd23f", "#123d2c"), 300, 620, ease_out_back(progress(lt, 1.5, .3)))
    if lt >= 2.0:
        place(f, a.pill("suara qari Al-Husary", 46, "#ffffff", "#123d2c"), 700, 620, ease_out_back(progress(lt, 2.0, .3)))
    BURSTS[3].draw(f, t)
    return f


def shot_montage(a, t):
    lt = t - 18
    index = min(len(MONTAGE) - 1, int(lt / BEAT))
    word, card, color = MONTAGE[index]
    local = lt - index * BEAT
    f = gradient("#ffffff", color, 0.45).copy()
    rays_layer = background("finale", t, 1.2 if index % 2 else -1.2, "#ffffff", 70)
    f = Image.blend(f, rays_layer, 0.25)
    sparkles(f, t, 10 + index, 14)
    punch = 1 + 0.35 * math.exp(-local * 12)
    place(f, a.cards[card], 540, 860, 1.65 * punch, (-5 if index % 2 else 5))
    place(f, a.text(word, 170, "#ffffff"), 540, 1400, ease_out_back(clamp(local / .16), 2.6))
    if local < 0.07:  # one-frame flash on each cut
        f = Image.blend(f, Image.new("RGBA", (W, H), "#ffffff"), 0.7)
    return f


def shot_finale(a, t):
    lt = t - 21
    f = background("finale", t, 0.4, ray_alpha=50, center=(540, 1000))
    sparkles(f, t, 7, 22, (255, 255, 255))
    for i in range(3):  # friends pop up along the bottom edge
        p = ease_out_back(progress(lt, 0.45 + i * 0.12, 0.4))
        place(f, a.kids[i][int(lt * 6) % 2], 210 + i * 330, lerp(H + 300, 1830, p), 1.0, 6 * math.sin(t * 4 + i))
    place(f, a.raqi, 540, lerp(H + 400, 1090, ease_out_back(progress(lt, 0.2, .5))) + 12 * math.sin(t * 3),
          1.1 * (1 + .03 * beat_punch(t, 21.5)), 3 * math.sin(t * 2))
    slam = progress(lt, 0.0, 0.18)
    place(f, a.logo, 540, 380, lerp(3.6, 1.45, slam ** 2), alpha=clamp(slam * 3))
    shockwave(f, t, 21.15, (540, 380))
    BURSTS[2].draw(f, t)
    place(f, a.text("Main. Belajar. Tumbuh.", 70, "#ffffff"), 540, 715, ease_out_back(progress(lt, 0.4, .3)))
    cta = ease_out_back(progress(lt, 0.8, .35), 2.2) * (1 + 0.07 * beat_punch(t, 22.0))
    place(f, a.pill("iqroqu.pages.dev", 70, "#2f9446", "#ffffff", 64, 30), 540, 1470, cta)
    place(f, a.pill("dibuat oleh destalabs", 34, "#fff3cf"), 540, 1590, ease_out_back(progress(lt, 1.1, .3)))
    return f


SHOT_FUNCTIONS = {"raqi": shot_raqi, "logo": shot_logo, "letters": shot_letters, "games": shot_games,
                  "quran": shot_quran, "montage": shot_montage, "finale": shot_finale}


def shot_at(a, t):
    for name, start, end in SHOTS:
        if start <= t < end or end == DURATION:
            return start, SHOT_FUNCTIONS[name](a, t)


def frame_at(a, t):
    start, frame = shot_at(a, t)
    kind, p = TRANSITIONS.get(start), (t - start) / TRANSITION_LENGTH
    if kind and p < 1:
        previous = shot_at(a, start - 1 / FPS)[1] if kind != "flash" else None
        if kind == "whip":
            e = ease_in_out(p)
            canvas = Image.new("RGBA", (W, H))
            canvas.alpha_composite(previous, (0, 0))
            canvas = canvas.transform((W, H), Image.AFFINE, (1, 0, e * W, 0, 1, 0))
            canvas.alpha_composite(frame.crop((0, 0, int(W * e) or 1, H)), (W - (int(W * e) or 1), 0))
            frame = smear(canvas, math.sin(math.pi * p))
        elif kind == "zoom":
            zoomed = previous.resize((int(W * (1 + 2 * p)), int(H * (1 + 2 * p))))
            zoomed = zoomed.crop(((zoomed.width - W) // 2, (zoomed.height - H) // 2,
                                  (zoomed.width + W) // 2, (zoomed.height + H) // 2))
            frame = Image.blend(zoomed.resize((W, H)), frame, ease_in_out(p))
            frame = Image.blend(frame, Image.new("RGBA", (W, H), "#ffffff"), 0.6 * math.sin(math.pi * p))
        elif kind == "iris":
            frame = iris(previous, frame, p)
        else:
            frame = Image.blend(frame, Image.new("RGBA", (W, H), "#ffffff"), 1 - p)
    shake = sum(30 * math.exp(-(t - hit) * 11) for hit in IMPACTS if 0 <= t - hit < 0.45)
    if shake > 1:
        dx, dy = shake * math.sin(t * 93), shake * math.cos(t * 71)
        frame = frame.transform((W, H), Image.AFFINE, (1, 0, dx, 0, 1, dy), Image.BILINEAR, fillcolor="#ffffff")
        frame = frame.resize((int(W * 1.03), int(H * 1.03))).crop((16, 29, 16 + W, 29 + H))
    return frame.convert("RGB")


# ---------- soundtrack ----------
def soundtrack(path):
    """Original 120 BPM opening cue: kick, clap, hats, bass, bells, risers, impacts."""
    n = RATE * DURATION
    mix = np.zeros((2, n))
    rng = np.random.default_rng(37)

    def add(start, signal, gain=1.0, pan=0.0):
        i = int(start * RATE)
        if i >= n:
            return
        signal = signal[: n - i] * gain
        mix[0, i:i + len(signal)] += signal * (1 - pan)
        mix[1, i:i + len(signal)] += signal * (1 + pan)

    def time(duration):
        return np.arange(int(duration * RATE)) / RATE

    def tone(midi, duration, decay, harmonics=((1, 1.0), (2, .3), (3, .12))):
        t = time(duration)
        freq = 440 * 2 ** ((midi - 69) / 12)
        env = np.minimum(1, t / .004) * np.exp(-t * decay)
        return env * sum(level * np.sin(math.tau * freq * h * t) for h, level in harmonics)

    def noise(duration, decay, smooth=1):
        x = rng.uniform(-1, 1, int(duration * RATE))
        if smooth > 1:
            x = np.convolve(x, np.ones(smooth) / smooth, "same")
        else:
            x = np.diff(x, prepend=0)
        return x * np.exp(-time(duration) * decay)

    def kick():
        t = time(.45)
        phase = np.cumsum(48 + 120 * np.exp(-t * 30)) / RATE
        return np.sin(math.tau * phase) * np.exp(-t * 7) + .4 * np.exp(-t * 300)

    def impact():
        t = time(2.2)
        boom = np.sin(math.tau * np.cumsum(38 + 70 * np.exp(-t * 9)) / RATE) * np.exp(-t * 2.4)
        return boom + .5 * noise(2.2, 3.5, 3)

    def riser(start, end):
        t = time(end - start)
        x = t / (end - start)
        sweep = np.sin(math.tau * np.cumsum(220 + 1400 * x ** 2) / RATE)
        add(start, (noise(end - start, 0, 2) * .6 + sweep * .25) * x ** 2.2, .5)

    def whoosh(start, duration=.45):
        t = time(duration)
        add(start, noise(duration, 0, 6) * np.sin(math.pi * t / duration) ** 2, .9)

    chords = [(48, 52, 55, 60), (45, 48, 52, 57), (41, 45, 48, 53), (43, 47, 50, 55)]
    melody = [72, 76, 79, 84, 81, 79, 76, 79, 77, 76, 72, 74, 76, 79, 76, 74]
    bars = int(DURATION / 2)
    for bar in range(bars):
        start, chord = bar * 2, chords[bar % 4]
        for i, midi in enumerate(chord):  # soft pad under everything
            add(start, tone(midi + 12, 2.1, 1.2, ((1, 1), (2, .2))), .05, (i - 1.5) / 3)
        for step in range(16):
            t = start + step * BEAT / 4
            beat_time = start + step * BEAT / 4
            calm = 14 <= t < 18
            if t >= 3.5 and t < 23:
                if step % 4 == 0 and (not calm or step % 8 == 0):
                    add(t, kick(), .95)
                if step % 8 == 4 and not calm:
                    add(t, noise(.2, 22), .55)
                if step % 2 == 1 and not calm:
                    add(t, noise(.05, 90), .18, .3 if step % 4 == 1 else -.3)
                if step % 2 == 0:
                    add(t, tone(chord[0] - 12, .26, 9, ((1, 1), (2, .5), (3, .25))), .5)
            if t >= 0.5 and step % 2 == 0:
                lead = melody[(bar * 8 + step // 2) % len(melody)]
                add(beat_time, tone(lead, .5, 6, ((1, 1), (2, .35), (4, .12))), .2 if t >= 3 else .12,
                    .35 if step % 4 else -.35)
    for t in np.arange(20.0, 21.0, BEAT / 4):  # snare roll into the finale
        add(t, noise(.12, 30), .25 + .35 * (t - 20))
    for hit in IMPACTS:
        add(hit, impact(), 1.0 if hit in (3.25, 21.0) else .7)
    for start, end in [(2.0, 3.2), (13.0, 14.0), (20.0, 21.0)]:
        riser(start, end)
    for start in (5.75, 9.8, 17.8):
        whoosh(start)
    for i, midi in enumerate((60, 64, 67, 72, 76)):  # final bell chord
        add(23.0, tone(midi, 1.0, 2.2), .14, (i - 2) / 4)
    t = np.arange(n) / RATE
    mix *= np.minimum(1, np.minimum(t / .05, (DURATION - t) / .6))
    mix /= np.max(np.abs(mix))
    mix = np.tanh(mix * 2.2) / np.tanh(2.2) * .93
    with wave.open(str(path), "wb") as audio:
        audio.setnchannels(2)
        audio.setsampwidth(2)
        audio.setframerate(RATE)
        audio.writeframes((mix.T * 32767).astype("<i2").tobytes())


def render(out, stills):
    out.mkdir(parents=True, exist_ok=True)
    assets = Assets(out)
    audio = out / "iqroqu-original-music.wav"
    soundtrack(audio)
    output = out / "iqroqu-promo-portrait-1080x1920.mp4"
    partial = output.with_suffix(".partial.mp4")
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{W}x{H}", "-r", str(FPS), "-i", "pipe:0", "-i", str(audio), "-c:v", "libx264",
               "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", "-shortest", str(partial)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for number in range(DURATION * FPS):
            t = number / FPS
            frame = frame_at(assets, t)
            if number in stills:
                frame.save(out / f"frame-{t:05.2f}.jpg", quality=88)
            encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("ffmpeg export failed")
    partial.replace(output)
    print(output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "exports")
    parser.add_argument("--stills", type=float, nargs="*", default=[],
                        help="seconds to also save as JPG frames for review")
    args = parser.parse_args()
    render(args.out, {round(s * FPS) for s in args.stills})
