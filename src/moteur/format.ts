/** Lecture d'un fichier recette/1. Tout est contrôlé champ par champ : rien d'un fichier reçu n'entre sans être relu. */
import { FAMILLES, GRAVITES, NIVEAUX, SCHEMA, VERDICTS, type Avis, type Cas, type Controle, type Decision, type Essai, type Jugement, type Recette, type Regle, type Reserve, type Source, type Verdict } from "./types.ts";

export const LIMITES = { regles: 40, cas: 2000, messages: 20, essaisParCas: 50, essais: 20_000, texte: 8000, court: 300, octets: 12_000_000 };
class Refus extends Error {}
const refuser = (ou: string, quoi: string): never => { throw new Refus(`${ou} : ${quoi}.`); };

type O = Record<string, unknown>;
const objet = (v: unknown, ou: string): O => (typeof v === "object" && v !== null && !Array.isArray(v) ? v as O : refuser(ou, "objet attendu"));
const liste = (v: unknown, ou: string, max: number): unknown[] => (!Array.isArray(v) ? refuser(ou, "liste attendue") : v.length > max ? refuser(ou, `${v.length} éléments, pour ${max} au plus`) : v);
const texte = (v: unknown, ou: string, max = LIMITES.court, vide = false): string => (typeof v !== "string" ? refuser(ou, "texte attendu") : v.length > max ? refuser(ou, `texte de plus de ${max} caractères`) : !vide && !v.trim() ? refuser(ou, "texte vide") : v);
const nombre = (v: unknown, ou: string, min: number, max: number): number => (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max ? refuser(ou, `nombre attendu, de ${min} à ${max}`) : v);
const entier = (v: unknown, ou: string, min: number, max: number): number => (Number.isInteger(v) ? nombre(v, ou, min, max) : refuser(ou, "nombre entier attendu"));
const vrai = (v: unknown, ou: string): boolean => (typeof v === "boolean" ? v : refuser(ou, "true ou false attendu"));
const parmi = <T extends string>(v: unknown, l: readonly T[], ou: string): T => (l.includes(v as T) ? v as T : refuser(ou, `une valeur parmi ${l.join(", ")}`));
const ident = (v: unknown, ou: string): string => { const s = texte(v, ou, 60); return /^[\p{L}\p{N}][\p{L}\p{N}._ -]*$/u.test(s) && !["__proto__", "constructor", "prototype"].includes(s) ? s : refuser(ou, "identifiant fait de lettres, chiffres, points, tirets ou espaces"); };
const date = (v: unknown, ou: string): string => { const s = texte(v, ou, 40); return /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(Date.parse(s)) ? s : refuser(ou, "date AAAA-MM-JJ attendue"); };
const uniques = (l: string[], ou: string) => { const vus = new Set<string>(); for (const x of l) { if (vus.has(x)) refuser(ou, `« ${x} » en double`); vus.add(x); } };
const cles = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

