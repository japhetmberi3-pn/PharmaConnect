import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { monthFr, monthTrend } from "@/lib/format";
import { slideLinkKind } from "@/lib/links";
import { normalizeSite } from "@/lib/site";
import { cn } from "@/lib/utils";

describe("Carrousel de l'accueil : lien « Découvrir »", () => {
  it("accepte les pages du site", () => {
    for (const h of ["/produits?q=coartem", "/pharmacies", "/", " /pages/cgu "]) assert.equal(slideLinkKind(h), "internal", h);
  });
  it("accepte les adresses https", () => {
    assert.equal(slideLinkKind("https://muzaya.cg/offre"), "external");
    assert.equal(slideLinkKind("HTTPS://muzaya.cg"), "external");
  });
  it("ignore les liens piégés ou non sécurisés", () => {
    for (const h of ["//pirate.com", "/\\pirate.com", "javascript:alert(1)", "data:text/html,x", "http://x.cg", "https://", "https:///x", "/pro duits", "mailto:a@b.cg", "", null, undefined]) {
      assert.equal(slideLinkKind(h as string | null | undefined), null, String(h));
    }
  });
});

describe("Contenus du site (réponse de /site)", () => {
  it("garde seulement les images valides du carrousel", () => {
    const site = normalizeSite({
      pages: [{ slug: "cgu", title: "CGU" }],
      slides: [
        { title: "Paludisme", body: null, image_url: "https://api/storage/a.jpg", link: "/produits" },
        { title: "Sans photo", body: null, image_url: "", link: null },
        { title: "Photo invalide", image_url: 42 },
        null,
        { image_url: "https://api/storage/b.jpg" }, // sans titre
      ],
    });
    assert.ok(site);
    assert.deepEqual(site.slides.map((s) => s.title), ["Paludisme"]);
    assert.equal(site.pages.length, 1);
  });
  it("répare une réponse incomplète ou d'une ancienne version", () => {
    assert.deepEqual(normalizeSite({}), { pages: [], faq: [], banner: null, slides: [], settings: {}, texts: {} });
    assert.deepEqual(normalizeSite({ slides: "x", faq: {}, settings: "y" })?.slides, []);
    assert.deepEqual(normalizeSite({ settings: "y" })?.settings, {});
  });
  it("refuse ce qui n'est pas un objet", () => {
    for (const d of [null, undefined, "erreur", 3, []]) assert.equal(normalizeSite(d), null);
  });
});

describe("Tableau de bord pharmacien", () => {
  it("mois en français, même si le serveur répond en anglais", () => {
    assert.deepEqual(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(monthFr), ["juil.", "août", "sept.", "oct.", "nov.", "déc."]);
    assert.equal(monthFr("May"), "mai");
    assert.equal(monthFr("févr."), "févr."); // déjà en français : inchangé
    assert.equal(monthFr("déc."), "déc.");
  });
  it("évolution par rapport au mois dernier", () => {
    assert.equal(monthTrend(245000, 180000), 36);
    assert.equal(monthTrend(90, 100), -10);
    assert.equal(monthTrend(100, 100), 0);
    assert.equal(monthTrend(5000, 0), null); // pas de mois précédent : pas de pourcentage
  });
});

describe("cn (classes shadcn/ui)", () => {
  it("la dernière classe Tailwind l'emporte et les valeurs vides sont ignorées", () => {
    assert.equal(cn("px-5 h-10", "px-3"), "h-10 px-3");
    assert.equal(cn("bg-primary", false, null, undefined, "", "bg-accent"), "bg-accent");
    assert.equal(cn("text-sm", { "font-medium": true, hidden: false }), "text-sm font-medium");
  });
});
