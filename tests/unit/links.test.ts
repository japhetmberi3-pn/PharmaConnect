import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { idFromParam, pharmacyHref, productHref, safeNext, slugify } from "@/lib/links";

describe("URL lisibles", () => {
  it("slugify retire accents, ponctuation et limite la longueur", () => {
    assert.equal(slugify("Doliprane 1000 mg — Comprimé"), "doliprane-1000-mg-comprime");
    assert.equal(slugify("  Pharmacie de l'Hôpital !  "), "pharmacie-de-l-hopital");
    assert.equal(slugify("ÉÈÊ àç ñ"), "eee-ac-n");
    assert.equal(slugify("???"), "");
    assert.ok(slugify("a".repeat(200)).length <= 80);
  });

  it("liens produit et pharmacie, avec ou sans nom", () => {
    assert.equal(productHref({ id: 12, name: "Doliprane 1000" }), "/produits/12-doliprane-1000");
    assert.equal(pharmacyHref({ id: 3, name: "Pharmacie du Plateau" }), "/pharmacies/3-pharmacie-du-plateau");
    assert.equal(productHref({ id: 7 }), "/produits/7");
    assert.equal(productHref({ id: 7, name: "???" }), "/produits/7");
  });

  it("idFromParam ne lit que le numéro en tête", () => {
    assert.equal(idFromParam("12-doliprane-1000"), 12);
    assert.equal(idFromParam("12"), 12);
    assert.equal(idFromParam("007-x"), 7);
    for (const bad of ["abc", "12abc", "-1", "", " 12", "1.5", undefined, null]) assert.equal(idFromParam(bad as string), null, String(bad));
  });

  it("un lien et son numéro font l'aller-retour", () => {
    const href = productHref({ id: 42, name: "Coartem 20/120" });
    assert.equal(idFromParam(href.split("/").pop()), 42);
  });
});

describe("safeNext : retour après connexion (redirection ouverte)", () => {
  const origin = "https://pharmaconnect.cg";

  it("garde les pages du site, avec paramètres et ancre", () => {
    assert.equal(safeNext("/produits/12-doliprane", origin), "/produits/12-doliprane");
    assert.equal(safeNext("/recherche?q=para#res", origin), "/recherche?q=para#res");
  });

  it("refuse tout lien vers un autre site", () => {
    for (const evil of [
      "//pirate.com",
      "//pirate.com/connexion",
      "/\\pirate.com",
      "/\\/pirate.com",
      "https://pirate.com",
      "javascript:alert(1)",
      "http:/pirate.com",
      "\\\\pirate.com",
      "",
      null,
    ]) {
      assert.equal(safeNext(evil, origin), null, String(evil));
    }
  });
});