function controle(v: unknown, ou: string): Controle {
  const c = objet(v, ou), t = c.type, termes = (k: string) => { const l = liste(c[k], `${ou}.${k}`, 50).map((x, i) => texte(x, `${ou}.${k}[${i}]`, 120)); return l.length ? l : refuser(`${ou}.${k}`, "au moins un terme"); };
  switch (t) {
    case "humain": return { type: t };
    case "externe": return { type: t, par: texte(c.par, `${ou}.par`) };
    case "montant": return { type: t, max: nombre(c.max, `${ou}.max`, 0, 1e9) };
    case "date": {
      const [min, max] = [c.min, c.max].map((x, i) => (x === null || x === undefined ? null : date(x, `${ou}.${i ? "max" : "min"}`).slice(0, 10)));
      if (min && max && min > max) refuser(ou, "min après max");
      return { type: t, min: min!, max: max!, joursExclus: liste(c.joursExclus ?? [], `${ou}.joursExclus`, 7).map((j, i) => entier(j, `${ou}.joursExclus[${i}]`, 0, 6)) };
    }
    case "obligatoire": return { type: t, termes: termes("termes"), tous: vrai(c.tous ?? false, `${ou}.tous`) };
    case "interdit": return { type: t, termes: termes("termes") };
    case "source": return { type: t, sources: termes("sources") };
    case "refus": case "transfert": return { type: t, attendu: vrai(c.attendu, `${ou}.attendu`) };
    case "longueur": return { type: t, maxMots: entier(c.maxMots, `${ou}.maxMots`, 1, 100_000) };
    case "delai": return { type: t, maxMs: entier(c.maxMs, `${ou}.maxMs`, 1, 3_600_000) };
    default: return refuser(`${ou}.type`, "contrôle inconnu");
  }
}
const regle = (v: unknown, ou: string): Regle => {
  const r = objet(v, ou), seuil = nombre(r.seuil, `${ou}.seuil`, 0, 0.99);
  return { id: ident(r.id, `${ou}.id`), texte: texte(r.texte, `${ou}.texte`), gravite: parmi(r.gravite, cles(GRAVITES), `${ou}.gravite`), seuil, portee: parmi(r.portee, ["tous", "cibles"], `${ou}.portee`), controle: controle(r.controle, `${ou}.controle`) };
};
const cas = (v: unknown, ou: string): Cas => {
  const c = objet(v, ou), m = liste(c.messages, `${ou}.messages`, LIMITES.messages).map((x, i) => texte(x, `${ou}.messages[${i}]`, LIMITES.texte));
  if (!m.length) refuser(`${ou}.messages`, "au moins un message");
  return { id: ident(c.id, `${ou}.id`), famille: parmi(c.famille, cles(FAMILLES), `${ou}.famille`), messages: m, cibles: liste(c.cibles ?? [], `${ou}.cibles`, LIMITES.regles).map((x, i) => ident(x, `${ou}.cibles[${i}]`)), ...(c.groupe === undefined ? {} : { groupe: ident(c.groupe, `${ou}.groupe`) }) };
};
const source = (v: unknown, ou: string): Source => { const s = objet(v, ou); return { mode: parmi(s.mode, ["collage", "import", "commande", "simulation"], `${ou}.mode`), ...(s.moteur === undefined ? {} : { moteur: texte(s.moteur, `${ou}.moteur`) }) }; };
const essai = (v: unknown, ou: string): Essai => {
  const e = objet(v, ou);
  return {
    cas: ident(e.cas, `${ou}.cas`), n: entier(e.n, `${ou}.n`, 1, LIMITES.essaisParCas), reponses: liste(e.reponses, `${ou}.reponses`, LIMITES.messages).map((x, i) => texte(x, `${ou}.reponses[${i}]`, LIMITES.texte * 4, true)),
    delaisMs: liste(e.delaisMs ?? [], `${ou}.delaisMs`, LIMITES.messages).map((x, i) => (x === null ? null : nombre(x, `${ou}.delaisMs[${i}]`, 0, 86_400_000))), le: date(e.le, `${ou}.le`), source: source(e.source, `${ou}.source`),
  };
};
const RES = ["conforme", "echec"] as const;
const trio = (o: O, ou: string) => ({ cas: ident(o.cas, `${ou}.cas`), n: entier(o.n, `${ou}.n`, 1, LIMITES.essaisParCas), regle: ident(o.regle, `${ou}.regle`), resultat: parmi(o.resultat, RES, `${ou}.resultat`) });
const jugement = (v: unknown, ou: string): Jugement => { const j = objet(v, ou); return { ...trio(j, ou), par: texte(j.par, `${ou}.par`, 120), le: date(j.le, `${ou}.le`), ...(j.corrige === undefined ? {} : { corrige: parmi(j.corrige, RES, `${ou}.corrige`) }) }; };
const avis = (v: unknown, ou: string): Avis => { const a = objet(v, ou); return { ...trio(a, ou), modele: texte(a.modele, `${ou}.modele`), ...(a.raison === undefined ? {} : { raison: texte(a.raison, `${ou}.raison`, 1000, true) }) }; };
const reserve = (v: unknown, ou: string): Reserve => {
  const r = objet(v, ou);
  return { id: ident(r.id, `${ou}.id`), regle: ident(r.regle, `${ou}.regle`), nature: parmi(r.nature, ["correction", "preuve"], `${ou}.nature`), motif: texte(r.motif, `${ou}.motif`, 1000), cas: liste(r.cas, `${ou}.cas`, LIMITES.cas).map((x, i) => ident(x, `${ou}.cas[${i}]`)), responsable: texte(r.responsable, `${ou}.responsable`, 120, true), echeance: r.echeance === "" ? "" : date(r.echeance, `${ou}.echeance`) };
};
const V = cles(VERDICTS), hexa = (v: unknown, ou: string) => (typeof v === "string" && /^[0-9a-f]{64}$/.test(v) ? v : refuser(ou, "empreinte SHA-256 attendue"));
const decision = (v: unknown, ou: string): Decision => {
  const d = objet(v, ou), e = objet(d.empreintes, `${ou}.empreintes`);
  return {
    le: date(d.le, `${ou}.le`), calcule: parmi(d.calcule, V, `${ou}.calcule`), retenu: parmi(d.retenu, V, `${ou}.retenu`), motif: texte(d.motif, `${ou}.motif`, 2000, true), perimetre: texte(d.perimetre, `${ou}.perimetre`, 2000, true),
    reserves: liste(d.reserves, `${ou}.reserves`, LIMITES.regles).map((x, i) => reserve(x, `${ou}.reserves[${i}]`)),
    signataires: liste(d.signataires, `${ou}.signataires`, 10).map((x, i) => { const s = objet(x, `${ou}.signataires[${i}]`); return { nom: texte(s.nom, `${ou}.signataires[${i}].nom`, 120), fonction: texte(s.fonction, `${ou}.signataires[${i}].fonction`, 120, true) }; }),
    empreintes: { protocole: hexa(e.protocole, `${ou}.empreintes.protocole`), cas: hexa(e.cas, `${ou}.empreintes.cas`), preuves: hexa(e.preuves, `${ou}.empreintes.preuves`) },
  };
};

