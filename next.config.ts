import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the PageBuilder editor's live preview load this site while it is being edited.
  allowedDevOrigins: ["*.vercel.run"],
  devIndicators: false,
};

export default nextConfig;
