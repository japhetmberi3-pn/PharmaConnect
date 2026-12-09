import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { distanceToPath, formatDuration, formatMeters, instruction, meters, type RouteStep } from "@/lib/route";

const step = (s: Partial<RouteStep>): RouteStep => ({ type: "turn", modifier: null, exit: null, name: "", distance: 0, location: [0, 0], ...s });

describe("Consignes d'itinéraire en français", () => {
  it("départ et arrivée", () => {
    assert.equal(instruction(step({ type: "depart", name: "Avenue des Trois Martyrs" })), "Partez par Avenue des Trois Martyrs");
    assert.equal(instruction(step({ type: "depart" })), "Partez");
    assert.equal(instruction(step({ type: "arrive" })), "Vous êtes arrivé à la pharmacie");
  });

  it("virages", () => {
    assert.equal(instruction(step({ modifier: "left", name: "Rue Mbochi" })), "Tournez à gauche sur Rue Mbochi");
    assert.equal(instruction(step({ modifier: "slight right" })), "Tournez légèrement à droite");
    assert.equal(instruction(step({ modifier: "sharp left" })), "Tournez franchement à gauche");
    assert.equal(instruction(step({ modifier: "uturn" })), "Faites demi-tour");
    assert.equal(instruction(step({ type: "end of road", modifier: "right", name: "Bd Lyautey" })), "Au bout de la route, tournez à droite sur Bd Lyautey");
    assert.equal(instruction(step({ type: "fork", modifier: "left" })), "À la bifurcation, restez à gauche");
  });

  it("ronds-points : entrée avec numéro de sortie, puis sortie (sans doublon)", () => {
    assert.equal(instruction(step({ type: "roundabout", exit: 1, name: "Av. de l'Indépendance" })), "Au rond-point, prenez la 1re sortie sur Av. de l'Indépendance");
    assert.equal(instruction(step({ type: "rotary", exit: 3 })), "Au rond-point, prenez la 3e sortie");
    assert.equal(instruction(step({ type: "exit rotary", name: "Rue Mbochi" })), "Sortez du rond-point sur Rue Mbochi");
  });

  it("continuer et types inconnus", () => {
    assert.equal(instruction(step({ type: "continue", modifier: "straight", name: "Av. de la Paix" })), "Continuez tout droit sur Av. de la Paix");
    assert.equal(instruction(step({ type: "new name" })), "Continuez tout droit");
    assert.equal(instruction(step({ type: "nouveau-type", modifier: "right" })), "Tournez à droite");
  });
});

describe("Formats", () => {
  it("distances", () => {
    assert.equal(formatMeters(0), "10 m");
    assert.equal(formatMeters(574), "570 m");
    assert.equal(formatMeters(994), "990 m");
    assert.equal(formatMeters(999), "1 km");
    assert.equal(formatMeters(1306), "1,3 km");
    assert.equal(formatMeters(12000), "12 km");
  });

  it("durées", () => {
    assert.equal(formatDuration(5), "1 min");
    assert.equal(formatDuration(417), "7 min");
    assert.equal(formatDuration(3700), "1 h 02");
  });
});

describe("Géométrie", () => {
  const brazza = { lat: -4.2634, lng: 15.2429 };

  it("distance entre deux points", () => {
    assert.equal(meters(brazza, brazza), 0);
    const pn = { lat: -4.7761, lng: 11.8635 };
    assert.ok(Math.abs(meters(brazza, pn) / 1000 - 380) < 10);
    assert.equal(Math.round(meters(brazza, pn)), Math.round(meters(pn, brazza)));
  });

  it("écart au tracé", () => {
    const path: [number, number][] = [[-4.26, 15.24], [-4.26, 15.25]]; // segment est-ouest ≈ 1,1 km
    assert.equal(Math.round(distanceToPath({ lat: -4.26, lng: 15.245 }, path)), 0); // sur le tracé
    const north = distanceToPath({ lat: -4.2591, lng: 15.245 }, path); // ≈ 100 m au nord
    assert.ok(north > 90 && north < 110, String(north));
    const beyond = distanceToPath({ lat: -4.26, lng: 15.26 }, path); // après la fin : distance au dernier point
    assert.ok(Math.abs(beyond - meters({ lat: -4.26, lng: 15.26 }, { lat: -4.26, lng: 15.25 })) < 5);
  });

  it("tracés dégénérés", () => {
    assert.equal(distanceToPath(brazza, []), Infinity);
    assert.equal(distanceToPath(brazza, [[brazza.lat, brazza.lng]]), 0); // déjà sur place : pas de recalcul en boucle
    assert.equal(Math.round(distanceToPath(brazza, [[brazza.lat, brazza.lng], [brazza.lat, brazza.lng]])), 0);
  });
});
