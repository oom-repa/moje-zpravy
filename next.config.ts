import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Samostatný server pro Docker (záložní cesta mimo Vercel).
  output: "standalone",
  // Ukázkové zprávy a jejich fotky (lib/demo-seed.ts): pro nové uživatele (/) a „Přegenerovat demo data“ (/o-demu).
  outputFileTracingIncludes: { "/": ["./seed/*"], "/o-demu": ["./seed/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
