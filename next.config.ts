import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: isGitHubPages ? "/fastmoon" : "",
  images: { unoptimized: true },
  poweredByHeader: false,
};

export default nextConfig;
