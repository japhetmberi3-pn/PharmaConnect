import type { MetadataRoute } from "next";

/** Installation comme application (téléphone et ordinateur) ; fonctionne aussi hors connexion pour la consultation. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PharmaConnect",
    short_name: "PharmaConnect",
    description: "Trouvez votre médicament dans les pharmacies du Congo-Brazzaville.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f1",
    theme_color: "#0b3d36",
    lang: "fr",
    categories: ["medical", "health", "shopping"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Pharmacies de garde", url: "/garde" },
      { name: "Mes commandes", url: "/commandes" },
      { name: "Messages", url: "/messages" },
    ],
  };
}
