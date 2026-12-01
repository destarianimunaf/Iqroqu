# IQROQU social promo

Reproducible 24-second opening-style promo for Reels, Stories and TikTok:
portrait **9:16 / 1080×1920 / 30 fps**, H.264, yuv420p, AAC stereo, and
fast-start metadata. This is a marketing animation, not a recording of the
app interface.

```sh
python3 -m pip install Pillow==12.3.0 fonttools==4.60.1 numpy==2.2.6
python3 marketing/render_promo.py
python3 marketing/render_promo.py --stills 1.2 7.5 22.6  # also save JPG frames
```

Install `ffmpeg` separately. Arabic letters use the system DejaVu Sans Bold
font with Pillow's RAQM layout. Outputs go in the ignored `marketing/exports/`
folder (or `--out /absolute/output/directory`). The app does not download or
run this renderer, its dependencies, video, or soundtrack. Existing in-app
welcome and success motion are unchanged.

## Edit the story

`SHOTS` lists the seven shots and their start/end seconds. Each shot is a
`shot_<name>(assets, t)` function that draws one frame from the time `t`, so
motion is continuous rather than a sequence of still panels:

| Time | Shot | Motion |
| --- | --- | --- |
| 0–3 s | `raqi` | Raqi jumps in from below, shockwave, greeting |
| 3–6 s | `logo` | Logo slams in, burst, copy pops word by word |
| 6–10 s | `letters` | Arabic letter tiles fly in; fathah, kasrah, dhammah |
| 10–14 s | `games` | Game cards drop in while the children race |
| 14–18 s | `quran` | Surah names orbit Raqi; Quran count and reciter |
| 18–21 s | `montage` | Fast card cuts on every half beat |
| 21–24 s | `finale` | Logo, Raqi, children, address, destalabs credit |

`TRANSITIONS` picks the cut between shots (whip, zoom, iris, flash) and
`IMPACTS` marks the seconds where a boom and screen shake land. Everything is
timed to `BEAT` (0.5 s, 120 BPM). The renderer uses the original Raqi,
children, world artwork, logo, and local OFL Fredoka font. Important copy stays
away from common social app overlays; platform crop/UI can vary, so preview in
the chosen publishing app before posting.

`soundtrack()` synthesizes an original 120 BPM opening cue with NumPy: kick,
clap, hats, bass, chords, melody, risers, whooshes on the transitions, and
impact booms. It uses no third-party samples or songs, no Quran recitation,
and no learning speech. Its WAV export can be mixed or reused separately.

Generated MP4/WAV/JPG/TTF exports are not committed. The only website claim
in the video is the public address; no subscription, pricing, certification,
or unverifiable learning outcome is advertised. Audio guidance and limitations
remain documented in the app's README and `assets/audio/SOURCES.md`.
