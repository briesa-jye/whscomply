import type { NextConfig } from "next";

/*
 * Sent with every response. No script rules: pages are prerendered, so a strict script policy would need a fresh value
 * on each request. Framing is allowed from this site only, because the Assistant shows its own screens in a frame.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // the gate and site map use location, and photos use the camera
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(self), payment=(self), usb=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
