# kelou-site

The website for [Kelou](https://github.com/nuggocto/kelou), served at
[kelou.org](https://kelou.org). It is one static page and a 404 page, built
with [Astro](https://astro.build) and hosted on Cloudflare Pages.

## Develop

Needs Node 24 (see `.node-version`).

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # writes dist/
npm run preview   # serves dist/
```

## Where the content comes from

- **Changelog.** The build downloads `CHANGELOG.md` from the `shrek` branch of
  `nuggocto/kelou`, so rebuild the site after each Kelou release. If the
  download fails, the build fails, so it never publishes an empty changelog.
  The version shown on the page is the newest entry.
- **Terminal picture and Waybar line.** These come from `src/data/capture.json`,
  recorded from a real `kelou` by `scripts/capture-tui.py`. Run it again when a
  release changes the screen:

  ```sh
  pip install pyte
  python scripts/capture-tui.py /usr/bin/kelou
  ```

- **Install script.** `/install.sh` is generated at build time by
  `src/lib/install-script.ts`. It pins the newest release and the SHA-256 from
  that release's `.sha256` file, so rebuild after each release here too.
  `public/_headers` serves it as plain text with a five-minute cache.
- **Link preview.** `public/og.png` comes from `scripts/make-og.py`, which needs
  a fresh `npm run build` and Firefox.
- **Seal.** The 刻漏 outlines in `src/lib/seal-glyphs.ts` are taken from Noto
  Serif CJK TC, so the seal looks the same on machines without a CJK font.

## Deploy

The Cloudflare Pages project `kelou-site` is connected to this repository and
deploys every push to `shrek`. Other branches get preview deployments.

| Setting | Value |
| --- | --- |
| Production branch | `shrek` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Custom domains | `kelou.org`, and `www.kelou.org`, which a redirect rule sends to `kelou.org` with a 301 |

Pages serves `dist/404.html` for any path that doesn't exist.

After a Kelou release, start a new deployment so the changelog, the version
and `/install.sh` pick it up:

```sh
cf pages deployments create kelou-site --branch shrek
```

## Design rules

- Two typefaces: Source Serif 4 for text, JetBrains Mono for code.
- Three font sizes: `--small`, `--body` and `--large` in
  `src/styles/global.css`. Don't add a fourth.
- A flat paper background with no gradients or glows behind the content.
- Colours: paper, ink, one blue for links and water, and seal red for the
  main button.

## License

The code is under the MIT license. Source Serif 4, JetBrains Mono and Noto
Serif CJK are under the SIL Open Font License.
