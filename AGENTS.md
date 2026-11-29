# Repository Branch & Sync Rules

This repository is a fork of `tanabe/markdown-live-preview` deployed to GitHub Pages at `https://evolarjun.github.io/markdown-live-preview/`.

- **Always make changes on the `local` branch** (or on feature branches branched from and merged into `local`).
- **Never commit to, edit, or push custom changes to `main`.** The `main` branch is reserved as an unmodified mirror of `tanabe/markdown-live-preview:main` so it can always fast-forward cleanly when syncing with upstream.
- **Keep customizations isolated** (e.g., separate CSS/JS files with minimal hooks into `index.html` or `src/main.js`) to minimize merge conflicts when merging `main` into `local`.
- **Keep asset paths relative** (avoid leading `/` paths) because the site is served under the `/markdown-live-preview/` subpath via `.github/workflows/deploy.yml`.
