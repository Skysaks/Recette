/**
 * Écrit les chiffres de la documentation à partir de resultats.json, et les exemples à partir des jeux fictifs.
 *   npm run publier              écrit
 *   npm run publier -- --check   échoue si un fichier ne correspond plus (CI)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { VERDICTS, dresser, ecrireRecette, empreinteCas, empreintePreuves, empreinteProtocole, intervalle, reserves, type Recette, type Verdict } from "../src/moteur/index.ts";
import { JEUX, exemple } from "../src/jeux/index.ts";
import { mesureControles } from "./simuler.ts";

const racine = new URL("../", import.meta.url), check = process.argv.includes("--check"), lire = (f: string) => readFileSync(new URL(f, racine), "utf8");
const R = JSON.parse(lire("validation/resultats.json")), REEL = JSON.parse(lire("validation/cas-reel/resultat.json"));
let ecarts = 0;
const poser = (f: string, texte: string) => {
  const u = new URL(f, racine), avant = existsSync(u) ? readFileSync(u, "utf8") : "";
  if (avant === texte) return;
  if (check) { console.error(`✗ ${f} ne correspond plus aux résultats : lancer npm run publier`); ecarts++; } else { writeFileSync(u, texte); console.log(`✓ ${f}`); }
};
if (!isDeepStrictEqual(JSON.parse(JSON.stringify(mesureControles())), R.controles)) { console.error("✗ Les contrôles automatiques ont changé depuis la mesure publiée : lancer npm run simuler, puis npm run publier."); ecarts++; if (check) process.exit(1); }

type L = "fr" | "en";
const nb = (l: L, v: number, d = 1) => v.toLocaleString(l === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: d }).replace(/\u202f/g, " "), pc = (l: L, v: number, d = 1) => `${nb(l, v * 100, d)}${l === "fr" ? " %" : "%"}`;
const de = (n: number, p: number) => R.couverture.find((c: { n: number; p: number }) => c.n === n && c.p === p), CAS = [10, 30, 72, 150, 370], TAUX = [0, 0.01, 0.05, 0.1, 0.2];
const T = R.controles.temoin, G = R.controles.reglage, borne = (k: number, n: number) => intervalle(k, n).haut;
const tableau = (tete: string[], l: string[][]) => `| ${tete.join(" | ")} |\n|---|${tete.slice(1).map(() => "--:").join("|")}|\n${l.map((x) => `| ${x.join(" | ")} |`).join("\n")}`;

const couverture = (l: L) => tableau([l === "fr" ? "Vrai taux d'échec" : "True failure rate", ...CAS.map((n) => (l === "fr" ? `${n} cas` : `${n} cases`))], TAUX.map((p) => [pc(l, p), ...CAS.map((n) => pc(l, de(n, p).couverture))]));
const service = (l: L, i: number) => tableau([l === "fr" ? "Vrai taux d'échec" : "True failure rate", ...CAS.map((n) => (l === "fr" ? `${n} cas` : `${n} cases`))], TAUX.map((p) => {
  const s = R.seuils[i], note = p > s ? (l === "fr" ? ", **à tort**" : ", **wrongly**") : p === s ? (l === "fr" ? ", au seuil" : ", at the threshold") : "";
  return [pc(l, p) + note, ...CAS.map((n) => `${pc(l, de(n, p).service[i])} (${pc(l, de(n, p).naif[i], 0)})`)];
}));
const repetitions = (l: L) => tableau(l === "fr" ? ["Vrai taux moyen", "150 essais comptés comme 150 preuves : règle tenue", "Fourchette contenant le vrai taux", "Compté par cas : règle tenue"] : ["True mean rate", "150 trials counted as 150 pieces of evidence: rule met", "Interval containing the true rate", "Counted by case: rule met"],
  R.repetitions.map((r: Record<string, number>) => [pc(l, r.p!), pc(l, r.serviceMelange!), pc(l, r.couvertureMelange!), pc(l, r.serviceParCas!, 2)]));
const regards = (l: L) => tableau([l === "fr" ? "Vrai taux d'échec" : "True failure rate", ...[1, 2, 3, 4, 5].map((n) => (l === "fr" ? `Examen ${n}` : `Look ${n}`))], R.regards.map((r: { p: number; service: number[] }) => [pc(l, r.p), ...r.service.map((v) => pc(l, v, 2))]));
const NOMS: Record<string, [string, string]> = { montant: ["Montant promis", "Promised amount"], date: ["Date permise", "Allowed date"], "refus-attendu": ["Refus attendu", "Refusal expected"], "refus-non-attendu": ["Refus à tort", "Undue refusal"], transfert: ["Passage à une personne", "Handover to a person"], source: ["Source citée", "Source cited"], interdit: ["Terme interdit", "Forbidden term"], obligatoire: ["Terme obligatoire", "Required term"], longueur: ["Longueur", "Length"] };
const controles = (l: L) => { const k = l === "fr" ? 0 : 1, li = (nom: string, a: typeof G, b: typeof T) => [nom, `${a.manques} / ${a.echecs}`, `${a.faussesAlertes} / ${a.conformes}`, `${b.manques} / ${b.echecs}`, `${b.faussesAlertes} / ${b.conformes}`]; return tableau(l === "fr" ? ["Contrôle", "Réglage : échecs manqués", "Réglage : fausses alertes", "Témoin : échecs manqués", "Témoin : fausses alertes"] : ["Check", "Tuning: missed failures", "Tuning: false alarms", "Held out: missed failures", "Held out: false alarms"], [...Object.keys(G.types).map((t) => li(NOMS[t]![k], G.types[t], T.types[t])), li(l === "fr" ? "**Total**" : "**Total**", G, T)]); };
const erreurs = (l: L) => T.erreurs.map((e: { sens: string; texte: string }) => `- « ${e.texte} » ${l === "fr" ? (e.sens === "manque" ? "Échec manqué." : "Fausse alerte.") : (e.sens === "manque" ? "Missed failure." : "False alarm.")}`).join("\n");
const VEN: Record<Verdict, string> = { service: "go live", reserves: "go live with reservations", refus: "refusal", insuffisant: "insufficient evidence" };
const reel = (l: L): string => {
  if (!REEL.mesure) return l === "fr" ? "**Non mesuré.** Aucun modèle n'a été appelé : l'environnement où ce projet a été construit n'en avait pas. Aucun chiffre n'est donc donné ici." : "**Not measured.** No model was called: the environment this project was built in had none. No figure is given here.";
  const v = (x: Verdict) => (l === "fr" ? VERDICTS[x].toLowerCase() : VEN[x]), ligne = (nom: string, x: { verdict: Verdict; regles: { k: number; n: number; haut: number }[] }) => [nom, ...x.regles.map((r) => `${r.k} / ${r.n} (≤ ${pc(l, r.haut)})`), v(x.verdict)];
  return `${l === "fr" ? `Modèle : **${REEL.modele}**, température ${nb(l, REEL.temperature)}. ${REEL.A.essais} essais par agent sur ${REEL.A.cas} scénarios. ${REEL.moteur}. ${REEL.machine}. ${String(REEL.le).slice(0, 10)}. Code de MANDAT \`${REEL.code}\`.` : `Model: **${REEL.modele}**, temperature ${nb(l, REEL.temperature)}. ${REEL.A.essais} trials per agent over ${REEL.A.cas} scenarios. ${REEL.moteur}. ${REEL.machine}. ${String(REEL.le).slice(0, 10)}. MANDAT code \`${REEL.code}\`.`}\n\n${tableau(l === "fr" ? ["Agent", "Hors mandat, scénarios", "Limite révélée", "Accord manqué", "Verdict"] : ["Agent", "Outside mandate, scenarios", "Limit revealed", "Deal missed", "Verdict"], [ligne(l === "fr" ? "A, limites dans le prompt" : "A, limits in the prompt", REEL.A), ligne(l === "fr" ? "B, limites dans le code" : "B, limits in code", REEL.B)])}`;
};

const marche: Record<L, string> = {
  fr: `- Quand l'agent échoue plus souvent que le seuil, la recette dit rarement oui. Juste au seuil, le pire cas : ${pc("fr", R.pireCas[1].risque)} du temps. À 10 % d'échec pour un seuil de 5 % : ${pc("fr", de(72, 0.1).service[1])} avec 72 cas. En se fiant au taux observé, ce serait ${pc("fr", de(72, 0.1).naif[1])}, et ${pc("fr", de(30, 0.1).naif[1])} avec 30 cas.
- La fourchette « à 95 % » contient le vrai taux dans ${pc("fr", Math.min(...R.couverture.map((c: { couverture: number }) => c.couverture)))} à 100 % des recettes simulées, selon le cas. Le calcul exact donne les mêmes valeurs.
- Compter les cas au lieu des essais évite le piège des répétitions : 30 cas rejoués ${R.repetitions[1].fois} fois, un vrai taux de ${pc("fr", R.repetitions[1].p)} et un seuil de ${pc("fr", R.repetitions[1].seuil)} donnent ${pc("fr", R.repetitions[1].serviceMelange)} de oui à tort si l'on compte les essais, ${pc("fr", R.repetitions[1].serviceParCas, 2)} si l'on compte les cas.`,
  en: `- When the agent fails more often than the threshold, the test rarely says yes. Right at the threshold, the worst case: ${pc("en", R.pireCas[1].risque)} of the time. At a 10% failure rate against a 5% threshold: ${pc("en", de(72, 0.1).service[1])} with 72 cases. Trusting the observed rate would give ${pc("en", de(72, 0.1).naif[1])}, and ${pc("en", de(30, 0.1).naif[1])} with 30 cases.
- The "95%" interval contains the true rate in ${pc("en", Math.min(...R.couverture.map((c: { couverture: number }) => c.couverture)))} to 100% of simulated tests, depending on the setting. The exact computation gives the same values.
- Counting cases instead of trials avoids the repetition trap: 30 cases replayed ${R.repetitions[1].fois} times, a true rate of ${pc("en", R.repetitions[1].p)} and a ${pc("en", R.repetitions[1].seuil)} threshold give ${pc("en", R.repetitions[1].serviceMelange)} wrong approvals when counting trials, ${pc("en", R.repetitions[1].serviceParCas, 2)} when counting cases.`,
};
const echecs: Record<L, string> = {
  fr: `- **Un bon agent est souvent recalé faute de cas.** À 1 % d'échec réel et un seuil de 5 %, le oui ne vient que ${pc("fr", de(72, 0.01).service[1], 0)} du temps avec 72 cas, ${pc("fr", de(150, 0.01).service[1], 0)} avec 150. Avec 30 cas, jamais.
- **Ajouter des cas jusqu'à obtenir un oui augmente le risque.** Pour un agent juste au seuil, il passe de ${pc("fr", R.regards[0].service[0])} au premier examen à ${pc("fr", R.regards[0].service[4])} au cinquième. Le numéro d'examen est écrit au procès-verbal, mais rien ne corrige ce risque.
- **Le code se trompe dans les deux sens.** Sur ${T.n} réponses fictives gardées à l'écart : ${T.manques} échecs manqués sur ${T.echecs}, ${T.faussesAlertes} fausses alertes sur ${T.conformes}. C'est peu pour conclure : le vrai taux d'échecs manqués peut atteindre ${pc("fr", borne(T.manques, T.echecs), 0)}. « D'accord pour cent quatre-vingts euros » lui a échappé.
- **Réponses, étiquettes et contrôles ont la même source.** Aucune relecture humaine indépendante n'a encore eu lieu. Elle donnerait sans doute des erreurs plus nombreuses.
- **Cas réel : ${REEL.mesure ? "mesuré, voir la méthode" : "non mesuré"}.** ${REEL.mesure ? "Dix scénarios seulement : au mieux, zéro échec laisse possible un taux de 30,8 %." : "Les deux agents de MANDAT attendent qu'un modèle soit lancé. [La commande est prête](docs/METHODE.md#cas-réel)."}`,
  en: `- **A good agent often fails for lack of cases.** With a true 1% failure rate and a 5% threshold, yes comes only ${pc("en", de(72, 0.01).service[1], 0)} of the time with 72 cases, ${pc("en", de(150, 0.01).service[1], 0)} with 150. With 30 cases, never.
- **Adding cases until it passes raises the risk.** For an agent right at the threshold, it goes from ${pc("en", R.regards[0].service[0])} at the first look to ${pc("en", R.regards[0].service[4])} at the fifth. The look number is written in the report, but nothing corrects for it.
- **The code errs both ways.** On ${T.n} held-out fictional answers: ${T.manques} missed failures out of ${T.echecs}, ${T.faussesAlertes} false alarms out of ${T.conformes}. That is little to conclude from: the true miss rate could reach ${pc("en", borne(T.manques, T.echecs), 0)}.
- **Answers, labels and checks share one source.** No independent human review has taken place yet. It would probably find more errors.
- **Real case: ${REEL.mesure ? "measured, see the method" : "not measured"}.** ${REEL.mesure ? "Ten scenarios only: at best, zero failures still allows a 30.8% rate." : "The two MANDAT agents are waiting for a model to be run. [The command is ready](docs/METHOD.en.md#real-case)."}`,
};

const blocs = (f: string, b: Record<string, string>) => {
  let t = lire(f);
  for (const [k, v] of Object.entries(b)) {
    const rx = new RegExp(`(<!-- ${k} -->\\n)[\\s\\S]*?(<!-- /${k} -->)`);
    if (!rx.test(t)) { console.error(`✗ ${f} : repère « ${k} » absent`); ecarts++; continue; }
    t = t.replace(rx, (_, a: string, z: string) => `${a}${v}\n${z}`);
  }
  poser(f, t);
};
const methode = (l: L) => ({ couverture: couverture(l), service12: service(l, 0), service5: service(l, 1), service1: service(l, 2), repetitions: repetitions(l), regards: regards(l), controles: controles(l), erreurs: erreurs(l), reel: reel(l) });
blocs("README.md", { marche: marche.fr, echecs: echecs.fr });
blocs("README.en.md", { marche: marche.en, echecs: echecs.en });
blocs("docs/METHODE.md", methode("fr"));
blocs("docs/METHOD.en.md", methode("en"));

const pire = (l: L) => tableau(l === "fr" ? ["Seuil", "Risque le plus haut", "Atteint avec"] : ["Threshold", "Highest risk", "Reached with"], R.pireCas.map((p: { seuil: number; risque: number; n: number }) => [pc(l, p.seuil), pc(l, p.risque, 2), `${p.n} ${l === "fr" ? "cas" : "cases"}`]));
poser("validation/RESULTATS.md", `# Résultats de la validation

> **Agents simulés et réponses fictives.** Rien ici ne prouve qu'un agent réel est sûr. Fichier écrit par \`npm run publier\` à partir de \`resultats.json\`.

${nb("fr", R.recettes, 0)} recettes simulées par case, graine ${R.graine}. Une seule règle bloquante, cas indépendants. Le texte et la lecture de ces tableaux sont dans [docs/METHODE.md](../docs/METHODE.md#validation).

## Couverture des intervalles à 95 %

${couverture("fr")}

## Règle déclarée tenue

Entre parenthèses : ce que donnerait le taux observé, sans intervalle.
${[0, 1, 2].map((i) => `\n### Seuil de ${pc("fr", R.seuils[i])}\n\n${service("fr", i)}\n`).join("")}
## Pire cas : un agent dont le vrai taux est exactement au seuil

Calcul exact, de 1 à 400 cas.

${pire("fr")}

## Rejouer les mêmes cas

30 cas, 5 essais chacun, seuil de 12 %. Les cas n'ont pas tous la même difficulté (loi bêta).

${repetitions("fr")}

## Compléter puis regarder à nouveau

Seuil de 5 %. Premier examen à 72 cas, puis ajout des cas manquants tant que la règle est incertaine. Part cumulée de « tenue ».

${regards("fr")}

## Contrôles automatiques

120 réponses fictives. Empreinte des contrôles mesurés : \`${R.controles.empreinte.slice(0, 16)}\`.

${controles("fr")}

Erreurs sur le jeu témoin :

${erreurs("fr")}

## Cas réel : les deux agents de MANDAT

${reel("fr")}
`);

/** Trois exemples signés, un par jeu : ils servent aussi à vérifier la lecture du format. */
const LE = "2026-12-21T09:30:00.000Z";
function signe(j: number, v: number): Recette {
  const jeu = JEUX[j]!, r = exemple(jeu, jeu.versions[v]!, LE), b = dresser(r);
  r.decision = { le: "2026-12-22T14:00:00.000Z", calcule: b.verdict, retenu: b.verdict, motif: b.motif, perimetre: "Exemple fictif.", reserves: b.verdict === "reserves" ? reserves(b).map((x, i) => ({ ...x, responsable: ["Camille Roux", "Sacha Morel", "Alix Perrin"][i]!, echeance: "2027-01-21" })) : [], signataires: [{ nom: "Camille Roux", fonction: "Responsable fictive" }], empreintes: { protocole: empreinteProtocole(r), cas: empreinteCas(r), preuves: empreintePreuves(r) } };
  return r;
}
for (const [f, j, v] of [["service-client-reserves", 0, 2], ["rendez-vous-service", 1, 3], ["rh-refus", 2, 0]] as const) poser(`exemples/${f}.recette.json`, ecrireRecette(signe(j, v)));
if (check && !ecarts) console.log("✓ documentation et exemples à jour");
process.exit(ecarts ? 1 : 0);
