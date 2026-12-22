# Design University AI Worker

This Worker gives the GitHub Pages site a server-side AI endpoint. The browser does not need a vendor API key.

## Deploy in Cloudflare

1. Sign in at https://dash.cloudflare.com/ and open **Workers & Pages**.
2. Create a Worker named `design-university-ai`.
3. Use **Edit code** and paste the contents of `src/index.js`, then deploy.
4. Open the Worker **Settings → Bindings → Add → Workers AI**. Set the binding name to exactly `AI`, then deploy again.
5. Open the Worker's URL (usually `https://design-university-ai.<your-subdomain>.workers.dev`) and check that `/health` returns JSON with `"ok":true`.
6. On the Design University site open **AI assistant**, choose **Cloudflare AI (no provider key)**, paste the Worker URL into the field, and leave the page. The URL is saved in this browser.

No model API key is required. The Worker uses Cloudflare's Workers AI binding and model `@cf/zai-org/glm-4.7-flash`.

## Important

- Workers AI has a daily free allocation of 10,000 Neurons on the Free Workers plan; usage above the allocation requires a paid plan. Some models/features have separate restrictions. Check current pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- The Worker only allows requests from `https://tiram1suu.github.io` and applies a best-effort per-isolate limit of 12 requests per IP per minute. This in-memory limiter is not a complete abuse-prevention system; for a public deployment, add a Cloudflare rate-limiting rule in the dashboard.
- Do not publish account tokens or API keys in this repository.
- The browser's built-in local study coach remains available if the Worker is unavailable.
- The Worker does not store submitted questions or essays itself. Requests are sent to Cloudflare Workers AI for inference; review Cloudflare's current data and privacy terms before using sensitive material.

## Optional CLI deployment

From this directory, after installing Wrangler and authenticating with `npx wrangler login`:

```sh
npx wrangler deploy
```

The `wrangler.toml` file declares the required AI binding. If using the dashboard flow above, make sure the binding is also named `AI`.
