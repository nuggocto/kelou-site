"""Render public/og.png, the 1200x630 link preview, from the built site.

Run `bun run build` first. Needs Firefox (headless) on PATH.
Usage: python scripts/make-og.py
"""
import re
import subprocess
import tempfile
from base64 import b64encode
from pathlib import Path

root = Path(__file__).resolve().parents[1]
html = (root / "dist/index.html").read_text(encoding="utf-8")
seal = re.search(r'<svg[^>]*aria-label="刻漏".*?</svg>', html, re.S).group(0)
fonts = root / "node_modules/@fontsource-variable"


def data_url(path, mime):
    return f"data:{mime};base64,{b64encode(path.read_bytes()).decode('ascii')}"


serif = data_url(fonts / "source-serif-4/files/source-serif-4-latin-standard-normal.woff2", "font/woff2")
sans = data_url(fonts / "dm-sans/files/dm-sans-latin-wght-normal.woff2", "font/woff2")
heron = data_url(root / "public/heron.webp", "image/webp")
painting = re.search(r'<div class="painting".*?</div>', html, re.S).group(0)
painting = painting.replace("/heron.webp", heron)
page = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: "Serif"; src: url("{serif}"); font-weight: 200 900; }}
@font-face {{ font-family: "Sans"; src: url("{sans}"); font-weight: 100 1000; }}
body {{ margin: 0 56px 0 72px; height: 630px; display: grid; grid-template-columns: 1fr 640px;
        align-items: center; gap: 24px; color: #191918; }}
h1 {{ display: flex; align-items: center; gap: .16em; margin: 0 0 24px -.04em;
      font: 500 152px/1 "Serif"; font-variation-settings: "opsz" 60; letter-spacing: -.07em; }}
h1 svg {{ height: .39em; width: auto; transform: translateY(-12%) rotate(3deg); }}
p {{ font: 30px/1.35 "Sans"; letter-spacing: -.025em; margin: 0; color: #393936; }}
img {{ display: block; width: 100%; height: auto; filter: brightness(1.015); }}
.painting {{ position: relative; --ink: #191918; }}
.painting svg {{ position: absolute; inset: 0; width: 100%; }}
.wave {{ display: none; }}
</style></head><body><div><h1>Kelou{seal}</h1><p>A Pomodoro timer for the Linux terminal.</p></div>
{painting}</body></html>"""

with tempfile.TemporaryDirectory(prefix="kelou-og-") as work:
    src = Path(work) / "og.html"
    src.write_text(page, encoding="utf-8")
    profile = Path(work) / "profile"
    profile.mkdir()
    subprocess.run(
        ["firefox", "--headless", "--no-remote", "--profile", profile, "--window-size=1200,630",
         "--screenshot", root / "public/og.png", src.as_uri()],
        check=True, timeout=60, stdout=subprocess.DEVNULL,
    )
print("wrote public/og.png")
