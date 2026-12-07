import type { Metadata, Viewport } from "next";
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
};

export const viewport: Viewport = { themeColor: "#0b3d36", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${poppins.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
