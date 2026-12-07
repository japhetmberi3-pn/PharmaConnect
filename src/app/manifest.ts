import type { MetadataRoute } from "next";

/** Installation sur l'écran d'accueil d'un téléphone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PharmaConnect",
    short_name: "PharmaConnect",
    description: "Trouvez votre médicament dans les pharmacies du Congo-Brazzaville.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f5f1",
    theme_color: "#0b3d36",
    lang: "fr",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
