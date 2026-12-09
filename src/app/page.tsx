import { CategoryGrid } from "@/components/CategoryGrid";
import { SearchBar } from "@/components/SearchBar";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { FaqTeaser, HomeIntro, HowItWorks, PharmacyCta } from "@/components/HomeSections";
import { Tagline } from "@/components/SiteChrome";
import { SITE_URL, siteJsonLd } from "@/lib/seo";
import { HomePharmacies } from "./HomePharmacies";

export const metadata: Metadata = { alternates: { canonical: SITE_URL + "/" }, openGraph: { url: SITE_URL + "/" } };

export default function Home() {
  return (
    <div className="space-y-14">
      <JsonLd data={siteJsonLd()} />
      <section className="pt-4">
        <h1 className="text-[40px] leading-[1.08] font-semibold tracking-[-0.025em] sm:text-[52px]">
          <Tagline />
        </h1>
        <HomeIntro />
        <div className="mt-8 max-w-2xl">
          <SearchBar large />
        </div>
      </section>

      <HowItWorks />

      <section>
        <h2 className="mb-3 text-[15px] font-semibold">Catégories</h2>
        <CategoryGrid />
      </section>

      <HomePharmacies />

      <PharmacyCta />

      <FaqTeaser />
    </div>
  );
}
