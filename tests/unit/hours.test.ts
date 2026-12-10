import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { openingStatus, parseHours } from "@/lib/hours";

// 10 décembre 2026 = jeudi.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, 6 + day, h, m); // 6 déc. 2026 = dimanche (day 0)

describe("Horaires des pharmacies", () => {
  it("plage de jours et horaire simple", () => {
    const hours = "Lun-Sam 8h-20h";
    assert.deepEqual(openingStatus(hours, at(4, 10)), { open: true, label: "Ouvert · ferme à 20h" });
    assert.deepEqual(openingStatus(hours, at(4, 21)), { open: false, label: "Fermé · ouvre demain à 8h" });
    assert.deepEqual(openingStatus(hours, at(4, 7, 30)), { open: false, label: "Fermé · ouvre à 8h" });
    assert.deepEqual(openingStatus(hours, at(6, 21)), { open: false, label: "Fermé · ouvre lundi à 8h" });
    assert.equal(openingStatus(hours, at(0, 10))?.open, false);
  });

  it("formulations françaises courantes", () => {
    assert.equal(openingStatus("Du lundi au samedi : 08h00 - 19h30 ; dimanche 9h à 13h", at(0, 11))?.open, true);
    assert.deepEqual(openingStatus("Du lundi au samedi : 08h00 - 19h30", at(2, 19, 0)), { open: true, label: "Ouvert · ferme à 19h30" });
    assert.equal(openingStatus("Lundi au vendredi 8h-12h et 14h-18h", at(3, 13))?.open, false);
    assert.equal(openingStatus("Lundi au vendredi 8h-12h et 14h-18h", at(3, 15))?.open, true);
    assert.equal(openingStatus("Sam, dim 9h-13h", at(0, 10))?.open, true);
    assert.equal(openingStatus("Sam, dim 9h-13h", at(1, 10))?.open, false);
    assert.equal(openingStatus("Tous les jours 7h-22h, fermé le dimanche", at(0, 10))?.open, false);
  });

  it("24h/24 et ouverture de nuit", () => {
    assert.deepEqual(openingStatus("24h/24 7j/7", at(3, 3)), { open: true, label: "Ouvert 24h/24" });
    // Pharmacie de nuit : 20h → 8h, encore ouverte à 2h du matin le lendemain.
    assert.equal(openingStatus("Tous les jours 20h-8h", at(3, 2))?.open, true);
    assert.equal(openingStatus("Tous les jours 20h-8h", at(3, 12))?.open, false);
  });

  it("texte incompris : aucune supposition", () => {
    assert.equal(parseHours("Appelez-nous"), null);
    assert.equal(openingStatus(null), null);
    assert.equal(openingStatus(""), null);
  });
});
