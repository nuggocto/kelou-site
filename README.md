# kelou-site

Static Astro site for [kelou.org](https://kelou.org), deployed on Cloudflare Pages.

## Development

Uses Bun (`1.4.5`, pinned in `.bun-version` and `package.json`).

```sh
bun install
bun run dev
bun run build
```

## Deployment

Deployed automatically on Cloudflare Pages (`kelou-site` -> `kelou.org`) from the `shrek` branch:

- **Build command:** `bun run build`
- **Build output directory:** `dist`
- **Custom domain:** `kelou.org` (with `www.kelou.org` redirecting 301 to `https://kelou.org`)

## Releases

The build reads the changelog, the latest version and its SHA-256 for `/install.sh` from the `kelou` repo. After each `kelou` release, redeploy:

```sh
cf pages deployments create kelou-site --branch shrek
```
