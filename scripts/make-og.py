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
html = (dist / "index.html").read_text(encoding="utf-8")

# Use the actual print, including the scoped styles, without loading the demo
# or running the scripts that would change the season on the viewer's device.
scene = html[html.index('<div class="scene"'):html.index("</h1>")]
scene = re.sub(r"<script\b.*?</script>", "", scene, flags=re.S)
scene = scene.replace('src="/', 'src="./')
styles = "\n".join(
    (dist / path).read_text(encoding="utf-8")
    for path in re.findall(r'<link rel="stylesheet" href="/([^"]+)"', html)
)
styles = re.sub(r"""url\((["']?)/""", r"url(\1./", styles)
# A local file cannot load a sibling file as a CSS mask in Firefox.
mountains = b64encode((dist / "mountains.webp").read_bytes()).decode("ascii")
styles = styles.replace("./mountains.webp", f"data:image/webp;base64,{mountains}")
page = f"""<!doctype html><html><head><meta charset="utf-8"><style>
{styles}
body .scene {{ height: 630px; }}
body .intro {{ width: 85%; }}
p {{ max-width: 15em; font: 450 28px/1.35 var(--serif); letter-spacing: -.025em; margin-top: 20px; text-wrap: balance; }}
* {{ animation-play-state: paused !important; }}
</style></head><body><div class="print">{scene}</h1>
<p>A Pomodoro timer for the Linux terminal.</p></div></div></div></body></html>"""

with tempfile.TemporaryDirectory(prefix="kelou-og-") as work, tempfile.NamedTemporaryFile(
    dir=dist, suffix=".html", mode="w", encoding="utf-8"
) as src:
    src.write(page)
    src.flush()
    profile = Path(work) / "profile"
    profile.mkdir()
    subprocess.run(
        ["firefox", "--headless", "--no-remote", "--profile", profile, "--window-size=1200,630",
         "--screenshot", root / "public/og.png", Path(src.name).as_uri()],
        check=True, timeout=60, stdout=subprocess.DEVNULL,
    )
print("wrote public/og.png")
