"""Render public/og.png, the 1200x630 link preview, from the built site.

Run `bun run build` first. Needs Firefox (headless) on PATH.
Usage: python scripts/make-og.py
"""
import os, re, shutil, subprocess, tempfile

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
html = open(os.path.join(root, "dist", "index.html"), encoding="utf-8").read()
heron = re.search(r'<svg class="heron".*?</svg>', html, re.S).group(0)
seal = re.search(r'<svg[^>]*aria-label="刻漏".*?</svg>', html, re.S).group(0)
seal = re.sub(r'width="\d+" height="\d+"', 'width="52" height="96"', seal, count=1)
font = os.path.join(root, "node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2")

page = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: "S"; src: url("file://{font}") format("woff2"); font-weight: 200 900; }}
html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #f4eee1; color: #1d1b19; font-family: "S", serif; }}
.wrap {{ display: grid; grid-template-columns: 1fr 640px; align-items: center; gap: 24px; height: 630px; padding: 0 56px 0 72px; box-sizing: border-box; }}
h1 {{ font-size: 88px; font-weight: 600; line-height: 1; margin: 24px 0 12px; }}
p {{ font-size: 34px; line-height: 1.3; margin: 0; color: #5d574e; }}
svg.heron {{ display: block; width: 640px; height: auto; }}
</style></head><body><div class="wrap"><div>{seal}<h1>Kelou</h1><p>A Pomodoro timer for the Linux terminal</p></div>{heron}</div></body></html>"""

work = tempfile.mkdtemp(prefix="kelou-og-")
try:
    src = os.path.join(work, "og.html")
    open(src, "w", encoding="utf-8").write(page)
    profile = os.path.join(work, "profile")
    os.mkdir(profile)
    subprocess.run(["firefox", "--headless", "--no-remote", "--profile", profile, "--window-size=1200,630",
                    "--screenshot", os.path.join(root, "public", "og.png"), "file://" + src],
                   check=True, timeout=60, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
finally:
    shutil.rmtree(work, ignore_errors=True)
print("wrote public/og.png")
