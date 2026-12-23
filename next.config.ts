import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // With --turbopack, development files keep the same address when their content changes, and a browser
  // may go on using an old copy. This adds a new value to every address each time the server starts.
  ...(process.env.NODE_ENV === "development" && { deploymentId: `dev-${Date.now().toString(36)}` }),

  images: {
    domains: ['oaidalleapiprodscus.blob.core.windows.net'],
    dangerouslyAllowSVG: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "via.placeholder.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "ucarecdn.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "placeimg.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "kokonutui.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
  typescript: {
    ignoreBuildErrors: true, // ✅ Ignore TypeScript type errors during build
  },
  eslint: {
    ignoreDuringBuilds: true, // ✅ This will skip ESLint errors during build
  },

  transpilePackages: ["src/generated/prisma"],

  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // pptxgenjs imports these for Node only and never calls them in the browser.
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:(fs|https)$/, (resource: { request: string }) => {
          resource.request = resource.request.replace("node:", "");
        }),
      );
      config.resolve.fallback = { ...config.resolve.fallback, fs: false, https: false };
    }
    return config;
  },
};


export default nextConfig;