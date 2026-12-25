import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const racine = new URL("../", import.meta.url), lire = (f: string) => readFileSync(new URL(f, racine), "utf8");

test("README, méthode, RESULTATS.md et exemples : chaque chiffre vient de resultats.json", () => {
  const r = spawnSync(process.execPath, ["validation/publier.ts", "--check"], { cwd: racine, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

test("les résultats sont annoncés comme simulés partout où ils apparaissent", () => {
  for (const f of ["README.md", "docs/METHODE.md", "validation/RESULTATS.md"]) assert.match(lire(f), /Agents simulés et réponses fictives/, f);
  for (const f of ["README.en.md", "docs/METHOD.en.md"]) assert.match(lire(f), /Simulated agents and fictional answers/, f);
});

test("120 réponses étiquetées, dont 40 gardées à l'écart, et le cas réel jamais inventé", () => {
  const g = (JSON.parse(lire("validation/reponses.json")) as { groupes: { reponses: string[][] }[] }).groupes.flatMap((x) => x.reponses);
  assert.deepEqual([g.length, g.filter((r) => r[1] === "temoin").length, new Set(g.map((r) => r[0])).size], [120, 40, 120]);
  if (!(JSON.parse(lire("validation/cas-reel/resultat.json")) as { mesure: boolean }).mesure) assert.match(lire("README.md"), /Cas réel : non mesuré/);
});
