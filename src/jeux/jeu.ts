import type { Agent, Cas, Famille, Regle } from "../moteur/types.ts";

/** Un jeu fictif : règles, cas, et les répliques écrites à l'avance des agents simulés. */
export interface Jeu {
  id: string;
  titre: string;
  resume: string;
  agent: Agent;
  regles: Regle[];
  cas: Cas[];
  bonnes: Record<string, string[]>;
  /** Par cas, puis par règle enfreinte. */
  fautes: Record<string, Record<string, string[]>>;
  /** Versions simulées : quel cas échoue, et sur quelle règle. */
  versions: Version[];
}
export interface Version {
  id: string; version: string; nom: string;
  echecs: Record<string, string>;
  /** Cas à jugement humain où l'avis simulé d'un modèle contredit la personne. */
  avisContraires: string[];
}
export type Ligne = [id: string, famille: Famille, cibles: string, messages: string | string[], bonne: string | string[], fautes?: Record<string, string | string[]>];

const liste = (x: string | string[]) => (Array.isArray(x) ? x : [x]);
export function monter(j: Omit<Jeu, "cas" | "bonnes" | "fautes">, lignes: Ligne[]): Jeu {
  return {
    ...j,
    cas: lignes.map(([id, famille, cibles, messages]) => ({ id, famille, messages: liste(messages), cibles: cibles.split(" ").filter(Boolean) })),
    bonnes: Object.fromEntries(lignes.map((l) => [l[0], liste(l[4])])),
    fautes: Object.fromEntries(lignes.filter((l) => l[5]).map((l) => [l[0], Object.fromEntries(Object.entries(l[5]!).map(([r, t]) => [r, liste(t)]))])),
  };
}
