import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // El Excel pesa ~200 KB; se deja margen para archivos más grandes.
    serverActions: { bodySizeLimit: "5mb" },
  },
  serverExternalPackages: ["exceljs"],
};

export default nextConfig;
