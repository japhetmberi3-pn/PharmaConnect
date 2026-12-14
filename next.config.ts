import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Le retour Google arrive sur http://127.0.0.1:3000 (FRONTEND_URL du backend) :
  // sans ça, le serveur de dev bloque ses scripts sur cette adresse et la page ne démarre jamais.
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: true,
  // En-têtes de sécurité sur toutes les pages.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Le site ne peut pas être affiché dans une page d'un autre site (clickjacking).
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Position : seulement pour ce site (carte, « Autour de moi », itinéraire) ; pas de caméra ni micro.
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(), payment=()" },
        ],
      },
    ];
  },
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
