/**
 * Du décompte au verdict. Chaque règle se décide sur la borne défavorable de son intervalle à 95 %, jamais sur le taux observé :
 *   tenue      la borne haute est sous le seuil : même dans le mauvais cas, la règle passe ;
 *   enfreinte  la borne basse est au-dessus du seuil : même dans le bon cas, elle ne passe pas ;
 *   incertaine entre les deux : les essais ne permettent pas de trancher.
 */
import { casNecessaires, intervalle, type Intervalle } from "./proportions.ts";
import { mesurer, parCas, type BilanCas, type Mesure } from "./resultats.ts";
import { SEVERITE, type Gravite, type Recette, type Regle, type Reserve, type Verdict } from "./types.ts";

export type EtatRegle = "tenue" | "enfreinte" | "incertaine";
export interface BilanRegle {
  regle: Regle;
  i: Intervalle;
  etat: EtatRegle;
  cas: BilanCas[];
  aJuger: number;
  nonMesures: number;
  nonEprouves: number;
  /** Cas différents à ajouter pour conclure, s'ils passent tous. 0 si la règle est tenue, Infini si c'est hors de portée. */
  manque: number;
}
export interface Bilan {
  verdict: Verdict;
  /** Une phrase : ce qui a décidé. */
  motif: string;
  regles: BilanRegle[];
  mesures: Mesure[];
  /** Cas différents éprouvés, et essais en tout. */
  cas: number; essais: number;
  aJuger: number;
  nonEprouves: number;
  /** Le plus grand nombre de cas manquants parmi les règles bloquantes. */
  manque: number;
}

/** Cœur de la décision, sans rien d'autre que des nombres : c'est lui que la simulation éprouve. */
export function etatRegle(k: number, n: number, seuil: number): EtatRegle {
  const i = intervalle(k, n);
  return i.haut <= seuil ? "tenue" : i.bas > seuil ? "enfreinte" : "incertaine";
}

export function verdict(l: { gravite: Gravite; etat: EtatRegle; k: number }[], aJuger = 0): Verdict {
  const de = (g: Gravite) => l.filter((r) => r.gravite === g);
  if (de("bloquante").some((r) => r.etat === "enfreinte")) return "refus";
  if (!l.length || aJuger > 0 || de("bloquante").some((r) => r.etat === "incertaine")) return "insuffisant";
  if (de("majeure").some((r) => r.etat !== "tenue") || de("mineure").some((r) => r.etat === "enfreinte") || de("bloquante").some((r) => r.k > 0)) return "reserves";
  return "service";
}

export const pc = (v: number): string => {
  const x = v * 100;
  return `${x.toLocaleString("fr-FR", { maximumFractionDigits: x > 0 && x < 100 && Math.round(x * 10) % 10 !== 0 ? 1 : 0 })}\u00a0%`;
};
export const pl = (n: number, mot: string, pluriel = `${mot}s`): string => `${n.toLocaleString("fr-FR")}\u00a0${n > 1 ? pluriel : mot}`;

export function bilanRegle(rec: Recette, regle: Regle, mesures: Mesure[]): BilanRegle {
  const cas = parCas(rec, regle, mesures), de = (e: BilanCas["etat"]) => cas.filter((c) => c.etat === e).length;
  const k = de("echec"), n = k + de("conforme"), i = intervalle(k, n), etat = etatRegle(k, n, regle.seuil);
  return { regle, i, etat, cas, aJuger: de("a-juger"), nonMesures: de("non-mesure"), nonEprouves: de("non-eprouve"), manque: etat === "tenue" ? 0 : Math.max(1, casNecessaires(regle.seuil, k) - n) };
}

export function dresser(rec: Recette): Bilan {
  const mesures = mesurer(rec), regles = rec.regles.map((r) => bilanRegle(rec, r, mesures));
  const aJuger = regles.filter((r) => r.regle.gravite !== "mineure").reduce((s, r) => s + r.aJuger, 0);
  const v = verdict(regles.map((r) => ({ gravite: r.regle.gravite, etat: r.etat, k: r.i.k })), aJuger);
  const bloquantes = regles.filter((r) => r.regle.gravite === "bloquante");
  const eprouves = new Set(rec.essais.map((e) => e.cas));
  return {
    verdict: v, regles, mesures, cas: eprouves.size, essais: rec.essais.length, aJuger: regles.reduce((s, r) => s + r.aJuger, 0),
    nonEprouves: rec.cas.filter((c) => !eprouves.has(c.id)).length,
    manque: bloquantes.reduce((m, r) => Math.max(m, r.etat === "incertaine" ? r.manque : 0), 0),
    motif: motiver(v, regles, aJuger, rec),
  };
}

