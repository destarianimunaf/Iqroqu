"""Render the IQROQU social promo and its original, synthesized soundtrack.

Python 3.10+, Pillow==12.3.0, fonttools==4.60.1 and ffmpeg are rendering-only tools.
No account, API, downloaded music, lesson audio, or application server is used.
"""
import argparse
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
W, H, FPS, DURATION = 1080, 1920, 24, 24
INK, CREAM, GREEN = "#294e43", "#fff6dd", "#597f63"
SCENES = [
    ("DUNIA KECIL, RASA INGIN TAHU BESAR", ["Belajar kecil.", "Petualangan besar."], "Kenalan dengan IQROQU dan Raqi"),
    ("DENGAR. TIRUKAN. COBA LAGI.", ["105 kartu", "latihan Iqro"], "Fathah, kasrah, dan dhammah"),
    ("MAIN SAMBIL MENEMUKAN", ["11 cara main.", "Banyak cerita."], "Huruf, ingatan, balon, dan lari bintang"),
    ("SATU AYAT, SATU LANGKAH", ["Taman Qur'an", "untuk si kecil"], "23 surah lengkap dengan rekaman Al-Husary"),
    ("TEMANI RASA INGIN TAHUNYA", ["Jalur belajar.", "Topik bebas."], "Tantangan usia dan teman-teman baru"),
    ("MULAI PETUALANGAN HARI INI", ["Main. Belajar.", "Tumbuh bersama."], "iqroqu.pages.dev"),
]


