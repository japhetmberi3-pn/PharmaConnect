import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { groupByDay, historyExpiry, type HistoryEvent } from "@/lib/history";

const ev = (at: string): HistoryEvent => ({ type: "stock", at, title: "x", detail: null, amount: null, actor: null, tag: null, url: "/pharmacie" });

describe("historique de la pharmacie", () => {
  it("regroupe par jour avec Aujourd’hui et Hier", () => {
    const now = new Date(2026, 11, 13, 15, 0);
    const groups = groupByDay([ev(new Date(2026, 11, 13, 10).toISOString()), ev(new Date(2026, 11, 13, 9).toISOString()), ev(new Date(2026, 11, 12, 18).toISOString()), ev(new Date(2026, 11, 8, 8).toISOString())], now);
    assert.deepEqual(groups.map((g) => [g.label, g.events.length]), [["Aujourd’hui", 2], ["Hier", 1], ["mardi 8 décembre", 1]]);
  });

  it("affiche l’année pour une autre année", () => {
    const groups = groupByDay([ev(new Date(2025, 0, 5, 10).toISOString())], new Date(2026, 11, 13));
    assert.equal(groups[0].label, "dimanche 5 janvier 2025");
  });
});

describe("historique des commandes du client (30 jours)", () => {
  it("une commande terminée ou annulée disparaît 30 jours après", () => {
    const d = historyExpiry("delivered", "2026-12-01T10:00:00Z");
    assert.equal(d?.toISOString().slice(0, 10), "2026-12-31");
    assert.notEqual(historyExpiry("cancelled", "2026-12-01T10:00:00Z"), null);
  });

  it("une commande en cours ne disparaît pas", () => {
    for (const s of ["pending", "confirmed", "preparing", "shipped"]) assert.equal(historyExpiry(s, "2026-12-01T10:00:00Z"), null);
    assert.equal(historyExpiry("delivered", null), null);
  });
});
