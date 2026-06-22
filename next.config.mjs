/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Reddit thumbnails / preview images are served from these hosts. We only
  // ever render images that Reddit itself returned via the official API.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.redd.it" },
      { protocol: "https", hostname: "*.redditmedia.com" },
      { protocol: "https", hostname: "*.thumbs.redditmedia.com" },
    ],
  },
};

export default nextConfig;
