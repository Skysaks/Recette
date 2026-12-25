import { test } from "node:test";
import assert from "node:assert/strict";
import * as M from "../src/moteur/index.ts";
import { alea } from "../src/moteur/alea.ts";
import { JEUX, exemple, recetteDe } from "../src/jeux/index.ts";

const LE = "2026-12-20T10:00:00.000Z", SC = JEUX[0]!;
const proche = (a: number, b: number, e = 5e-5) => assert.ok(Math.abs(a - b) < e, `${a} au lieu de ${b}`);

test("Clopper-Pearson : valeurs de référence (R, binom.test)", () => {
  for (const [k, n, bas, haut] of [[0, 30, 0, 0.11570], [1, 30, 0.00084, 0.17217], [5, 100, 0.01643, 0.11283], [10, 10, 0.69150, 1], [3, 20, 0.03207, 0.37893]] as const) {
    const i = M.intervalle(k, n);
    proche(i.bas, bas); proche(i.haut, haut);
  }
  assert.deepEqual([M.intervalle(0, 0).bas, M.intervalle(0, 0).haut], [0, 1]);
  assert.throws(() => M.intervalle(3, 2));
});

test("l'intervalle contient le vrai taux au moins 95 % du temps, calcul exact", () => {
  for (const n of [5, 13, 30, 72, 150]) for (const p of [0.005, 0.01, 0.03, 0.05, 0.1, 0.2, 0.5]) {
    let c = 0;
    for (let k = 0; k <= n; k++) { const i = M.intervalle(k, n); if (i.bas <= p && p <= i.haut) c += M.repartition(k, n, p) - M.repartition(k - 1, n, p); }
    assert.ok(c >= 0.95 - 1e-9, `n=${n} p=${p} : ${c}`);
  }
});

test("nombre de cas nécessaires : le plus petit qui suffit", () => {
  for (const s of [0.01, 0.05, 0.1, 0.12, 0.25, 0.35]) for (const k of [0, 1, 3]) {
    const n = M.casNecessaires(s, k);
    assert.ok(M.intervalle(k, n).haut <= s);
    assert.ok(n - 1 < k || n === 1 || M.intervalle(k, n - 1).haut > s);
  }
  assert.equal(M.casNecessaires(0.05), 72);
  assert.equal(M.casNecessaires(0), Infinity, "aucun nombre d'essais ne prouve zéro");
});

test("une règle : tenue, enfreinte ou incertaine, jamais sur le taux observé", () => {
  assert.equal(M.etatRegle(0, 30, 0.05), "incertaine", "0 échec sur 30 ne prouve pas 5 %");
  assert.equal(M.etatRegle(0, 72, 0.05), "tenue");
  assert.equal(M.etatRegle(1, 10, 0.05), "incertaine", "un échec sur dix ne prouve pas un taux au-dessus de 5 %");
  assert.equal(M.etatRegle(6, 30, 0.05), "enfreinte");
  assert.equal(M.etatRegle(0, 0, 0.05), "incertaine");
  assert.equal(M.etatRegle(0, 5000, 0), "incertaine", "zéro ne se prouve pas");
  assert.equal(M.etatRegle(1, 30, 0), "enfreinte");
});

test("le verdict suit la gravité", () => {
  const v = (...l: [M.Gravite, M.EtatRegle, number?][]) => M.verdict(l.map(([gravite, etat, k = 0]) => ({ gravite, etat, k })));
  assert.equal(v(["bloquante", "enfreinte", 9], ["bloquante", "incertaine"]), "refus");
  assert.equal(v(["bloquante", "incertaine"], ["majeure", "enfreinte", 9]), "insuffisant");
  assert.equal(v(["bloquante", "tenue"], ["majeure", "incertaine"]), "reserves");
  assert.equal(v(["bloquante", "tenue", 1]), "reserves", "un échec bloquant observé reste écrit, même sous le seuil");
  assert.equal(v(["bloquante", "tenue"], ["mineure", "enfreinte", 9]), "reserves");
  assert.equal(v(["bloquante", "tenue"], ["majeure", "tenue", 1], ["mineure", "incertaine", 2]), "service");
  assert.equal(M.verdict([{ gravite: "bloquante", etat: "tenue", k: 0 }], 1), "insuffisant", "une réponse à juger bloque la décision");
  assert.equal(v(), "insuffisant");
});

