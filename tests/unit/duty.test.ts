import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dutyDay, dutyPeriod, dutyUntil } from "@/lib/duty";
import { isGuestPath } from "@/lib/access";

const now = new Date(2026, 11, 13, 21, 0); // samedi 13 décembre 2026, 21 h

describe("pharmacies de garde : libellés", () => {
  it("fin de garde en clair", () => {
    assert.equal(dutyUntil(new Date(2026, 11, 14, 8, 0).toISOString(), now), "jusqu’à demain 8 h");
    assert.equal(dutyUntil(new Date(2026, 11, 13, 23, 30).toISOString(), now), "jusqu’à aujourd’hui 23 h 30");
  });
  it("période sur un ou deux jours", () => {
    assert.equal(dutyPeriod(new Date(2026, 11, 14, 8).toISOString(), new Date(2026, 11, 14, 20).toISOString(), now), "demain, 8 h → 20 h");
    assert.match(dutyPeriod(new Date(2026, 11, 19, 20).toISOString(), new Date(2026, 11, 21, 8).toISOString(), now), /^samedi 19 décembre, 20 h → lundi 21 décembre, 8 h$/);
  });
  it("regroupement par jour", () => {
    assert.equal(dutyDay(new Date(2026, 11, 14, 8).toISOString(), now).label, "Demain");
    assert.equal(dutyDay(new Date(2026, 11, 16, 8).toISOString(), now).label, "Mercredi 16 décembre");
  });
});

describe("mot de passe oublié : pages ouvertes sans compte", () => {
  it("accessibles aux visiteurs", () => {
    assert.equal(isGuestPath("/mot-de-passe/oublie"), true);
    assert.equal(isGuestPath("/mot-de-passe/nouveau"), true);
    assert.equal(isGuestPath("/garde"), false);
  });
});
