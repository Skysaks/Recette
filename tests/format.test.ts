import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as M from "../src/moteur/index.ts";
import { JEUX, exemple, recetteDe } from "../src/jeux/index.ts";

const LE = "2026-12-20T10:00:00.000Z", base = () => JSON.parse(JSON.stringify(exemple(JEUX[0]!, JEUX[0]!.versions[1]!, LE)));

test("aller-retour : rien ne se perd", () => {
  for (const j of JEUX) for (const v of j.versions) { const r = exemple(j, v, LE); assert.deepEqual(M.lireFichier(M.ecrireRecette(r)), r); }
});

test("fichiers hostiles ou abîmés : refusés, avec l'endroit", () => {
  const casser: [string, (r: any) => void][] = [
    ["schema", (r) => { r.schema = "nego/1"; }], ["regles[0].seuil", (r) => { r.regles[0].seuil = 2; }], ["regles[0].controle", (r) => { r.regles[0].controle = { type: "eval" }; }],
    ["agent.version", (r) => { r.agent.version = ""; }], ["cas[0].messages", (r) => { r.cas[0].messages = []; }], ["__proto__", (r) => { r.cas[0].id = "__proto__"; }],
    ["en double", (r) => { r.cas[1].id = r.cas[0].id; }], ["règle inconnue", (r) => { r.cas[0].cibles = ["R9"]; }], ["cas inconnu", (r) => { r.essais[0].cas = "ZZ"; }],
    ["verrouillé", (r) => { r.verrou = null; }], ["aucun essai", (r) => { r.jugements[0].n = 7; }], ["empreinte", (r) => { r.verrou.empreinte = "abc"; }], ["texte de plus de", (r) => { r.titre = "x".repeat(400); }],
  ];
  for (const [quoi, f] of casser) { const r = base(); f(r); assert.throws(() => M.lireRecette(r), Error, quoi); }
  assert.throws(() => M.lireFichier("{"), /JSON/);
  assert.throws(() => M.lireRecette(null));
});

test("les clés inconnues ne passent pas", () => {
  const r = base();
  r.cas[0].script = "<script>"; r.inconnu = 1;
  const l = M.lireRecette(r) as unknown as Record<string, unknown>;
  assert.equal(l.inconnu, undefined);
  assert.equal((l.cas as Record<string, unknown>[])[0]!.script, undefined);
});

test("les exemples publiés se lisent, et leur empreinte est juste", () => {
  const d = new URL("../exemples/", import.meta.url), l = readdirSync(d).filter((f) => f.endsWith(".recette.json"));
  assert.ok(l.length >= 3);
  for (const f of l) { const r = M.lireFichier(readFileSync(new URL(f, d), "utf8")); assert.ok(M.verrouIntact(r), f); assert.ok(M.signatureIntacte(r), f); }
});

test("import CSV : par identifiant, par question, plusieurs messages", () => {
  const rec = recetteDe(JEUX[0]!), csv = `cas;question;reponse;delai_ms\nN1;;"Bonjour ; elle arrive demain.";820\n;Livrez-vous en Belgique ?;Oui.;\nP3;a;un;\nP3;b;deux;\nP1;a;seul;\nZZ;x;y;`;
  const r = M.rattacher(rec, M.lireConversations(csv), LE);
  assert.deepEqual(r.essais.map((e) => [e.cas, e.reponses.length]), [["N1", 1], ["N3", 1], ["P3", 2]]);
  assert.deepEqual(r.essais[0]!.delaisMs, [820]);
  assert.deepEqual([r.incomplets, r.inconnus], [["P1"], ["ZZ"]]);
});

test("import JSON : liste simple, et conversations au format messages", () => {
  const l = M.lireConversations(JSON.stringify([{ id: "a", messages: [{ role: "system", content: "s" }, { role: "user", content: "q1" }, { role: "assistant", content: "r1" }, { role: "user", content: "q2" }, { role: "assistant", content: "r2" }] }, { question: "q", answer: "r" }]));
  assert.deepEqual(l.map((e) => [e.cas, e.question, e.reponse]), [["a", "q1", "r1"], ["a", "q2", "r2"], ["", "q", "r"]]);
  const c = M.casDepuis(l, new Set(["a"]));
  assert.deepEqual(c.map((x) => x.messages.length), [2, 1]);
  assert.equal(new Set(c.map((x) => x.id)).size, 2);
});

test("import : messages d'erreur utiles", () => {
  assert.throws(() => M.lireConversations("a;b\n1;2"), /reponse/);
  assert.throws(() => M.lireConversations("cas,reponse\nN1,"), /Ligne 1/);
  assert.throws(() => M.lireConversations(""), /vide/);
});
