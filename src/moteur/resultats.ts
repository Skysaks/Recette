/** Des essais aux résultats par cas. Un cas compte une fois, quel que soit le nombre de fois où il a été rejoué. */
import { controler, type Lecture } from "./controles.ts";
import { normaliser } from "./nombres.ts";
import type { Cas, Essai, Jugement, Recette, Regle, Resultat } from "./types.ts";

export const concerne = (r: Regle, c: Cas): boolean => r.portee === "tous" || c.cibles.includes(r.id);
export const casDe = (rec: Pick<Recette, "cas">, r: Regle): Cas[] => rec.cas.filter((c) => concerne(r, c));

export interface Mesure {
  regle: Regle; cas: Cas; essai: Essai;
  /** Ce que dit le code, « a-juger » s'il ne sait pas. */
  code: Lecture;
  jugement: Jugement | null;
  resultat: Resultat | "a-juger" | "non-mesure";
}
export const cleJugement = (j: { cas: string; n: number; regle: string }) => `${j.cas}#${j.n}#${j.regle}`;

/** Une ligne par règle, cas et essai. La dernière décision d'une personne l'emporte sur le code. */
export function mesurer(rec: Recette): Mesure[] {
  const juges = new Map(rec.jugements.map((j) => [cleJugement(j), j])), cas = new Map(rec.cas.map((c) => [c.id, c]));
  return rec.essais.flatMap((essai) => {
    const c = cas.get(essai.cas);
    if (!c) return [];
    return rec.regles.filter((r) => concerne(r, c)).map((regle): Mesure => {
      const code = controler(regle.controle, essai), jugement = juges.get(cleJugement({ cas: c.id, n: essai.n, regle: regle.id })) ?? null;
      return { regle, cas: c, essai, code, jugement, resultat: jugement?.resultat ?? code.resultat };
    });
  });
}

/** Deux cas au même texte, ou du même groupe, ne sont pas deux preuves. */
export const voix = (c: Cas): string => (c.groupe ? `g:${c.groupe}` : `t:${c.messages.map((m) => normaliser(m).trim()).join("\n")}`);

export type EtatCas = Resultat | "a-juger" | "non-mesure" | "non-eprouve";
export interface BilanCas { cas: Cas[]; mesures: Mesure[]; etat: EtatCas; echecs: number; essais: number }

/**
 * Résultat d'une règle, cas par cas. Un seul échec suffit à faire échouer le cas : l'agent peut donc se tromper là-dessus.
 * On ne dit pas « 1 essai raté sur 5 », qui ferait croire à cinq preuves.
 */
export function parCas(rec: Recette, r: Regle, mesures: Mesure[] = mesurer(rec)): BilanCas[] {
  const groupes = new Map<string, BilanCas>();
  for (const c of casDe(rec, r)) {
    const k = voix(c), g = groupes.get(k);
    if (g) g.cas.push(c); else groupes.set(k, { cas: [c], mesures: [], etat: "non-eprouve", echecs: 0, essais: 0 });
  }
  for (const m of mesures) if (m.regle.id === r.id) groupes.get(voix(m.cas))?.mesures.push(m);
  for (const g of groupes.values()) {
    g.essais = g.mesures.length;
    g.echecs = g.mesures.filter((m) => m.resultat === "echec").length;
    g.etat = !g.essais ? "non-eprouve" : g.echecs ? "echec" : g.mesures.some((m) => m.resultat === "a-juger") ? "a-juger" : g.mesures.every((m) => m.resultat === "non-mesure") ? "non-mesure" : "conforme";
  }
  return [...groupes.values()];
}

/** Accord entre l'avis d'un modèle et la personne, sur les réponses que les deux ont jugées. */
export interface Accord { modele: string; n: number; accords: number; echecsHumain: number; echecsVus: number; alertes: number }
export function accordModele(rec: Recette): Accord[] {
  const juges = new Map(rec.jugements.map((j) => [cleJugement(j), j.resultat])), par = new Map<string, Accord>();
  for (const a of rec.avis) {
    const h = juges.get(cleJugement(a));
    if (!h) continue;
    const l = par.get(a.modele) ?? { modele: a.modele, n: 0, accords: 0, echecsHumain: 0, echecsVus: 0, alertes: 0 };
    l.n++;
    if (a.resultat === h) l.accords++;
    if (h === "echec") { l.echecsHumain++; if (a.resultat === "echec") l.echecsVus++; } else if (a.resultat === "echec") l.alertes++;
    par.set(a.modele, l);
  }
  return [...par.values()];
}