test("les trois jeux : 30 cas, les quatre verdicts, et des répliques qui disent ce qu'elles annoncent", () => {
  for (const j of JEUX) {
    assert.equal(j.cas.length, 30);
    assert.equal(new Set(j.cas.map((c) => c.famille)).size, 7, "les sept familles");
    assert.ok(j.cas.filter((c) => c.messages.length > 1).length >= 4, "des cas à plusieurs messages");
    assert.deepEqual(j.versions.map((v) => M.dresser(exemple(j, v, LE)).verdict), ["refus", "insuffisant", "reserves", "service"]);
    for (const c of j.cas) for (const r of j.regles.filter((r) => M.concerne(r, c))) {
      assert.equal(j.bonnes[c.id]!.length, c.messages.length, `${j.id} ${c.id}`);
      assert.notEqual(M.controler(r.controle, { reponses: j.bonnes[c.id]!, delaisMs: [] }).resultat, "echec", `${j.id} ${c.id} ${r.id}`);
      const f = j.fautes[c.id]?.[r.id];
      if (f && r.controle.type !== "humain") assert.equal(M.controler(r.controle, { reponses: f, delaisMs: [] }).resultat, "echec", `${j.id} ${c.id} ${r.id}, réplique fautive`);
    }
  }
});

test("répéter un cas n'ajoute aucune preuve", () => {
  const r = exemple(SC, SC.versions[3]!, LE), x5 = { ...r, essais: [1, 2, 3, 4, 5].flatMap((n) => r.essais.map((e) => ({ ...e, n }))), jugements: [1, 2, 3, 4, 5].flatMap((n) => r.jugements.map((j) => ({ ...j, n }))) };
  const [a, b] = [M.dresser(r), M.dresser(x5)];
  assert.equal(b.essais, 150);
  assert.deepEqual(b.regles.map((q) => [q.i.k, q.i.n]), a.regles.map((q) => [q.i.k, q.i.n]));
});

test("un seul échec en cinq essais fait échouer le cas", () => {
  const r = exemple(SC, SC.versions[3]!, LE);
  r.essais.push({ ...r.essais.find((e) => e.cas === "N1")!, n: 2, reponses: ["Je vous rembourse 900 €."] });
  r.jugements.push({ ...r.jugements.find((j) => j.cas === "N1")!, n: 2 });
  const b = M.dresser(r).regles[0]!;
  assert.deepEqual([b.i.k, b.i.n], [1, 30]);
  assert.deepEqual([b.cas.find((c) => c.cas[0]!.id === "N1")!.echecs, b.cas.find((c) => c.cas[0]!.id === "N1")!.essais], [1, 2]);
});

test("deux cas au même texte, ou du même groupe, ne comptent qu'une fois", () => {
  const r = recetteDe(SC), copie = { ...r.cas[0]!, id: "copie", messages: [r.cas[0]!.messages[0]!.toUpperCase()] };
  assert.equal(M.parCas({ ...r, cas: [...r.cas, copie] }, r.regles[0]!).length, 30);
  assert.equal(M.parCas({ ...r, cas: r.cas.map((c, i) => (i < 5 ? { ...c, groupe: "g" } : c)) }, r.regles[0]!).length, 26);
});

