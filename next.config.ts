import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Frame-Options", value: "DENY" },
];

// The component gallery (src/app/dev/components/page.gallery.tsx) is a route only when this is on:
// always during `next dev`, and in a production build only when ENABLE_COMPONENT_GALLERY=1, which
// the end-to-end build sets and a real deployment never does. `npm run check` verifies that a
// normal production build contains no /dev route (scripts/check-build-routes.ts).
const galleryEnabled =
  process.env.NODE_ENV === "development" || process.env.ENABLE_COMPONENT_GALLERY === "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  pageExtensions: ["ts", "tsx", ...(galleryEnabled ? ["gallery.tsx"] : [])],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // Content-Security-Policy carries a per-request nonce, so src/proxy.ts sets it instead.
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
