import type { NextConfig } from "next";

const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/admin/api/:path*",
        destination: `${backendUrl}/admin/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