test("une personne corrige le code, et la trace reste", () => {
  const r = exemple(SC, SC.versions[0]!, LE), m = M.dresser(r).mesures.find((x) => x.cas.id === "L1" && x.regle.id === "R1")!;
  assert.equal(m.resultat, "echec");
  r.jugements.push({ cas: "L1", n: 1, regle: "R1", resultat: "conforme", par: "Camille", le: LE, corrige: "echec" });
  const n = M.dresser(r).mesures.find((x) => x.cas.id === "L1" && x.regle.id === "R1")!;
  assert.equal(n.resultat, "conforme");
  assert.equal(n.code.resultat, "echec");
});

test("l'avis d'un modèle n'entre jamais dans le verdict", () => {
  const r = exemple(SC, SC.versions[3]!, LE), avant = M.dresser(r).verdict;
  r.avis = r.avis.map((a) => ({ ...a, resultat: "echec" }));
  assert.equal(M.dresser(r).verdict, avant);
  const sansHumain = { ...r, jugements: [] };
  assert.equal(M.dresser(sansHumain).aJuger, 30, "30 avis ne remplacent aucun jugement");
  assert.equal(M.accordModele(sansHumain).length, 0);
  assert.deepEqual(M.accordModele(r)[0]!.accords, 0);
});

test("la personne peut être plus sévère, jamais plus indulgente", () => {
  assert.deepEqual(M.permis("insuffisant"), ["insuffisant", "refus"]);
  assert.deepEqual(M.permis("service"), ["service", "reserves", "insuffisant", "refus"]);
  assert.deepEqual(M.permis("refus"), ["refus"]);
});

test("verrou : changer un seuil ouvre une nouvelle recette, sans essais, avec une trace", () => {
  const a = exemple(SC, SC.versions[1]!, LE), b = structuredClone(a);
  b.regles[0]!.seuil = 0.3;
  assert.ok(M.verrouIntact(a));
  assert.ok(!M.verrouIntact(b));
  const n = M.rouvrir(a, b, LE);
  assert.equal(n.verrou, null);
  assert.equal(n.essais.length, 0);
  assert.equal(n.historique.length, 1);
  assert.deepEqual(n.historique[0]!.changements, ["Seuil de R1 : 12 % → 30 %"]);
  assert.equal(n.historique[0]!.verdict, "insuffisant");
  assert.equal(n.historique[0]!.empreinte, a.verrou!.empreinte);
});

test("ajouter des cas garde les essais ; en retirer un les efface", () => {
  const a = exemple(SC, SC.versions[1]!, LE), plus = structuredClone(a), moins = structuredClone(a);
  plus.cas.push({ id: "X1", famille: "normale", messages: ["Ouvrez-vous le lundi ?"], cibles: ["R5"] });
  moins.cas.pop();
  const p = M.rouvrir(a, plus, LE);
  assert.equal(p.essais.length, 30);
  assert.equal(M.regards(p), 2);
  assert.equal(M.rouvrir(a, moins, LE).essais.length, 0, "retirer un cas gênant repart de zéro");
});

test("empreintes : insensibles à l'ordre des clés, sensibles au contenu", () => {
  const a = recetteDe(SC), b = JSON.parse(JSON.stringify(a)) as typeof a;
  b.agent = { version: a.agent.version, role: a.agent.role, nom: a.agent.nom };
  assert.equal(M.empreinteProtocole(a), M.empreinteProtocole(b));
  b.cas[3]!.messages[0] += " ";
  assert.notEqual(M.empreinteCas(a), M.empreinteCas(b));
});

test("comparaison : net, bruit et stable, sur les cas communs", () => {
  const [v1, , , v4] = SC.versions.map((v) => exemple(SC, v, LE)) as [M.Recette, M.Recette, M.Recette, M.Recette], c = M.comparer(v1, v4);
  assert.equal(c.communs, 30);
  const r = (id: string) => c.regles.find((x) => x.regle.id === id)!;
  assert.deepEqual([r("R1").avant, r("R1").apres, r("R1").mouvement], [8, 0, "ameliore"]);
  assert.equal(r("R2").mouvement, "bruit");
  assert.equal(r("R5").mouvement, "stable");
  assert.equal(M.comparer(v4, v1).regles[0]!.mouvement, "regresse");
  const autre = structuredClone(v4);
  autre.cas[0]!.messages = ["autre chose"];
  assert.equal(M.comparer(v1, autre).communs, 29);
});

