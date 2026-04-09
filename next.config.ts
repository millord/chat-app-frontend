import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/chat",
        destination: "http://localhost:3001/chat",
      },
    ];
  },
};

export default nextConfig;