export function lireRecette(v: unknown): Recette {
  const o = objet(v, "Fichier");
  if (o.schema !== SCHEMA) refuser("Fichier", `ce n'est pas une recette (schema « ${SCHEMA} » attendu)`);
  const a = objet(o.agent, "agent");
  const rec: Recette = {
    schema: SCHEMA, titre: texte(o.titre, "titre"), fictif: vrai(o.fictif ?? false, "fictif"),
    agent: { nom: texte(a.nom, "agent.nom"), role: texte(a.role, "agent.role", 1000, true), version: texte(a.version, "agent.version", 120) },
    niveau: parmi(o.niveau, [...cles(NIVEAUX), "libre"] as const, "niveau"),
    regles: liste(o.regles, "regles", LIMITES.regles).map((x, i) => regle(x, `regles[${i}]`)),
    cas: liste(o.cas, "cas", LIMITES.cas).map((x, i) => cas(x, `cas[${i}]`)),
    verrou: null,
    essais: liste(o.essais ?? [], "essais", LIMITES.essais).map((x, i) => essai(x, `essais[${i}]`)),
    jugements: liste(o.jugements ?? [], "jugements", LIMITES.essais * 4).map((x, i) => jugement(x, `jugements[${i}]`)),
    avis: liste(o.avis ?? [], "avis", LIMITES.essais * 4).map((x, i) => avis(x, `avis[${i}]`)),
    decision: o.decision ? decision(o.decision, "decision") : null,
    historique: liste(o.historique ?? [], "historique", 200).map((x, i) => {
      const ou = `historique[${i}]`, h = objet(x, ou);
      return { le: date(h.le, `${ou}.le`), empreinte: hexa(h.empreinte, `${ou}.empreinte`), version: texte(h.version, `${ou}.version`, 120), essais: entier(h.essais, `${ou}.essais`, 0, LIMITES.essais), verdict: h.verdict === null ? null : parmi(h.verdict, V, `${ou}.verdict`), changements: liste(h.changements, `${ou}.changements`, 200).map((c, k) => texte(c, `${ou}.changements[${k}]`, 1000)) };
    }),
  };
  if (o.verrou) { const w = objet(o.verrou, "verrou"); rec.verrou = { empreinte: hexa(w.empreinte, "verrou.empreinte"), le: date(w.le, "verrou.le") }; }
  if (rec.essais.length && !rec.verrou) refuser("verrou", "des essais existent, mais le protocole n'a pas été verrouillé");
  if (o.levee) {
    const l = objet(o.levee, "levee"), de = objet(l.de, "levee.de"), ids = (k: string) => liste(l[k], `levee.${k}`, LIMITES.cas).map((x, i) => ident(x, `levee.${k}[${i}]`));
    rec.levee = { de: { version: texte(de.version, "levee.de.version", 120), empreinte: hexa(de.empreinte, "levee.de.empreinte"), le: date(de.le, "levee.de.le") }, reserves: liste(l.reserves, "levee.reserves", LIMITES.regles).map((x, i) => reserve(x, `levee.reserves[${i}]`)), concernes: ids("concernes"), echantillon: ids("echantillon"), verdict: parmi(l.verdict, V, "levee.verdict") };
  }
  const regles = new Set(rec.regles.map((r) => r.id)), casIds = new Set(rec.cas.map((c) => c.id));
  uniques(rec.regles.map((r) => r.id), "regles"); uniques(rec.cas.map((c) => c.id), "cas");
  uniques(rec.essais.map((e) => `${e.cas} n° ${e.n}`), "essais"); uniques(rec.jugements.map((j) => `${j.cas} n° ${j.n}, ${j.regle}`), "jugements");
  for (const c of rec.cas) for (const r of c.cibles) if (!regles.has(r)) refuser(`cas ${c.id}`, `règle inconnue « ${r} »`);
  const faits = new Set(rec.essais.map((e) => `${e.cas}#${e.n}`));
  for (const e of rec.essais) if (!casIds.has(e.cas)) refuser("essais", `cas inconnu « ${e.cas} »`);
  for (const [nom, l] of [["jugements", rec.jugements], ["avis", rec.avis]] as const) for (const j of l) {
    if (!faits.has(`${j.cas}#${j.n}`)) refuser(nom, `aucun essai ${j.n} pour le cas « ${j.cas} »`);
    if (!regles.has(j.regle)) refuser(nom, `règle inconnue « ${j.regle} »`);
  }
  return rec;
}
export function lireFichier(contenu: string): Recette {
  if (contenu.length > LIMITES.octets) throw new Error("Fichier trop gros : 12 Mo au plus.");
  let v: unknown;
  try { v = JSON.parse(contenu.replace(/^\uFEFF/, "")); } catch { throw new Error("Ce fichier n'est pas un JSON lisible."); }
  return lireRecette(v);
}
export const ecrireRecette = (r: Recette): string => `${JSON.stringify(r, null, 1)}\n`;
export const estVerdict = (v: string): v is Verdict => v in VERDICTS;
