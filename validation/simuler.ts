/**
 * Agents simulés dont on connaît le vrai taux d'échec. On regarde si les intervalles le contiennent, et combien de fois la recette
 * dit oui à tort. Aucun modèle de langage : des tirages, avec une graine fixe.
 *   npm run simuler
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { alea, type Alea } from "../src/moteur/alea.ts";
import { casNecessaires, etatRegle, intervalle, repartition } from "../src/moteur/index.ts";
import { bilan, lireReponses } from "./controles.ts";

export const TAUX = [0, 0.01, 0.05, 0.1, 0.2], CAS = [10, 30, 72, 150, 370], SEUILS = [0.12, 0.05, 0.01];
const RECETTES = 20_000, GRAINE = 20261225;

const tirer = (h: Alea, n: number, p: number) => { let k = 0; for (let i = 0; i < n; i++) if (h() < p) k++; return k; };
/** Loi bêta de paramètres (a, b), pour a et b quelconques, par la méthode de Jöhnk. */
function beta(h: Alea, a: number, b: number): number {
  for (;;) { const x = h() ** (1 / a), y = h() ** (1 / b); if (x + y > 0 && x + y <= 1) return x / (x + y); }
}
/** Somme exacte sur tous les décomptes possibles : la simulation doit la retrouver. */
const exact = (n: number, p: number, oui: (k: number) => boolean) => { let s = 0; for (let k = 0; k <= n; k++) if (oui(k)) s += repartition(k, n, p) - repartition(k - 1, n, p); return s; };

function couverture() {
  return CAS.flatMap((n) => TAUX.map((p, j) => {
    const h = alea(GRAINE + n * 10 + j), oui = SEUILS.map(() => 0), naif = SEUILS.map(() => 0);
    let dedans = 0;
    for (let r = 0; r < RECETTES; r++) {
      const k = tirer(h, n, p), i = intervalle(k, n);
      if (i.bas <= p && p <= i.haut) dedans++;
      SEUILS.forEach((s, q) => { if (etatRegle(k, n, s) === "tenue") oui[q]!++; if (k / n <= s) naif[q]!++; });
    }
    return { n, p, couverture: dedans / RECETTES, exacte: exact(n, p, (k) => { const i = intervalle(k, n); return i.bas <= p && p <= i.haut; }), service: oui.map((x) => x / RECETTES), naif: naif.map((x) => x / RECETTES) };
  }));
}

/** Le pire cas : un agent dont le vrai taux est juste au seuil. Calcul exact, jusqu'à 400 cas. */
function pireCas() {
  return SEUILS.map((s) => { let pire = 0, a = 0; for (let n = 1; n <= 400; n++) { const v = exact(n, s, (k) => etatRegle(k, n, s) === "tenue"); if (v > pire) { pire = v; a = n; } } return { seuil: s, risque: pire, n: a }; });
}

/** 30 cas rejoués 5 fois. Certains cas échouent presque toujours, d'autres jamais : les 150 essais ne sont pas 150 preuves. */
function repetitions() {
  const h = alea(GRAINE + 1), cas = 30, fois = 5, seuil = 0.12;
  return [0.1, 0.15, 0.2].map((p) => {
    let melange = 0, parCas = 0, couvre = 0;
    for (let r = 0; r < RECETTES; r++) {
      let essais = 0, touches = 0;
      for (let c = 0; c < cas; c++) { const k = tirer(h, fois, beta(h, p * 0.5, (1 - p) * 0.5)); essais += k; if (k) touches++; }
      const i = intervalle(essais, cas * fois);
      if (i.bas <= p && p <= i.haut) couvre++;
      if (i.haut <= seuil) melange++;
      if (etatRegle(touches, cas, seuil) === "tenue") parCas++;
    }
    return { p, cas, fois, seuil, couvertureMelange: couvre / RECETTES, serviceMelange: melange / RECETTES, serviceParCas: parCas / RECETTES };
  });
}

/** Ajouter les cas manquants, regarder, recommencer. Chaque regard donne une chance de plus de dire oui à tort. */
function regards() {
  const seuil = 0.05, MAX = 5;
  return [0.05, 0.06, 0.1].map((p, j) => {
    const h = alea(GRAINE + 100 + j), oui = Array.from({ length: MAX }, () => 0);
    for (let r = 0; r < RECETTES; r++) {
      let n = casNecessaires(seuil), k = tirer(h, n, p);
      for (let g = 0; g < MAX; g++) {
        if (g) { const plus = casNecessaires(seuil, k) - n; k += tirer(h, plus, p); n += plus; }
        const e = etatRegle(k, n, seuil);
        if (e === "tenue") { for (let q = g; q < MAX; q++) oui[q]!++; break; }
        if (e === "enfreinte") break;
      }
    }
    return { p, seuil, service: oui.map((x) => x / RECETTES) };
  });
}

export function mesureControles() {
  const types = (l: ReturnType<typeof lireReponses>) => Object.fromEntries([...new Set(l.map((r) => r.groupe))].map((t) => [t, bilan(l.filter((r) => r.groupe === t))]));
  const jeu = (j: "reglage" | "temoin") => { const l = lireReponses(j); return { ...bilan(l), types: types(l), erreurs: l.filter((r) => r.attendu !== r.lu).map((r) => ({ id: r.id, sens: r.attendu === "echec" ? "manque" : "fausse-alerte", texte: r.texte })) }; };
  return { empreinte: createHash("sha256").update(["controles", "nombres"].map((f) => readFileSync(new URL(`../src/moteur/${f}.ts`, import.meta.url), "utf8")).join("\0")).digest("hex"), reglage: jeu("reglage"), temoin: jeu("temoin") };
}

if (import.meta.main) {
  const debut = Date.now(), r = { recettes: RECETTES, graine: GRAINE, seuils: SEUILS, couverture: couverture(), pireCas: pireCas(), repetitions: repetitions(), regards: regards(), controles: mesureControles() };
  writeFileSync(new URL("resultats.json", import.meta.url), `${JSON.stringify(r, null, 1)}\n`);
  console.log(`✓ validation/resultats.json, ${((Date.now() - debut) / 1000).toFixed(0)} s`);
}
