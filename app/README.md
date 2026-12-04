# o87 gallery (React + R3F)
Source for the root `index.html`. Build output is written to the repo root (`index.html`, `app-assets/`), which Cloudflare Pages serves as-is (no build command).

    cd app && npm install && npm run build

Do not touch the root `package.json`, `wrangler.toml` or `node_modules` (they belong to the o87-chat worker).
