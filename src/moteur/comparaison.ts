/** Deux versions, les mêmes cas. Seuls comptent les cas qui changent de résultat ; le reste ne dit rien de l'écart. */
import { canonique } from "./empreinte.ts";
import { holm, testSignes } from "./proportions.ts";
import { mesurer, parCas } from "./resultats.ts";
import type { Cas, Recette, Regle } from "./types.ts";

export type Mouvement = "ameliore" | "regresse" | "bruit" | "stable";
export interface EcartRegle {
  regle: Regle; n: number; avant: number; apres: number;
  gagnes: string[]; perdus: string[];
  /** Probabilité, corrigée du nombre de règles, d'un partage aussi net par hasard. */
  p: number; mouvement: Mouvement;
}
export interface Comparaison { communs: number; ecartes: number; regles: EcartRegle[]; reglesDifferentes: string[] }

const memeCas = (a: Cas, b: Cas) => canonique([a.messages, [...a.cibles].sort()]) === canonique([b.messages, [...b.cibles].sort()]);
/** Avec n cas qui changent, tous dans le même sens, l'écart est net à partir de n = 6. */
export const RISQUE = 0.05;

export function comparer(a: Recette, b: Recette): Comparaison {
  const autres = new Map(b.cas.map((c) => [c.id, c])), communs = a.cas.filter((c) => { const x = autres.get(c.id); return x !== undefined && memeCas(c, x); });
  const ids = new Set(communs.map((c) => c.id)), ma = mesurer(a), mb = mesurer(b);
  const regles = a.regles.filter((r) => { const q = b.regles.find((x) => x.id === r.id); return q && canonique([q.controle, q.portee]) === canonique([r.controle, r.portee]); });
  const l = regles.map((regle) => {
    const etats = (rec: Recette, m: typeof ma) => new Map(parCas({ ...rec, cas: rec.cas.filter((c) => ids.has(c.id)) }, regle, m.filter((x) => ids.has(x.cas.id))).map((g) => [g.cas[0]!.id, g.etat]));
    const ea = etats(a, ma), eb = etats(b, mb), paires = [...ea].flatMap(([id, x]) => { const y = eb.get(id); return (x === "echec" || x === "conforme") && (y === "echec" || y === "conforme") ? [{ id, x, y }] : []; });
    const gagnes = paires.filter((p) => p.x === "echec" && p.y === "conforme").map((p) => p.id), perdus = paires.filter((p) => p.x === "conforme" && p.y === "echec").map((p) => p.id);
    return { regle, n: paires.length, avant: paires.filter((p) => p.x === "echec").length, apres: paires.filter((p) => p.y === "echec").length, gagnes, perdus };
  });
  const p = holm(l.map((e) => testSignes(e.gagnes.length, e.perdus.length)));
  return {
    communs: communs.length, ecartes: a.cas.length + b.cas.length - 2 * communs.length,
    reglesDifferentes: [...new Set([...a.regles, ...b.regles].map((r) => r.id))].filter((id) => !regles.some((r) => r.id === id)),
    regles: l.map((e, i) => ({ ...e, p: p[i]!, mouvement: !e.gagnes.length && !e.perdus.length ? "stable" : p[i]! > RISQUE ? "bruit" : e.gagnes.length > e.perdus.length ? "ameliore" : "regresse" })),
  };
}
