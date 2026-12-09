import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { period } from "@/lib/subscription";

describe("Période d’abonnement", () => {
  it("libellés lisibles", () => {
    assert.equal(period(1), "mois");
    assert.equal(period(3), "3 mois");
    assert.equal(period(6), "6 mois");
    assert.equal(period(12), "an");
  });
});
