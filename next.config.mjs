/** @type {import('next').NextConfig} */
const isProduction = process.env.NODE_ENV === "production";

// Next injects inline bootstrap scripts, so script-src keeps 'unsafe-inline'.
// The policy still blocks remote script origins, framing, objects and forms
// posting off-site, which is the practical risk for a local judge demo.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  // Readback audio is an object URL of fetched PCM. Without blob: here Chrome
  // rejects the media with MEDIA_ERR_SRC_NOT_SUPPORTED ("URL safety check") and
  // the client silently falls back to the system voice.
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");

const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // The app ships no remote images, so the Image Optimizer is switched off.
  // That removes the remotePatterns DoS surface reported against Next 14
  // without a breaking major upgrade.
  images: {
    unoptimized: true
  },
  async headers() {
    const baseHeaders = [
      {
        key: "X-Content-Type-Options",
        value: "nosniff"
      },
      {
        key: "X-Frame-Options",
        value: "DENY"
      },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin"
      },
      {
        // The app needs the microphone and nothing else. Everything else is
        // denied so a future paste of third-party code cannot ask for it.
        key: "Permissions-Policy",
        value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()"
      },
      {
        key: "Cross-Origin-Opener-Policy",
        value: "same-origin"
      }
    ];

    const productionHeaders = [
      ...baseHeaders,
      {
        key: "Content-Security-Policy",
        value: CONTENT_SECURITY_POLICY
      }
    ];

    return [
      {
        source: "/(.*)",
        headers: isProduction ? productionHeaders : baseHeaders
      }
    ];
  }
};

export default nextConfig;
