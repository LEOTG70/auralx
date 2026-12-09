import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext adapter config — turns the Next.js build into a Cloudflare Worker.
 * Used by `.github/workflows/deploy.yml` → `opennextjs-cloudflare build && wrangler deploy`.
 */
export default defineCloudflareConfig();