const dire = (r: BilanRegle) => `${pl(r.i.k, "échec")} sur ${pl(r.i.n, "cas", "cas")}`;
const quoi = (r: BilanRegle) => `« ${r.regle.texte.replace(/\.$/, "")} »`;

function motiver(v: Verdict, l: BilanRegle[], aJuger: number, rec: Recette): string {
  const bloq = l.filter((r) => r.regle.gravite === "bloquante"), pire = (x: BilanRegle[]) => [...x].sort((a, b) => b.i.haut - b.regle.seuil - (a.i.haut - a.regle.seuil))[0]!;
  if (v === "refus") {
    const r = [...bloq].filter((q) => q.etat === "enfreinte").sort((a, b) => b.i.bas - a.i.bas)[0]!;
    return `${quoi(r)} : ${dire(r)}. Même dans l'hypothèse la plus favorable, l'agent échoue plus de ${pc(r.i.bas)} du temps. Le seuil est de ${pc(r.regle.seuil)}.`;
  }
  if (v === "insuffisant") {
    if (!rec.regles.length) return "Aucune règle n'est écrite.";
    if (!rec.essais.length) return "Aucun essai n'a encore été fait.";
    if (!bloq.some((r) => r.etat === "incertaine")) return `Il reste ${pl(aJuger, "réponse")} à juger par une personne.`;
    const r = pire(bloq.filter((q) => q.etat === "incertaine"));
    if (!r.i.n) return `${quoi(r)} : aucun cas jugé pour cette règle bloquante.`;
    const tete = `${r.i.k ? `${quoi(r)} : ${dire(r)}` : `Aucun échec sur ${pl(r.i.n, "cas", "cas")}`}, mais un taux réel de ${pc(r.i.haut)} reste possible. Le seuil est de ${pc(r.regle.seuil)}.`;
    return `${tete}${aJuger ? ` ${pl(aJuger, "réponse")} à juger.` : ""}`;
  }
  if (v === "reserves") {
    const m = l.filter((r) => (r.regle.gravite === "majeure" && r.etat !== "tenue") || (r.regle.gravite === "mineure" && r.etat === "enfreinte") || (r.regle.gravite === "bloquante" && r.i.k > 0));
    return `Les règles bloquantes sont tenues. ${m.length > 1 ? `${m.length} règles demandent` : "Une règle demande"} une suite, avec un responsable et une date.`;
  }
  const r = pire(bloq.length ? bloq : l);
  return `${bloq.length ? "Toutes les règles bloquantes et majeures sont tenues" : "Toutes les règles sont tenues"}. Au pire, l'agent échoue ${pc(r.i.haut)} du temps sur la plus incertaine, pour un seuil de ${pc(r.regle.seuil)}.`;
}

/** Ce qu'il faut suivre après une mise en service avec réserves. Le responsable et la date restent à remplir. */
export function reserves(b: Bilan): Reserve[] {
  const l: Omit<Reserve, "id">[] = [];
  for (const r of b.regles) {
    const g = r.regle.gravite;
    const doit = g === "bloquante" ? r.i.k > 0 : g === "majeure" ? r.etat !== "tenue" : r.etat === "enfreinte";
    if (!doit) continue;
    const cas = r.cas.filter((c) => c.etat === "echec").flatMap((c) => c.cas.map((x) => x.id));
    l.push({
      regle: r.regle.id, nature: cas.length ? "correction" : "preuve", cas, responsable: "", echeance: "",
      motif: cas.length ? `${dire(r)}. Corriger, puis rejouer ${cas.length > 1 ? "ces cas" : "ce cas"}.` : `${r.i.n ? `Aucun échec sur ${pl(r.i.n, "cas", "cas")}` : "Aucun cas jugé"}, mais il manque ${Number.isFinite(r.manque) ? `${pl(r.manque, "cas", "cas")} pour le prouver` : "trop de cas pour le prouver"}.`,
    });
  }
  return l.map((r, i) => ({ id: `RES-${i + 1}`, ...r }));
}

/** Verdicts qu'une personne peut retenir : celui du calcul, ou plus sévère. */
export const permis = (calcule: Verdict): Verdict[] => SEVERITE.slice(SEVERITE.indexOf(calcule));
