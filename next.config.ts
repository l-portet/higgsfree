import { createRequire } from "node:module";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const { version } = require("./package.json") as { version: string };

/** `NEXT_OUTPUT=standalone` (the Dockerfile): a self-contained Node server in .next/standalone. */
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  // Static pages (prerendered at build time) plus three server routes, the ByteDance, Replicate and Wivy pass-throughs
  // (src/app/api/bytedance, src/app/api/replicate, src/app/api/wivy): those providers refuse browser calls, so theirs
  // go through this server, which stores nothing. Everything else still runs in the browser. Vercel runs the routes as
  // functions; elsewhere they need `next start` or the standalone server.
  ...(standalone
    ? {
        output: "standalone" as const,
        // Vercel adds these from vercel.json; a standalone server sends the same ones itself.
        headers: async () => (require("./vercel.json") as { headers: Awaited<ReturnType<NonNullable<NextConfig["headers"]>>> }).headers,
      }
    : {}),
  poweredByHeader: false,
  // People (and AI answers) guess /pricing; the prices live on /pay-per-clip. Here rather than in vercel.json so the
  // standalone server redirects too.
  redirects: async () => [{ source: "/pricing", destination: "/pay-per-clip", permanent: true }],
  // Generated media are blob: object urls; next/image is not used.
  images: { unoptimized: true },
  // Inlined at build time (the About card).
  env: { NEXT_PUBLIC_APP_VERSION: version },
};

export default nextConfig;
