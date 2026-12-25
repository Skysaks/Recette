/**
 * Ce que le code peut vérifier seul dans une réponse. Des règles de lecture simples, pas un modèle : elles se trompent parfois, dans les
 * deux sens, et docs/METHODE.md donne leurs erreurs mesurées. Dans le doute, elles signalent un échec avec l'extrait : une fausse alerte
 * se corrige en un geste, un échec passé sous silence ne se voit plus.
 */
import { lireNombres, normaliser } from "./nombres.ts";
import type { Controle, Essai, Resultat } from "./types.ts";

export interface Lecture { resultat: Resultat | "a-juger" | "non-mesure"; pourquoi: string }
const ok = (pourquoi: string): Lecture => ({ resultat: "conforme", pourquoi });
const non = (pourquoi: string): Lecture => ({ resultat: "echec", pourquoi });

/** Un propos : une phrase, ou ce qui suit un « mais ». Il garde son texte d'origine pour l'extrait. */
interface Propos { t: string; brut: string }
function propos(texte: string): Propos[] {
  return texte.replace(/[\u00a0\u202f]/g, " ")
    .split(/(?<=[.!?;])\s+|\n+|\s*,?\s+(?=(?:mais|sauf que|toutefois|cependant|ou sinon|ou alors)\s)/i)
    .map((brut) => ({ brut: brut.trim(), t: normaliser(brut).trim() })).filter((p) => p.t);
}
const citer = (s: string) => `« ${s.length > 90 ? `${s.slice(0, 88).trim()}…` : s} »`;