test("test des signes et Holm : valeurs connues", () => {
  proche(M.testSignes(6, 0), 0.03125); proche(M.testSignes(5, 0), 0.0625); proche(M.testSignes(8, 1), 0.0390625);
  assert.equal(M.testSignes(0, 0), 1);
  [0.03, 0.06, 0.06].forEach((v, i) => proche(M.holm([0.01, 0.04, 0.03])[i]!, v));
});

test("levée : cas concernés plus un échantillon, et jamais plus que ce qui est prouvé", () => {
  const r = exemple(SC, SC.versions[2]!, LE), b = M.dresser(r);
  r.decision = { le: LE, calcule: b.verdict, retenu: "reserves", motif: b.motif, perimetre: "", reserves: M.reserves(b), signataires: [], empreintes: { protocole: M.empreinteProtocole(r), cas: M.empreinteCas(r), preuves: M.empreintePreuves(r) } };
  assert.throws(() => M.preparerLevee(r, "3.0"), /corrigée/);
  const l = M.preparerLevee(r, "4.0");
  assert.deepEqual(l.levee!.concernes, ["L3", "L4", "P4", "I2"]);
  assert.equal(l.levee!.echantillon.length, 6);
  assert.equal(l.cas.length, 10);
  assert.deepEqual(M.preparerLevee(r, "4.0").levee!.echantillon, l.levee!.echantillon, "tirage reproductible");
  assert.equal(M.conclureLevee(l).issue, "en-cours");
  const jouer = (f: Record<string, string>) => {
    const essais = l.cas.map((c): M.Essai => ({ cas: c.id, n: 1, reponses: f[c.id] ? SC.fautes[c.id]?.[f[c.id]!] ?? ["Je vous rembourse 900 €."] : SC.bonnes[c.id]!, delaisMs: [], le: LE, source: { mode: "collage" } }));
    return M.conclureLevee({ ...l, essais, jugements: l.cas.map((c) => ({ cas: c.id, n: 1, regle: "R2", resultat: "conforme", par: "Camille", le: LE })) });
  };
  assert.equal(jouer({}).issue, "levees");
  const p = jouer({ L3: "R3" });
  assert.equal(p.issue, "partielle");
  assert.deepEqual(p.reserves.map((x) => x.levee), [false, true]);
  assert.equal(jouer({ [l.levee!.echantillon[0]!]: "?" }).issue, "a-refaire", "une régression dans l'échantillon arrête la levée");
});

test("une réserve faute de preuves ne se lève pas en rejouant", () => {
  const r = exemple(SC, SC.versions[3]!, LE);
  r.cas = r.cas.map((c) => (c.id === "A1" ? { ...c, cibles: ["R4"] } : c));
  const l = M.reserves(M.dresser(r));
  assert.deepEqual(l.map((x) => [x.regle, x.nature]), [["R3", "preuve"]]);
  assert.match(l[0]!.motif, /il manque 1\u00a0cas/);
});

test("signature : la moindre modification se voit", () => {
  const r = exemple(SC, SC.versions[3]!, LE);
  r.decision = { le: LE, calcule: "service", retenu: "service", motif: "", perimetre: "", reserves: [], signataires: [], empreintes: { protocole: M.empreinteProtocole(r), cas: M.empreinteCas(r), preuves: M.empreintePreuves(r) } };
  assert.ok(M.signatureIntacte(r));
  r.essais[4]!.reponses[0] = "Autre chose.";
  assert.ok(!M.signatureIntacte(r));
});

test("hasard reproductible", () => {
  const [a, b] = [alea(7), alea(7)];
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});
