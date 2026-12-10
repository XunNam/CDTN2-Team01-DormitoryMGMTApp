import type { NextConfig } from "next";

const backend = new URL(process.env.BACKEND_ORIGIN || "http://127.0.0.1:3001");
if (!["http:", "https:"].includes(backend.protocol)
  || backend.username || backend.password || backend.pathname !== "/"
  || backend.search || backend.hash) {
  throw new Error("BACKEND_ORIGIN must be an HTTP(S) origin without credentials, path or query.");
}

const isProd = process.env.NODE_ENV === "production";
const appOrigin = new URL(process.env.APP_ORIGIN || "http://localhost:3000");
const isHttpsOrigin = appOrigin.protocol === "https:";
const scriptSrc = isProd ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' 'unsafe-eval'";
const cspDirectives = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  ...(isProd && isHttpsOrigin ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Content-Security-Policy", value: cspDirectives },
  ...(isProd && isHttpsOrigin
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { agentUpgrade: "security" },
  // Browser origin can be HTTPS while cloudflared connects over local HTTP.
  allowedDevOrigins: ["localhost", "127.0.0.1", appOrigin.hostname],
  turbopack: { root: process.cwd() },
  async headers() {
    return [{
      source: "/:path*",
      headers: securityHeaders,
    }];
  },
  async rewrites() {
    return [{
      source: "/api/v1/:path*",
      destination: `${backend.origin}/api/v1/:path*`,
    }];
  },
};

export default nextConfig;
