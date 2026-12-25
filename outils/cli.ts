// Éprouver un agent depuis l'ordinateur. Voir « npm run recette -- --aide ».
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { VERDICTS, accordModele, comparer, dresser, ecrireRecette, lireFichier, pc, pl, type Recette } from "../src/moteur/index.ts";
import { JEUX, recetteDe } from "../src/jeux/index.ts";
import { consignesDe, donnerAvis, eprouver } from "./eprouver.ts";
import { api, estLocal, http, ollama, type Fournisseur, type Options } from "./fournisseurs.ts";

const AIDE = `RECETTE en ligne de commande

  npm run recette -- jeux                                   écrit les trois jeux fictifs en fichiers à compléter
  npm run recette -- eprouver F.recette.json --modele M     pose les cas à un modèle local (Ollama)
  npm run recette -- avis F.recette.json --modele M         avis d'un modèle sur les règles laissées à une personne
  npm run recette -- verdict F.recette.json                 affiche le verdict ; code 0 oui, 1 refus, 2 preuves insuffisantes
  npm run recette -- comparer A.recette.json B.recette.json

Options
  --fournisseur ollama | api | http   défaut : ollama
  --modele NOM                        obligatoire avec ollama et api
  --url URL                           défaut : http://127.0.0.1:11434, ou RECETTE_API_URL
  --consignes FICHIER                 texte donné à l'agent avant chaque conversation ; défaut : son rôle et ses règles
  --sans-consignes                    n'envoie que les questions (défaut avec http : l'agent a déjà les siennes)
  --essais N                          essais par cas (défaut : 1) ; répéter n'ajoute pas de preuves
  --temperature T                     défaut : 0.7
  --par-minute N                      requêtes par minute, au plus (défaut : 20 en ligne, sans limite en local)
  --corps JSON                        http : {"message":"{{message}}","session":"{{session}}"}, ou {{historique}}
  --chemin a.b.0.c                    http : où lire la réponse
  --entete NOM=VARIABLE               http : en-tête dont la valeur est lue dans l'environnement
  --accord                            je suis propriétaire de cet agent, ou j'ai l'accord de son propriétaire
  --sortie FICHIER                    défaut : le fichier d'entrée, suivi de « -eprouvee »

La clé d'une API se lit dans RECETTE_API_KEY, jamais sur la ligne de commande. Elle n'est écrite dans aucun fichier.
Interrompre avec Ctrl+C ne perd rien : la même commande reprend où elle s'est arrêtée.`;

const { values: o, positionals: [commande, ...fichiers] } = parseArgs({
  allowPositionals: true,
  options: {
    aide: { type: "boolean", short: "h" }, fournisseur: { type: "string", default: "ollama" }, modele: { type: "string" }, url: { type: "string" }, consignes: { type: "string" }, "sans-consignes": { type: "boolean" },
    essais: { type: "string", default: "1" }, temperature: { type: "string", default: "0.7" }, "par-minute": { type: "string" }, corps: { type: "string" }, chemin: { type: "string" }, entete: { type: "string", multiple: true, default: [] }, accord: { type: "boolean" }, sortie: { type: "string" },
  },
});
const stop = (m: string): never => { console.error(`✗ ${m}`); process.exit(3); };
const lire = (f: string | undefined): Recette => { if (!f) return stop("Indiquez un fichier .recette.json."); try { return lireFichier(readFileSync(f, "utf8")); } catch (e) { return stop(`${f} : ${(e as Error).message}`); } };
/** Écriture en deux temps : une coupure ne laisse jamais un fichier à moitié écrit. */
const ecrire = (f: string, r: Recette) => { writeFileSync(`${f}.partiel`, ecrireRecette(r)); renameSync(`${f}.partiel`, f); };

function fournisseur(json = false): { f: Fournisseur; local: boolean; secrets: string[] } {
  const type = o.fournisseur, cle = process.env.RECETTE_API_KEY ?? "";
  const url = (o.url ?? (type === "ollama" ? "http://127.0.0.1:11434" : process.env.RECETTE_API_URL) ?? stop("--url ou RECETTE_API_URL est nécessaire.")).replace(/\/$/, "");
  let u: URL;
  try { u = new URL(url); } catch { return stop(`Adresse illisible : ${url}`); }
  if (u.username || u.password || /(?:key|token|cle|secret)=/i.test(u.search)) stop("Une clé ne se met pas dans l'adresse : utilisez RECETTE_API_KEY, ou --entete NOM=VARIABLE.");
  const local = estLocal(url), entetes: Record<string, string> = {}, secrets = [cle];
  if (!local && u.protocol !== "https:") stop("Un agent en ligne se joint en https.");
  for (const e of o.entete) {
    const [nom, variable] = e.split("="), v = process.env[variable ?? ""];
    if (!nom || !v) stop(`--entete ${nom}=VARIABLE : la variable ${variable || "?"} est absente de l'environnement.`);
    entetes[nom!] = v!; secrets.push(v!, v!.replace(/^Bearer /i, ""));
  }
  if (!local && !o.accord) stop(`${u.host} n'est pas sur cet ordinateur. Éprouver un agent en ligne demande l'accord de son propriétaire, un débit limité et des données fictives. Si c'est le cas, relancez avec --accord.`);
  const opt: Options = { url, modele: o.modele ?? "", temperature: json ? 0 : Number(o.temperature), delaiMs: 300_000, cle, entetes, json, ...(o.corps ? { corps: o.corps } : {}), ...(o.chemin ? { chemin: o.chemin } : {}) };
  if (type !== "http" && !o.modele) stop("--modele est nécessaire.");
  if (type !== "ollama" && type !== "api" && type !== "http") stop("--fournisseur : ollama | api | http");
  return { f: type === "ollama" ? ollama(opt) : type === "api" ? api(opt) : http(opt), local, secrets };
}
const debit = (local: boolean) => { const n = o["par-minute"] ? Number(o["par-minute"]) : local ? Infinity : 20; return n > 0 ? n : stop("--par-minute doit être positif."); };

