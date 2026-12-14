import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deviceLabel, urlBase64ToUint8Array } from "@/lib/push";

describe("notifications sur l'appareil", () => {
  it("décode la clé VAPID base64url sans remplissage", () => {
    assert.deepEqual([...urlBase64ToUint8Array("AQID-_8")], [1, 2, 3, 251, 255]);
    assert.equal(urlBase64ToUint8Array("B".repeat(87)).length, 65);
  });

  it("nomme l'appareil de façon lisible", () => {
    assert.equal(deviceLabel("Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36"), "Chrome sur Android");
    assert.equal(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Version/17.2 Mobile/15E148 Safari/604.1"), "Safari sur iPhone");
    assert.equal(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36 Edg/120.0"), "Edge sur Windows");
    assert.equal(deviceLabel("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0"), "Firefox sur Linux");
    assert.equal(deviceLabel(""), "Navigateur");
  });
});

describe("service worker", () => {
  it("n'ouvre que des pages du site", async () => {
    const { readFile } = await import("node:fs/promises");
    const src = await readFile(new URL("../../public/sw.js", import.meta.url), "utf8");
    const safeUrl = new Function(`${src.match(/function safeUrl[\s\S]*?\n}/)![0]}; return safeUrl;`)() as (u: unknown) => string;
    assert.equal(safeUrl("/commandes/4"), "/commandes/4");
    for (const bad of ["https://pirate.example", "//pirate.example", "/\\pirate.example", "javascript:alert(1)", 42, undefined]) {
      assert.equal(safeUrl(bad), "/notifications", String(bad));
    }
  });
});

describe("cloche des notifications", () => {
  it("compteur comme dans les grandes applications", async () => {
    const { badge } = await import("@/lib/notify");
    assert.equal(badge(0), null);
    assert.equal(badge(3), "3");
    assert.equal(badge(9), "9");
    assert.equal(badge(10), "9+");
  });

  it("titre, icône et lien selon le type", async () => {
    const { kindOf, linkOf, titleOf } = await import("@/lib/notify");
    const n = (data: Record<string, unknown>) => ({ id: "x", read_at: null, created_at: "", data: { type: "", message: "m", ...data } });
    assert.equal(kindOf(n({ type: "new_order" })), "order");
    assert.equal(kindOf(n({ type: "message_received" })), "message");
    assert.equal(kindOf(n({ type: "inconnu" })), "other");
    assert.equal(titleOf(n({ type: "stock_report" })), "État du stock");
    assert.equal(titleOf(n({ type: "announcement", title: "Fermeture exceptionnelle" })), "Fermeture exceptionnelle");
    assert.equal(linkOf(n({ url: "/commandes/4" })), "/commandes/4");
    for (const bad of ["https://pirate.example", "//pirate.example", "/\\pirate", 42, undefined]) assert.equal(linkOf(n({ url: bad })), "/notifications");
  });
});
