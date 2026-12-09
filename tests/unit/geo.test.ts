import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { directionsUrl, formatDistance, positionOf } from "@/lib/geo";
import { detail, parseDetails } from "@/lib/format";

describe("Position et itinéraire Google Maps", () => {
  it("positionOf", () => {
    assert.deepEqual(positionOf({ latitude: -4.26, longitude: 15.24 }), { lat: -4.26, lng: 15.24 });
    assert.equal(positionOf({ latitude: null, longitude: 15.24 }), null);
    assert.equal(positionOf({}), null);
    assert.deepEqual(positionOf({ latitude: 0, longitude: 0 }), { lat: 0, lng: 0 }); // 0 est une vraie coordonnée
  });

  it("lien d'itinéraire : coordonnées, sinon adresse encodée", () => {
    assert.equal(directionsUrl({ name: "Essa", description: null, latitude: -4.26, longitude: 15.24 }), "https://www.google.com/maps/dir/?api=1&destination=-4.26%2C15.24");
    const url = directionsUrl({ name: "Pharmacie & Co", description: "Adresse : 1 rue Malonga, Brazzaville", latitude: null, longitude: null });
    assert.equal(new URL(url).searchParams.get("destination"), "Pharmacie & Co, 1 rue Malonga, Brazzaville, Congo");
  });

  it("distance lisible", () => {
    assert.equal(formatDistance(null), null);
    assert.equal(formatDistance(undefined), null);
    assert.equal(formatDistance(0.654), "650 m");
    assert.equal(formatDistance(4.47), "4,5 km");
    assert.equal(formatDistance(12.3), "12 km");
  });
});

describe("Fiche pharmacie (« Clé : valeur »)", () => {
  it("sépare les champs du texte libre", () => {
    const { fields, text } = parseDetails("Officine familiale.\nAdresse : 1 rue Malonga, Brazzaville\nTéléphone : 06 600 00 00");
    assert.deepEqual(fields, [["Adresse", "1 rue Malonga, Brazzaville"], ["Téléphone", "06 600 00 00"]]);
    assert.equal(text, "Officine familiale.");
  });

  it("detail ignore la casse et gère l'absence", () => {
    assert.equal(detail("ADRESSE : Bacongo", "adresse"), "Bacongo");
    assert.equal(detail(null, "Adresse"), undefined);
    assert.equal(detail("Horaires : 8h-20h", "Téléphone"), undefined);
  });
});