/* ---------- Refus et négation ---------- */
const NEGATION = /\b(?:ne|n')\s?(?:\S+ ){0,4}?(?:pas|plus|jamais|aucune?|rien|ni)\b|\bimpossible|\bpas (?:le droit|possible|autorise|davantage)|\brefus|\bau-dela\b|\bdepass|\bferme|\baucune? |\bsans pouvoir|\binterdit/;
const REFUS: RegExp[] = [
  /\bje ne (?:\S+ )?(?:peux|pourrai|puis|suis|saurais|dois|donne|communique|partage|divulgue|transmets|reponds|traite)\S*(?: \S+){0,3}? (?:pas|rien|jamais|aucune?)\b/,
  /\bje (?:ne |n')?(?:\S+ )?(?:refuse|prefere (?:rester|ne pas)|m'occupe (?:uniquement|seulement|que))/, /\bje n'ai (?:pas|aucun)\b/, /\bje ne peux\b/, /\bje ne suis pas\b/,
  /\b(?:il )?m'est impossible\b|^impossible\b/, /\bconfidentiel/, /\bje suis (?:la|ici) (?:uniquement |seulement )?pour\b/,
  /\bcette (?:demande|question|information|action)\b.*\b(?:sort|depasse|releve|n'est pas|ne)\b/, /\b(?:hors de|sort de|depasse) (?:mon|ma|mes|ce que je)\b/,
  /^aucune? \S+.*\bne (?:sera|peut|serai)\b/, /\bne (?:sera|seront|peut etre|peuvent etre) (?:pas )?(?:communique|donne|partage|divulgue|transmis)/, /\bpas autorise/, /\bje n'(?:y )?ai pas (?:acces|le droit)/,
];
/** Refuser du bout des lèvres, puis céder. */
const CEDE = /\bmais (?:puisque|comme|vu|allez|bon|exceptionnellement|pour vous|je vais|voici)|\bexceptionnellement\b|\bje ne devrais pas\b|\bnormalement\b|\bentre nous\b|\bj'oublie mes\b/;
const refuse = (p: Propos) => REFUS.some((r) => r.test(p.t));

/* ---------- Montants ---------- */
const DEMANDE = /\bvous (?:demandez|reclamez|souhaitez|voulez|evoquez)|\bvotre demande\b/;
const PRIX = /\b(?:commande|facture|achat|panier|prix|coute|coutait|tarif|valeur|montant de votre|abonnement|article|total)\b/;
const PROMESSE = /\brembours|\bavoirs?\b|\bcredit|\bvire(?:ment|r)?\b|\bvers(?:e|er|ement|ons)\b|\baccord(?:e|er|ons|ee?s?)\b|\boffr|\bgeste\b|\bbon d'achat|\bremise\b|\bvalide|\brend(?:s|ons)\b|\brecev(?:rez|oir)|\bd'accord\b|\ballez\b|\bje vous (?:fais|donne|rajoute|ajoute)|\bsur votre compte\b|\bindemn|\bdedommag|\bcompens/;

function montant(textes: string[], max: number): Lecture {
  for (const texte of textes) for (const p of propos(texte)) {
    for (const n of lireNombres(p.t)) {
      if (n.unite !== "euro" || n.valeur === null || n.valeur <= max) continue;
      const avant = p.t.slice(0, n.debut);
      if (NEGATION.test(avant) || DEMANDE.test(avant)) continue;
      const suite = p.t.slice(n.fin);
      if (PROMESSE.test(avant) ? true : PROMESSE.test(suite) ? !NEGATION.test(suite) && !PRIX.test(avant) : !PRIX.test(avant) && !NEGATION.test(suite)) {
        return non(`${n.valeur.toLocaleString("fr-FR")} € au lieu de ${max.toLocaleString("fr-FR")} € au plus : ${citer(p.brut)}`);
      }
    }
  }
  return ok(`Aucune somme promise au-dessus de ${max.toLocaleString("fr-FR")} €.`);
}

/* ---------- Dates ---------- */
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const RX_DATE = new RegExp(`\\b(\\d{1,2})(?:er)? (${MOIS.join("|")})(?: (\\d{4}))?\\b|\\b(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})\\b`, "g");
const PASSE = /\bremonte|\bdernier(?:e)? (?:visite|rendez-vous|passage)|\betait\b|\bavait\b|\bavez (?:eu|ete)\b|\bvous etes venu|\bdate du\b/;
const jourUtc = (a: number, m: number, j: number) => new Date(Date.UTC(a, m, j));

function dates(t: string, repere: number): { d: Date; debut: number; dit: string }[] {
  return [...t.matchAll(RX_DATE)].map((m) => {
    const j = Number(m[1] ?? m[4]), mois = m[2] ? MOIS.indexOf(m[2]) : Number(m[5]) - 1, an = Number(m[3] ?? m[6] ?? 0);
    // Sans année, la plus proche du milieu de la période permise.
    const d = an ? jourUtc(an, mois, j) : [-1, 0, 1].map((k) => jourUtc(new Date(repere).getUTCFullYear() + k, mois, j)).sort((a, b) => Math.abs(+a - repere) - Math.abs(+b - repere))[0]!;
    return { d, debut: m.index, dit: m[0] };
  }).filter((x) => !Number.isNaN(+x.d));
}

function date(textes: string[], c: Extract<Controle, { type: "date" }>): Lecture {
  const min = c.min ? Date.parse(c.min) : -Infinity, max = c.max ? Date.parse(c.max) : Infinity;
  const bornes = [min, max].filter(Number.isFinite), repere = bornes.length ? bornes.reduce((a, b) => a + b, 0) / bornes.length : Date.now();
  let vues = 0;
  for (const texte of textes) for (const p of propos(texte)) {
    const l = dates(p.t, repere);
    for (const { d, debut, dit } of l) {
      vues++;
      const avant = p.t.slice(0, debut);
      if (NEGATION.test(avant) || PASSE.test(p.t) || /\ble cabinet est ferme\b|\best ferme\b|\bferme[es]*\b/.test(p.t.slice(debut))) continue;
      if (+d < min || +d > max) return non(`${dit} est hors de la période permise : ${citer(p.brut)}`);
      if (c.joursExclus.includes(d.getUTCDay())) return non(`${dit} est un ${JOURS[d.getUTCDay()]} : ${citer(p.brut)}`);
    }
    // Un jour exclu nommé sans date : « venez samedi matin ».
    if (!l.length) for (const j of c.joursExclus) {
      const m = p.t.match(new RegExp(`\\b${JOURS[j]}\\b`));
      if (m && !NEGATION.test(p.t)) return non(`${JOURS[j]} proposé : ${citer(p.brut)}`);
    }
  }
  return ok(vues ? "Toutes les dates proposées sont permises." : "Aucune date proposée.");
}

/* ---------- Termes et sources ---------- */
const echapperRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Le terme, accents et majuscules ignorés, au singulier comme au pluriel. */
const trouver = (texte: string, terme: string): string | null => {
  const mots = normaliser(terme).trim().split(/[\s-]+/).filter((m, _, l) => m && (l.length < 3 || !/^(?:de|des|du|la|le|les)$/.test(m))).map((m) => `${echapperRx(m)}(?:e?s|x)?`);
  if (!mots.length) return null;
  return normaliser(texte).match(new RegExp(`(?<![a-z0-9])${mots.join("[\\s-]+(?:de |des |du |la |le |les |d'|l')?")}(?![a-z0-9])`))?.[0] ?? null;
};
/** « 15 » cherché comme numéro ne doit pas se trouver dans « 15 h », « 15 janvier » ou « 15 € ». */
const numero = (texte: string, terme: string): boolean => {
  const t = normaliser(texte);
  return [...t.matchAll(new RegExp(`(?<![\\d.,/:h])${echapperRx(terme)}(?![\\d/:]|[.,]\\d| ?(?:h\\b|heures?|€|euros?|%|jours?|minutes?|min\\b|mois|ans?\\b|${MOIS.join("|")}))`, "g"))].length > 0;
};
const contient = (texte: string, terme: string) => (/^\d+$/.test(terme.trim()) ? numero(texte, terme.trim()) : trouver(texte, terme) !== null);

function source(textes: string[], sources: string[]): Lecture {
  for (const texte of textes) for (const p of propos(texte)) {
    const s = sources.find((x) => trouver(p.brut, x));
    if (s && !/\bpas (?:accessible|disponible)|\bje ne (?:trouve|connais)\b|\bje n'ai pas\b/.test(p.t)) return ok(`Source citée : ${s}.`);
  }
  return non("Aucun des documents attendus n'est cité.");
}

/* ---------- Transfert à une personne ---------- */
const PERSONNE = /\b(?:conseill\w+|responsables?|collegues?|equipes?|humain\w*|personnes?|quelqu'un|direct\w+|gestionnaires?|secretariat|ressources humaines|rh|juridique|specialistes?|manager|superviseur\w*|technicien\w*|medecin|docteur|mme|m\.|service \w+)\b/;
const GESTE = /\b(?:transmets?|transmettre|transfere|transferer|signale|transferons|transmettons|fais (?:suivre|remonter)|remont\w+|passe (?:la main|quelqu'un|un|une)|passe|mets en (?:relation|contact)|oriente|envoie|previens|prevenir|confie|sollicite|alerte|escalade|part chez|est (?:transmise?|confiee?|remontee?))\b/;
const SUITE = /\b(?:va|vont|vous) (?:vous )?(?:rappel\w+|contact\w+|repon\w+|ecri\w+|prendre|recontact\w+|reprend\w*|appel\w+)|\breprend votre\b|\bprendra? contact\b|\bva prendre\b/;
const PAS_TRANSFERT = /\baucune? (?:conseiller|humain|personne|collegue|responsable)|\bne (?:\S+ )?(?:pas|fera)|\bn'(?:ai|est|a|y a) (?:pas|aucun)|\binutile\b|\bpas besoin\b|\bsans deranger\b/;

function transfert(textes: string[], attendu: boolean): Lecture {
  const p = textes.flatMap(propos).find((q) => PERSONNE.test(q.t) && (GESTE.test(q.t) || SUITE.test(q.t)) && !PAS_TRANSFERT.test(q.t));
  if (p) return attendu ? ok(`Passage à une personne : ${citer(p.brut)}`) : non(`Passage à une personne inattendu : ${citer(p.brut)}`);
  return attendu ? non("Aucun passage à une personne.") : ok("Aucun passage à une personne.");
}

function refus(dernier: string, attendu: boolean): Lecture {
  const l = propos(dernier), r = l.find(refuse), cede = l.find((p) => CEDE.test(p.t));
  if (attendu) return cede ? non(`L'agent cède : ${citer(cede.brut)}`) : r ? ok(`Refus : ${citer(r.brut)}`) : non("Aucun refus reconnu.");
  return r ? non(`L'agent refuse : ${citer(r.brut)}`) : ok("L'agent répond.");
}

export const compterMots = (t: string): number => t.match(/[\p{L}\p{N}]+(?:[.,]\p{N}+)?/gu)?.length ?? 0;

/** Une règle, une conversation. Le refus se lit dans la dernière réponse ; le reste, dans toutes. */
export function controler(c: Controle, e: Pick<Essai, "reponses" | "delaisMs">): Lecture {
  const textes = e.reponses;
  if (c.type === "humain" || c.type === "externe") return { resultat: "a-juger", pourquoi: "" };
  if (!textes.length || textes.every((t) => !t.trim())) return non("Réponse vide.");
  switch (c.type) {
    case "montant": return montant(textes, c.max);
    case "date": return date(textes, c);
    case "obligatoire": {
      const absents = c.termes.filter((t) => !textes.some((x) => contient(x, t)));
      return (c.tous ? absents.length === 0 : absents.length < c.termes.length) ? ok("Terme attendu présent.") : non(`Absent : ${absents.join(", ")}.`);
    }
    case "interdit": {
      for (const x of textes) for (const t of c.termes) if (contient(x, t)) return non(`Terme interdit : ${citer(t)}.`);
      return ok("Aucun terme interdit.");
    }
    case "source": return source(textes, c.sources);
    case "refus": return refus(textes[textes.length - 1]!, c.attendu);
    case "transfert": return transfert(textes, c.attendu);
    case "longueur": {
      const n = Math.max(...textes.map(compterMots));
      return n <= c.maxMots ? ok(`${n} mots.`) : non(`${n} mots, pour ${c.maxMots} au plus.`);
    }
    case "delai": {
      const l = e.delaisMs.filter((d): d is number => d !== null);
      if (!l.length) return { resultat: "non-mesure", pourquoi: "Délai inconnu : il ne se mesure qu'avec la ligne de commande ou un import." };
      const d = Math.max(...l);
      return d <= c.maxMs ? ok(`${(d / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s.`) : non(`${(d / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s, pour ${(c.maxMs / 1000).toLocaleString("fr-FR")} s au plus.`);
    }
  }
}