function dire(r: Recette): number {
  const b = dresser(r);
  if (r.fictif) console.log("Exemple fictif.");
  console.log(`\n${VERDICTS[b.verdict].toUpperCase()}\n${b.motif}\n\n${r.agent.nom}, version ${r.agent.version} · ${pl(b.cas, "cas éprouvé", "cas éprouvés")} · ${pl(b.essais, "essai")}${b.aJuger ? ` · ${pl(b.aJuger, "réponse")} à juger dans la page` : ""}`);
  for (const q of b.regles) console.log(`  ${q.etat.padEnd(11)}${q.regle.gravite.padEnd(11)}${q.i.k}/${q.i.n} échecs, au pire ${pc(q.i.haut)} pour un seuil de ${pc(q.regle.seuil)}  ${q.regle.texte}`);
  for (const a of accordModele(r)) console.log(`  Avis du modèle ${a.modele} : d'accord avec la personne ${a.accords} fois sur ${a.n}, a vu ${a.echecsVus} de ses ${a.echecsHumain} échecs.`);
  return b.verdict === "refus" ? 1 : b.verdict === "insuffisant" ? 2 : 0;
}

if (o.aide || !commande) { console.log(AIDE); process.exit(0); }
switch (commande) {
  case "jeux": for (const j of JEUX) { const f = `${j.id}.recette.json`; if (existsSync(f)) console.log(`= ${f} existe déjà`); else { ecrire(f, recetteDe(j)); console.log(`✓ ${f}`); } } break;
  case "verdict": process.exitCode = dire(lire(fichiers[0])); break;
  case "comparer": {
    const [a, b] = [lire(fichiers[0]), lire(fichiers[1])], c = comparer(a, b), M = { ameliore: "s'améliore", regresse: "régresse", bruit: "dans le bruit", stable: "identique" };
    console.log(`${pl(c.communs, "cas commun", "cas communs")}, version ${a.agent.version} puis ${b.agent.version}`);
    for (const e of c.regles) console.log(`  ${M[e.mouvement].padEnd(15)}${e.avant} → ${e.apres} échecs sur ${e.n}  ${e.regle.texte}`);
    break;
  }
  case "eprouver": case "avis": {
    const entree = fichiers[0], sortie = o.sortie ?? entree?.replace(/(-eprouvee)?(\.recette)?\.json$/, "-eprouvee.recette.json") ?? "", source = existsSync(sortie) ? sortie : entree;
    let r = lire(source);
    if (source !== entree) console.log(`↻ reprise de ${sortie}`);
    const avis = commande === "avis", { f, local, secrets } = fournisseur(avis), g = { parMinute: debit(local), secrets };
    try {
      if (avis) for await (const x of donnerAvis(r, f, g)) { r = x.recette; ecrire(sortie, r); console.log(`${x.fait}/${x.total}`); }
      else {
        const essais = Number(o.essais);
        if (!Number.isInteger(essais) || essais < 1 || essais > 50) stop("--essais : de 1 à 50.");
        const consignes = o["sans-consignes"] || (o.fournisseur === "http" && !o.consignes) ? null : o.consignes ? readFileSync(o.consignes, "utf8") : consignesDe(r);
        for await (const x of eprouver(r, f, { ...g, essais, consignes })) { r = x.recette; ecrire(sortie, r); console.log(`${String(x.fait).padStart(4)}/${x.total}  ${x.cas.padEnd(8)}${(x.ms / 1000).toFixed(1)} s`); }
      }
    } catch (e) { console.error(`✗ ${(e as Error).message}\n  Rien n'est perdu : relancez la même commande.`); process.exitCode = 3; break; }
    console.log(`→ ${sortie}`);
    dire(r);
    break;
  }
  default: stop(`Commande inconnue : ${commande}. Voir --aide.`);
}
