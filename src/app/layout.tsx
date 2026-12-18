import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist_Mono, Poppins } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AuthProvider } from "@/components/AuthProvider";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "PharmaConnect — médicaments et pharmacies au Congo-Brazzaville", template: "%s · PharmaConnect" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["pharmacie", "médicament", "prix", "Brazzaville", "Pointe-Noire", "Congo", "réservation", "pharmacie de garde"],
  openGraph: { type: "website", siteName: SITE_NAME, locale: "fr_CG", title: "PharmaConnect — médicaments et pharmacies au Congo-Brazzaville", description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  // Réservé aux comptes connectés : rien n'est indexé par les moteurs de recherche.
  robots: { index: false, follow: false },
};

/*
 * Tout le site est réservé aux comptes connectés : la page n'est affichée qu'une fois la session
 * lue dans le navigateur. La validation « navigation instantanée » de Next.js ne peut donc pas
 * s'appliquer (segments non rendus côté serveur) : désactivée pour toute l'application.
 */
export const instant = false;

export const viewport: Viewport = { themeColor: "#0b3d36", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${poppins.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">
        <AuthProvider>
          {/* L'en-tête lit l'adresse (?tab=…) : rendu dans le navigateur, sous une limite Suspense. */}
          <Suspense fallback={null}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </AuthProvider>
      </body>
    </html>
  );
}
