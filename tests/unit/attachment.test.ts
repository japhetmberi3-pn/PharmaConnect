import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ATTACH_MAX_BYTES, checkAttachment, fileSize } from "@/lib/attachments";

describe("pièces jointes de la messagerie", () => {
  it("accepte photos et documents usuels", () => {
    for (const name of ["ordonnance.jpg", "photo.JPEG", "scan.png", "x.webp", "facture.pdf", "lettre.docx", "stock.xlsx", "notes.txt"]) {
      assert.equal(checkAttachment({ name, size: 1000 }), null, name);
    }
  });
  it("refuse les types dangereux ou inconnus", () => {
    for (const name of ["script.php", "page.html", "logo.svg", "virus.exe", "sans-extension", "photo.heic"]) {
      assert.match(checkAttachment({ name, size: 10 }) ?? "", /pas accepté/, name);
    }
  });
  it("refuse au-delà de 10 Mo", () => {
    assert.equal(checkAttachment({ name: "a.pdf", size: ATTACH_MAX_BYTES }), null);
    assert.match(checkAttachment({ name: "a.pdf", size: ATTACH_MAX_BYTES + 1 }) ?? "", /10 Mo/);
  });
  it("affiche la taille en français", () => {
    assert.equal(fileSize(500), "500 o");
    assert.equal(fileSize(2048), "2 Ko");
    assert.equal(fileSize(3.5 * 1024 * 1024), "3,5 Mo");
  });
});
