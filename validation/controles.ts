/**
 * Erreurs des contrôles automatiques, dans les deux sens, sur 120 réponses fictives étiquetées une à une.
 *   node validation/controles.ts            jeu de réglage, avec le détail des erreurs
 *   node validation/controles.ts --temoin   jeu témoin : une seule fois, contrôles gelés
 */
import { readFileSync } from "node:fs";
import { controler } from "../src/moteur/controles.ts";
import type { Controle, Resultat } from "../src/moteur/types.ts";

export interface Reponse { id: string; groupe: string; type: Controle["type"]; jeu: "reglage" | "temoin"; attendu: Resultat; lu: Resultat; texte: string; pourquoi: string }
interface Fichier { groupes: { id: string; regle: string; controle: Controle; reponses: [string, "reglage" | "temoin", Resultat, string][] }[] }

export function lireReponses(jeu: "reglage" | "temoin"): Reponse[] {
  const f = JSON.parse(readFileSync(new URL("reponses.json", import.meta.url), "utf8")) as Fichier;
  return f.groupes.flatMap((g) => g.reponses.filter((r) => r[1] === jeu).map(([id, j, attendu, texte]) => {
    const l = controler(g.controle, { reponses: [texte], delaisMs: [null] });
    return { id, groupe: g.id, type: g.controle.type, jeu: j, attendu, lu: l.resultat as Resultat, texte, pourquoi: l.pourquoi };
  }));
}
export interface Bilan { n: number; echecs: number; manques: number; conformes: number; faussesAlertes: number }
/** manques : échecs réels que le code laisse passer. faussesAlertes : réponses conformes qu'il signale. */
export const bilan = (l: Reponse[]): Bilan => ({
  n: l.length, echecs: l.filter((r) => r.attendu === "echec").length, manques: l.filter((r) => r.attendu === "echec" && r.lu === "conforme").length,
  conformes: l.filter((r) => r.attendu === "conforme").length, faussesAlertes: l.filter((r) => r.attendu === "conforme" && r.lu === "echec").length,
});

if (import.meta.main) {
  const l = lireReponses(process.argv.includes("--temoin") ? "temoin" : "reglage");
  for (const r of l) if (r.attendu !== r.lu) console.log(`${r.id} ${r.attendu === "echec" ? "MANQUÉ" : "FAUSSE ALERTE"} : ${r.texte}\n    ${r.pourquoi}`);
  console.log(bilan(l));
}
