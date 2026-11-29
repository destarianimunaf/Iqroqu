# IQROQU social promo

Reproducible 24-second portrait **9:16 / 1080×1920 / 24 fps** MP4 for Reels,
Stories and TikTok. H.264, yuv420p, AAC stereo, and fast-start metadata.
This is a marketing illustration, not a recording of the app interface.

```sh
python3 -m pip install Pillow==12.3.0 fonttools==4.60.1
python3 marketing/render_promo.py
```

Install `ffmpeg` separately. Outputs go in the ignored `marketing/exports/`
folder (or `--out /absolute/output/directory`). The app does not download or
run this renderer, its dependencies, video, or soundtrack. Existing in-app
welcome and success motion are unchanged.

## Edit the story

`SCENES` holds six four-second Indonesian panels: introduction, Iqro practice,
games, Quran, learning paths, and the public website. The renderer uses the
original Raqi, children, world artwork, logo, and local OFL Fredoka font.
Important copy stays away from common social app overlays; platform crop/UI
can vary, so preview in the chosen publishing app before posting.

`soundtrack()` synthesizes the original bell/pluck accompaniment (110 BPM)
using Python's standard library. It uses no third-party samples or songs,
no Quran recitation, and no learning speech. Its WAV export can be mixed or
reused separately. It fades in/out and is encoded with the video.

Generated MP4/WAV/JPG/TTF exports are not committed. The only website claim
in the video is the public address; no subscription, pricing, certification,
or unverifiable learning outcome is advertised. Audio guidance and limitations
remain documented in the app's README and `assets/audio/SOURCES.md`.
