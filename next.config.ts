import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Le retour Google arrive sur http://127.0.0.1:3000 (FRONTEND_URL du backend) :
  // sans ça, le serveur de dev bloque ses scripts sur cette adresse et la page ne démarre jamais.
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: true,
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
