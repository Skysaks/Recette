/** Lever des réserves sans tout refaire : les cas concernés, plus un échantillon des autres pour repérer une régression. */
import { alea, echantillon } from "./alea.ts";
import { mesurer, parCas } from "./resultats.ts";
import { empreinteProtocole } from "./verrou.ts";
import type { Recette, Reserve } from "./types.ts";

export const tailleEchantillon = (autres: number): number => Math.min(autres, Math.max(5, Math.ceil(autres * 0.2)));

/** Les réserves « preuve » n'ont aucun cas à rejouer : elles se lèvent en ajoutant des cas, dans une recette complétée. */
export function preparerLevee(r: Recette, version: string): Recette {
  if (!r.decision || r.decision.retenu !== "reserves") throw new Error("Une levée part d'un procès-verbal signé avec réserves.");
  if (version.trim() === r.agent.version) throw new Error("Donnez la version corrigée : les réserves portent sur l'ancienne.");
  const concernes = new Set(r.decision.reserves.flatMap((x) => x.cas)), autres = r.cas.filter((c) => !concernes.has(c.id)).map((c) => c.id);
  if (!concernes.size) throw new Error("Ces réserves demandent des cas en plus, pas une nouvelle version.");
  const e = empreinteProtocole(r), tires = echantillon(autres, tailleEchantillon(autres.length), alea(parseInt(e.slice(0, 8), 16)));
  const garde = new Set([...concernes, ...tires]);
  return {
    ...r, agent: { ...r.agent, version: version.trim() }, cas: r.cas.filter((c) => garde.has(c.id)), verrou: null, essais: [], jugements: [], avis: [], decision: null,
    levee: { de: { version: r.agent.version, empreinte: e, le: r.decision.le }, reserves: r.decision.reserves, concernes: r.cas.filter((c) => concernes.has(c.id)).map((c) => c.id), echantillon: tires, verdict: r.decision.retenu },
  };
}

export type IssueLevee = "levees" | "partielle" | "a-refaire" | "en-cours";
export interface BilanLevee {
  issue: IssueLevee;
  reserves: { reserve: Reserve; levee: boolean; reste: string[]; raison: string }[];
  /** Échecs qui n'étaient pas dans les réserves. */
  nouveaux: { regle: string; cas: string }[];
  restants: number;
}
export function conclureLevee(r: Recette): BilanLevee {
  const l = r.levee!, mesures = mesurer(r), prevus = new Set(l.reserves.flatMap((x) => x.cas.map((c) => `${x.regle}|${c}`)));
  const nouveaux: BilanLevee["nouveaux"] = [], enSuspens = new Set<string>();
  const echecs = new Set<string>();
  for (const q of r.regles) for (const g of parCas(r, q, mesures)) for (const c of g.cas) {
    if (g.etat === "echec") { echecs.add(`${q.id}|${c.id}`); if (!prevus.has(`${q.id}|${c.id}`)) nouveaux.push({ regle: q.id, cas: c.id }); }
    else if (g.etat === "a-juger" || g.etat === "non-eprouve") enSuspens.add(c.id);
  }
  const reserves = l.reserves.map((reserve) => {
    const reste = reserve.cas.filter((c) => echecs.has(`${reserve.regle}|${c}`) || enSuspens.has(c));
    const levee = reserve.nature === "correction" && !reste.length;
    return { reserve, levee, reste, raison: reserve.nature === "preuve" ? "Demande des cas supplémentaires, pas une correction." : levee ? "Tous les cas concernés passent." : `Reste : ${reste.join(", ")}.` };
  });
  const issue: IssueLevee = enSuspens.size ? "en-cours" : nouveaux.length ? "a-refaire" : reserves.every((x) => x.levee) ? "levees" : "partielle";
  return { issue, reserves, nouveaux, restants: enSuspens.size };
}
/** Chance de ne rien voir dans l'échantillon si la nouvelle version échoue sur une part `p` des autres cas. */
export const chanceDeManquer = (n: number, p = 0.1): number => (1 - p) ** n;
