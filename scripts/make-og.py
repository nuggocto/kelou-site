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
dist = root / "dist"


def embed(match: re.Match[str]) -> str:
    path = dist / match[1]
    mime = {".webp": "image/webp", ".woff2": "font/woff2"}[path.suffix]
    return f"url(data:{mime};base64,{b64encode(path.read_bytes()).decode('ascii')})"


def preview() -> str:
    html = (dist / "index.html").read_text(encoding="utf-8")
    cover = re.search(r'<section class="cover".*?</section>', html, re.S)
    if not cover:
        raise ValueError("Missing cover in dist/index.html")
    styles = re.findall(r'<link rel="stylesheet" href="/([^"]+)"', html)
    css = "\n".join((dist / path).read_text(encoding="utf-8") for path in styles)
    css = re.sub(r'url\(/([^()]+)\)', embed, css)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
    {css}
    * {{ animation: none !important; }}
    body .cover {{ min-height: 630px; padding-block: 0 92px; }}
    body .intro {{ --heading: 32px; }}
    body .intro .actions, body .intro .release, .release + span, .seasons {{ display: none !important; }}
    </style></head><body>{cover[0]}</body></html>"""

with tempfile.TemporaryDirectory(prefix="kelou-og-") as work:
    src = Path(work) / "og.html"
    src.write_text(preview(), encoding="utf-8")
    profile = Path(work) / "profile"
    profile.mkdir()
    subprocess.run(
        ["firefox", "--headless", "--no-remote", "--profile", profile, "--window-size=1200,630",
         "--screenshot", root / "public/og.png", src.as_uri()],
        check=True, timeout=60, stdout=subprocess.DEVNULL,
    )
print("wrote public/og.png")