def soundtrack(path):
    """24 seconds of original pentatonic bell/pluck music, 110 BPM, stereo PCM."""
    rate, beat = 44100, 60 / 110
    left, right = [0.0] * (rate * DURATION), [0.0] * (rate * DURATION)
    rng = random.Random(37)

    def note(start, duration, midi, gain, pan=0.0, bell=True):
        freq = 440 * 2 ** ((midi - 69) / 12)
        for i in range(int(duration * rate)):
            j = int(start * rate) + i
            if j >= len(left):
                break
            t = i / rate
            envelope = min(1, t / .009) * math.exp(-t * (5 if bell else 3))
            value = math.sin(2 * math.pi * freq * t)
            if bell:
                value += .27 * math.sin(2 * math.pi * freq * 2 * t) * math.exp(-t * 8)
            value *= envelope * gain
            left[j] += value * (1 - pan) / 2
            right[j] += value * (1 + pan) / 2

    melody = [72, 76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 76, 74, 72, 69, 67,
              72, 74, 76, 79, 81, 79, 76, 74, 76, 74, 72, 69, 67, 69, 72, 72]
    chords = [[48, 55, 60, 64], [45, 52, 57, 60], [53, 60, 65, 69], [55, 62, 67, 71]]
    for step in range(math.ceil(DURATION / (beat / 2))):
        start = step * beat / 2
        note(start, .65, melody[step % len(melody)], .22, -.25 if step % 2 else .25)
        if step % 2 == 0:
            chord = chords[(step // 8) % 4]
            for i, midi in enumerate(chord):
                note(start + i * .025, 1.0, midi, .075, (i - 1.5) / 3, False)
        # Quiet brushed percussion; no samples or recognizable third-party tune.
        for i in range(int(rate * .055)):
            j = int(start * rate) + i
            if j >= len(left):
                break
            t = i / rate
            tap = rng.uniform(-1, 1) * math.exp(-t * 90) * .025
            left[j] += tap
            right[j] += tap
    frames = bytearray()
    for i, (a, b) in enumerate(zip(left, right)):
        t = i / rate
        fade = min(1, t / .35, (DURATION - t) / 1.1)
        frames.extend(struct.pack("<hh", int(32767 * math.tanh(a) * fade), int(32767 * math.tanh(b) * fade)))
    with wave.open(str(path), "wb") as audio:
        audio.setnchannels(2)
        audio.setsampwidth(2)
        audio.setframerate(rate)
        audio.writeframes(frames)


def render(out):
    out.mkdir(parents=True, exist_ok=True)
    font = TTFont(ROOT / "assets/fonts/Fredoka-Latin.woff")
    font = instantiateVariableFont(font, {"wght": 550}, inplace=True)
    font.flavor = None
    font.save(out / "Fredoka.ttf")
    fonts = {size: ImageFont.truetype(str(out / "Fredoka.ttf"), size) for size in (28, 32, 38, 42, 46, 52, 66, 92)}
    world = ImageOps.fit(Image.open(ROOT / "assets/images/play-world.webp").convert("RGB"), (W + 180, H + 100))
    logo = Image.open(ROOT / "assets/images/logo.webp").convert("RGBA")
    logo.thumbnail((480, 180))
    raqi = Image.open(ROOT / "assets/images/mascot.webp").convert("RGBA")
    raqi.thumbnail((430, 650))
    friends = Image.open(ROOT / "assets/images/running-friends.webp").convert("RGBA")
    friends = friends.crop((0, 0, friends.width, friends.height // 2))
    friends.thumbnail((920, 620))
    cards = [ImageOps.fit(Image.open(ROOT / ("assets/images/card-" + name + ".webp")).convert("RGBA"), (240, 250)) for name in ("iqro", "arab", "nabi")]

    def center(draw, label, y, size=46, fill=INK):
        draw.text((W // 2, y), label, font=fonts[size], anchor="mt", fill=fill)

    def scene(index, t):
        x = int(90 + 55 * math.sin(t / DURATION * math.pi * 2))
        frame = world.crop((x, 30, x + W, 30 + H)).convert("RGBA")
        veil = Image.new("RGBA", (W, H), (255, 247, 221, 70))
        frame.alpha_composite(veil)
        d = ImageDraw.Draw(frame)
        # Common safe area: core copy stays at x=100..980, y=230..1510.
        d.rounded_rectangle((72, 205, 1008, 700), radius=70, fill=CREAM, outline="#dbc994", width=4)
        frame.alpha_composite(logo, ((W - logo.width) // 2, 265))
        center(d, SCENES[index][0], 465, 28, GREEN)
        local = t % 4
        enter = max(0, 1 - min(1, local / .55)) ** 3 * 80
        for line, label in enumerate(SCENES[index][1]):
            center(d, label, int(525 + line * 100 + enter), 92)
        # Drifting paper stars keep the same visual vocabulary as the game.
        for i in range(7):
            sx, sy = 100 + (i * 149) % 880, 770 + (i * 91) % 550 + 16 * math.sin(t * 1.6 + i)
            points = [(sx + (27 if j % 2 == 0 else 12) * math.sin(j * math.pi / 5), sy - (27 if j % 2 == 0 else 12) * math.cos(j * math.pi / 5)) for j in range(10)]
            d.polygon(points, fill="#e8b958")
        bob = int(14 * math.sin(t * 2.1))
        if index in (0, 5):
            frame.alpha_composite(raqi, ((W - raqi.width) // 2, 775 + bob))
        elif index == 1:
            for i, (big, small) in enumerate((("a", "Fathah"), ("i", "Kasrah"), ("u", "Dhammah"))):
                xx, yy = 115 + i * 290, 870 + int(18 * math.sin(t * 2 + i))
                d.rounded_rectangle((xx, yy, xx + 270, yy + 330), 55, fill=CREAM, outline="#b2b899", width=5)
                d.text((xx + 135, yy + 65), big, font=fonts[92], anchor="mt", fill=GREEN)
                d.text((xx + 135, yy + 220), small, font=fonts[38], anchor="mt", fill=INK)
        elif index in (2, 4):
            frame.alpha_composite(friends, ((W - friends.width) // 2 + int(16 * math.sin(t)), 815 + bob))
            if index == 4:
                for i, card in enumerate(cards):
                    frame.alpha_composite(card, (145 + i * 280, 1170 + int(9 * math.sin(t * 2 + i))))
        else:
            d.rounded_rectangle((190, 830, 890, 1250), 65, fill=CREAM, outline="#b3bd9e", width=6)
            center(d, "23", 870, 92, GREEN)
            center(d, "surah lengkap", 1000, 66)
            center(d, "Teks + arti + audio", 1120, 42)
        d.rounded_rectangle((100, 1440, 980, 1575), 60, fill=GREEN)
        center(d, SCENES[index][2], 1478, 38, CREAM)
        center(d, "IQROQU  /  destalabs", 1620, 32)
        return frame.convert("RGB")

    audio = out / "iqroqu-original-music.wav"
    soundtrack(audio)
    output = out / "iqroqu-promo-portrait-1080x1920.mp4"
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "pipe:0", "-i", str(audio), "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p", "-af", "volume=8dB", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(output)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for number in range(DURATION * FPS):
            t = number / FPS
            index = min(len(SCENES) - 1, int(t // 4))
            frame = scene(index, t)
            # Paper-like crossfade into each scene, no flashing hard cuts.
            if index and t % 4 < .35:
                frame = Image.blend(scene(index - 1, t), frame, (t % 4) / .35)
            if number % (4 * FPS) == FPS:
                frame.save(out / f"scene-{index + 1}.jpg", quality=92)
            encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("ffmpeg export failed")
    print(output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "exports")
    render(parser.parse_args().out)
