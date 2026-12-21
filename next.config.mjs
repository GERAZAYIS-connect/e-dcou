/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Module natif libSQL : ne pas le faire passer par le bundler.
  serverExternalPackages: ["libsql"],
}

export default nextConfig
