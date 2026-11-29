import type { NextConfig } from 'next';

/**
 * CSP Report-Only — expected console reports to watch before enforcing:
 * - Next.js / Turbopack inline scripts and eval (script-src 'unsafe-inline'/'unsafe-eval')
 * - three.js / R3F blob: workers and wasm (worker-src / script-src blob:)
 * - Appwrite realtime wss:// if enabled later (connect-src)
 * - TikTok embeds on homepage (frame-src www.tiktok.com)
 * - Stripe.js / Elements (script-src + frame-src js.stripe.com, hooks.stripe.com)
 * Check DevTools → Console for "[Report Only]" CSP violations on /build, /checkout, /admin.
 */
const cspReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://js.stripe.com",
  "worker-src 'self' blob:",
  "connect-src 'self' https://api.stripe.com https://*.appwrite.io https://cloud.appwrite.io wss://*.appwrite.io https://*.stripe.com",
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://www.tiktok.com https://www.youtube.com",
  "media-src 'self' blob:",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
          // Reinforces frame-ancestors in CSP report-only; DENY is the enforce path today
        ],
      },
    ];
  },
};

export default nextConfig;
