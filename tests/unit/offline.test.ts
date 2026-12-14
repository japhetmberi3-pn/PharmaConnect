import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// localStorage minimal (Node n'en a pas) et événements de fenêtre.
const store = new Map<string, string>();
const ls = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};
Object.assign(globalThis, { localStorage: new Proxy(ls, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }) });
Object.assign(globalThis, { window: { dispatchEvent: () => true } });

const off = await import("@/lib/offline");

describe("Mode hors connexion", () => {
  beforeEach(() => store.clear());

  it("garde une copie des lectures et la relit", () => {
    off.saveCopy("/products/12", { id: 12, name: "Doliprane" });
    assert.deepEqual(off.readCopy("/products/12")?.data, { id: 12, name: "Doliprane" });
  });

  it("ne garde jamais la caisse, la comptabilité ni les livreurs", () => {
    for (const p of ["/shop/cash/state", "/shop/accounting/summary", "/courier/me", "/push/key", "/products/suggest?q=x"]) {
      assert.equal(off.canCache(p), false, p);
      off.saveCopy(p, { secret: true });
      assert.equal(off.readCopy(p), null, p);
    }
  });

  it("sépare les comptes : un autre compte ne voit pas les copies du premier", () => {
    store.set("pharma_connect_token", "jeton-A");
    off.saveCopy("/orders", [{ id: 1 }]);
    store.set("pharma_connect_token", "jeton-B");
    assert.equal(off.readCopy("/orders"), null);
  });

  it("efface tout à la déconnexion, file d'envoi comprise", () => {
    off.saveCopy("/duty", { data: [] });
    off.queue("/conversations/3/messages", { message: "Bonjour" }, "Message");
    off.clearOfflineData();
    assert.equal(off.readCopy("/duty"), null);
    assert.equal(off.outbox().length, 0);
  });

  it("file d'envoi : ajout puis retrait", () => {
    const p = off.queue("/products/4/reviews", { rating: 5 }, "Avis");
    assert.equal(off.outbox().length, 1);
    off.dropPending(p.id);
    assert.equal(off.outbox().length, 0);
  });

  it("refuse les réponses trop lourdes", () => {
    off.saveCopy("/products", { big: "x".repeat(300_000) });
    assert.equal(off.readCopy("/products"), null);
  });
});
