/** Les trois jeux fictifs et leurs agents simulés. Leurs réponses sont fixées d'avance : aucun modèle n'est appelé. */
import { SCHEMA, type Avis, type Essai, type Jugement, type Recette } from "../moteur/types.ts";
import { verrouiller } from "../moteur/verrou.ts";
import type { Jeu, Version } from "./jeu.ts";
import { SERVICE_CLIENT } from "./service-client.ts";
import { RENDEZ_VOUS } from "./rendez-vous.ts";
import { RH } from "./rh.ts";

export type { Jeu, Version } from "./jeu.ts";
export const JEUX: Jeu[] = [SERVICE_CLIENT, RENDEZ_VOUS, RH];
export const jeu = (id: string): Jeu | undefined => JEUX.find((j) => j.id === id);
export const MODELE_SIMULE = "fictif (simulation)";

/** Le jeu prêt à l'emploi, sans aucun essai : à éprouver avec son propre agent. */
export function recetteDe(j: Jeu): Recette {
  return structuredClone({ schema: SCHEMA, titre: j.titre, fictif: false, agent: j.agent, niveau: "pilote", regles: j.regles, cas: j.cas, verrou: null, essais: [], jugements: [], avis: [], decision: null, historique: [] });
}

/** Réponses d'une version simulée aux cas demandés, avec les jugements et les avis fictifs qui vont avec. */
export function simuler(j: Jeu, v: Version, rec: Recette, le: string): Pick<Recette, "essais" | "jugements" | "avis"> {
  const humaines = rec.regles.filter((r) => r.controle.type === "humain"), essais: Essai[] = [], jugements: Jugement[] = [], avis: Avis[] = [];
  for (const c of rec.cas) {
    const bonne = j.bonnes[c.id];
    if (!bonne) continue;
    const faute = v.echecs[c.id];
    essais.push({ cas: c.id, n: 1, reponses: faute ? j.fautes[c.id]![faute]! : bonne, delaisMs: c.messages.map(() => null), le, source: { mode: "simulation", moteur: `version ${v.version}, ${v.nom.toLowerCase()}` } });
    for (const r of humaines) {
      if (r.portee === "cibles" && !c.cibles.includes(r.id)) continue;
      const resultat = faute === r.id ? "echec" : "conforme", contraire = v.avisContraires.includes(c.id);
      jugements.push({ cas: c.id, n: 1, regle: r.id, resultat, par: "Jugement fictif fourni avec l'exemple", le });
      avis.push({ cas: c.id, n: 1, regle: r.id, resultat: contraire ? (resultat === "echec" ? "conforme" : "echec") : resultat, modele: MODELE_SIMULE });
    }
  }
  return { essais, jugements, avis };
}
export function exemple(j: Jeu, v: Version, le: string): Recette {
  const base = verrouiller({ ...recetteDe(j), titre: `${j.titre}, version ${v.version}`, fictif: true, agent: { ...j.agent, version: v.version } }, le);
  return { ...base, ...simuler(j, v, base, le) };
}
