import { strict as assert } from "node:assert";
import { haversineKm, calcScore, inPoland, timeFactor } from "../src/lib/geo";

const d = haversineKm(52.2297, 21.0122, 50.0647, 19.945);
console.log("Warszawa-Krakow km:", d.toFixed(1), "(oczekiwane ~250)");
for (const km of [0, 50, 100, 300]) console.log(km, "km ->", calcScore(km));

for (const [elapsed, expected] of [
  [0, 1], [14.99, 1], [15, 0.75], [29.99, 0.75],
  [30, 0.5], [44.99, 0.5], [45, 0.25], [60, 0.25],
  [65, 0.25], [65.01, 0],
] as const) {
  assert.equal(timeFactor(elapsed), expected, `timeFactor(${elapsed})`);
}
console.log("Mnożniki czasu: progi i limit sprawdzone.");

assert.equal(inPoland(52.2297, 21.0122), true, "Warszawa powinna być w Polsce");
assert.equal(inPoland(50.0647, 19.945), true, "Kraków powinien być w Polsce");
assert.equal(inPoland(52, 14.2), false, "punkt w Niemczech w prostokącie mapy nie może przejść walidacji");
assert.equal(inPoland(54.8, 18.5), false, "punkt na Bałtyku nie może przejść walidacji");
assert.equal(inPoland(52, Number.NaN), false, "nieprawidłowa długość geograficzna");
console.log("Walidacja granicy Polski: miasta, obszar poza krajem i nieprawidłowe dane sprawdzone.");
