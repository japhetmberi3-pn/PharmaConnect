import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isGuestPath, loginRedirect } from "../../src/lib/access";

describe("Accès des visiteurs non connectés", () => {
  it("seules la connexion, la création de compte, le retour Google et les pages légales sont ouvertes", () => {
    for (const p of ["/connexion", "/inscription", "/auth/google/callback", "/pages/cgu"]) assert.equal(isGuestPath(p), true, p);
    for (const p of ["/", "/produits", "/produits/1-doliprane", "/pharmacies", "/pharmacies/1-essa", "/assistance", "/faq", "/recherche", "/panier", "/pharmacie", "/connexionx", "/inscriptions", "/pages", "/authentification"])
      assert.equal(isGuestPath(p), false, p);
  });

  it("renvoie vers la connexion puis vers la page demandée", () => {
    assert.equal(loginRedirect("/"), "/connexion");
    assert.equal(loginRedirect("/produits/1-doliprane"), "/connexion?next=%2Fproduits%2F1-doliprane");
    assert.equal(loginRedirect("/recherche", "?q=para"), "/connexion?next=%2Frecherche%3Fq%3Dpara");
  });

  it("n'accepte jamais une redirection vers un autre site", () => {
    for (const p of ["//pirate.com", "/\\pirate.com"]) assert.equal(loginRedirect(p), "/connexion", p);
  });
});

import { textFor, TEXT_DEFAULTS } from "../../src/lib/texts";
import { normalizeSite } from "../../src/lib/site";

describe("Textes modifiables du site", () => {
  it("affiche le texte modifié, sinon le texte d'origine", () => {
    assert.equal(textFor("menu.orders", { "menu.orders": "Mes achats" }), "Mes achats");
    assert.equal(textFor("menu.orders", { "menu.orders": "   " }), TEXT_DEFAULTS["menu.orders"]);
    assert.equal(textFor("menu.orders", null), "Mes commandes");
  });

  it("ignore une réponse mal formée", () => {
    assert.deepEqual(normalizeSite({ texts: ["x"] })?.texts, {});
    assert.deepEqual(normalizeSite({ texts: { a: "b", c: 3 } })?.texts, { a: "b" });
  });
});
