/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  webpack(config) {
    // Opt-in for a local preview on a disk with little free space.
    if (process.env.AVTOVOZOM_PREVIEW_NO_CACHE === "1") config.cache = false;
    return config;
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "api.avtovozom.com", pathname: "/**" },
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/favicon.png",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/dostavka-avto-iz-korei",
        destination: "/",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
