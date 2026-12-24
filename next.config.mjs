const securityHeaders = [
  // These directives don't restrict Next.js scripts, styles, or development connections.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["libsql", "sharp", "tesseract.js", "@tesseract.js-data/fra"],
  outputFileTracingIncludes: {
    "/api/**": [
      "./node_modules/tesseract.js/src/worker-script/**",
      "./node_modules/@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz",
      "./node_modules/.pnpm/tesseract.js-core@*/node_modules/tesseract.js-core/*.{js,wasm}",
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ]
  },
}

export default nextConfig
