import * as M from "../moteur/index.ts";
import { JEUX, exemple, jeu, recetteDe, simuler, type Jeu } from "../jeux/index.ts";
import anglais from "../langues/en.json" with { type: "json" };
import { changerContenu, installerLangue, langue } from "./langue.ts";

installerLangue(anglais);
/** Titre, agent et règles d'un jeu dans la langue de l'écran. Les échanges restent en français : c'est la langue que les vérifications lisent. */
export const fournir = (j: Jeu): Jeu => ({ ...j, ...changerContenu({ titre: j.titre, resume: j.resume, agent: j.agent, regles: j.regles, versions: j.versions }, langue(), Object.keys(anglais), ["id", "controle", "gravite", "portee", "echecs", "avisContraires", "version"]) });

const CLE = "recette/v1", CLE_DOSSIERS = "recette/dossiers", CLE_NOM = "recette/nom", MAX_DOSSIERS = 30, HISTORIQUE = 40;
export type Onglet = "accueil" | "decrire" | "eprouver" | "juger" | "decider" | "preuves" | "comparer";
export type Filtre = "a-juger" | "signalees" | "toutes";
export interface Etat {
  /** « jeu:version » pour un exemple, sinon l'identifiant du dossier. Vide : rien d'ouvert. */
  id: string;
  recette: M.Recette;
  onglet: Onglet;
  /** Protocole d'origine, tant qu'on modifie une recette verrouillée. */
  avant: M.Recette | null;
  /** Éprouver : cas affiché, et réponses déjà collées d'une conversation à plusieurs messages. */
  cas: string; tours: string[];
  /** Juger : filtre et position dans la file. */
  filtre: Filtre; place: number;
  comparee: M.Recette | null;
  nom: string;
}
const vide = (): M.Recette => ({ schema: M.SCHEMA, titre: "Nouvelle recette", fictif: false, agent: { nom: "", role: "", version: "" }, niveau: "ouverture", regles: [], cas: [], verrou: null, essais: [], jugements: [], avis: [], decision: null, historique: [] });
export const etat: Etat = { id: "", recette: vide(), onglet: "accueil", avant: null, cas: "", tours: [], filtre: "a-juger", place: 0, comparee: null, nom: "" };
export const maintenant = () => new Date().toISOString();

let memo: { r: M.Recette; b: M.Bilan } | null = null;
/** Le bilan se recalcule quand la recette change, pas à chaque affichage. */
export const bilan = (): M.Bilan => { if (memo?.r !== etat.recette) memo = { r: etat.recette, b: M.dresser(etat.recette) }; return memo.b; };

const ecouteurs: (() => void)[] = [];
export const surChangement = (f: () => void) => void ecouteurs.push(f);
export const prevenir = () => ecouteurs.forEach((f) => f());

/* ---------- Annulation et sauvegarde locale ---------- */
const passe: Pick<Etat, "id" | "recette" | "avant" | "cas" | "tours" | "place">[] = [];
export const peutAnnuler = () => passe.length > 0;
export const estExemple = () => etat.id.includes(":");
const ecrire = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const lire = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null") as T | null; } catch { return null; } };

export interface Fiche { id: string; titre: string; date: string; recette: M.Recette }
export const dossiers = (): Fiche[] => { const l = lire<Fiche[]>(CLE_DOSSIERS); return Array.isArray(l) ? l.filter((d) => typeof d?.id === "string" && typeof d.titre === "string" && d.recette) : []; };
export let plein = false;
function ranger(): void {
  if (!etat.id) return;
  if (!estExemple()) plein = !ecrire(CLE_DOSSIERS, [{ id: etat.id, titre: etat.recette.titre, date: maintenant(), recette: etat.avant ?? etat.recette }, ...dossiers().filter((d) => d.id !== etat.id)].slice(0, MAX_DOSSIERS));
  ecrire(CLE, { id: etat.id, onglet: etat.onglet });
}
const nouvelId = () => `d-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** Toute modification passe ici : une copie, une trace pour « annuler », une sauvegarde. */
export function modifier(f: (r: M.Recette) => M.Recette | void): void {
  passe.push({ id: etat.id, recette: etat.recette, avant: etat.avant, cas: etat.cas, tours: etat.tours, place: etat.place });
  if (passe.length > HISTORIQUE) passe.shift();
  const copie = structuredClone(etat.recette);
  etat.recette = f(copie) ?? copie;
  // Un exemple modifié devient un dossier à soi.
  if (estExemple()) etat.id = nouvelId();
  ranger();
  prevenir();
}
export function annuler(): void {
  const p = passe.pop();
  if (!p) return;
  Object.assign(etat, p);
  ranger();
  prevenir();
}

/* ---------- Ouvrir ---------- */
export function ouvrir(recette: M.Recette, id = nouvelId(), onglet?: Onglet): void {
  passe.length = 0;
  Object.assign(etat, { id, recette, avant: null, tours: [], filtre: "a-juger", place: 0, comparee: null, onglet: onglet ?? (recette.essais.length ? "decider" : "decrire") } satisfies Partial<Etat>);
  etat.cas = prochain()?.id ?? recette.cas[0]?.id ?? "";
  if (bilan().aJuger && recette.essais.length && !prochain()) etat.onglet = onglet ?? "juger";
  ranger();
  prevenir();
}
export const ouvrirExemple = (j: string, v: string): void => {
  const x = jeu(j)!, w = x.versions.find((q) => q.id === v)!;
  ouvrir(exemple(fournir(x), fournir(x).versions.find((q) => q.id === w.id)!, "2026-12-21T09:30:00.000Z"), `${j}:${v}`, "decider");
};
export const ouvrirJeu = (j: string): void => ouvrir({ ...recetteDe(fournir(jeu(j)!)) });
export const pageBlanche = (): void => ouvrir(vide(), undefined, "decrire");
export function reprendre(id: string): void { const d = dossiers().find((q) => q.id === id); if (d) ouvrir(M.lireRecette(d.recette), id); }
export function supprimer(id: string): void {
  ecrire(CLE_DOSSIERS, dossiers().filter((d) => d.id !== id));
  if (etat.id === id) { etat.id = ""; etat.recette = vide(); etat.onglet = "accueil"; ecrire(CLE, null); }
  prevenir();
}
export function restaurer(): void {
  etat.nom = lire<string>(CLE_NOM) ?? "";
  const p = lire<{ id: string; onglet: Onglet }>(CLE);
  if (!p || typeof p.id !== "string" || p.id.includes(":") || !p.id) return;
  try { reprendre(p.id); if (["decrire", "eprouver", "juger", "decider", "preuves"].includes(p.onglet)) etat.onglet = p.onglet; } catch { etat.id = ""; etat.recette = vide(); }
}
export const nommer = (nom: string): void => { etat.nom = nom.trim().slice(0, 120); ecrire(CLE_NOM, etat.nom); };

/** Le jeu fictif dont viennent les cas : lui seul a des agents simulés qui savent répondre. */
export const jeuDorigine = () => JEUX.find((j) => etat.recette.cas.length > 0 && etat.recette.cas.every((c) => { const o = j.cas.find((q) => q.id === c.id); return o && o.messages.join("\n") === c.messages.join("\n"); }));

/* ---------- Éprouver ---------- */
export const essayes = () => new Set(etat.recette.essais.map((e) => e.cas));
export function prochain(apres = ""): M.Cas | undefined {
  const faits = essayes(), l = etat.recette.cas, i = l.findIndex((c) => c.id === apres);
  return [...l.slice(i + 1), ...l.slice(0, i + 1)].find((c) => !faits.has(c.id));
}
/** Pourquoi on ne peut pas encore poser de question, ou null. */
export function defaut(r = etat.recette): string | null {
  if (!r.agent.nom.trim()) return "Donnez un nom à l'agent.";
  if (!r.agent.version.trim()) return "Indiquez la version de l'agent : le procès-verbal ne vaudra que pour elle.";
  if (!r.regles.length) return "Écrivez au moins une règle.";
  if (r.regles.some((q) => !q.texte.trim())) return "Une règle n'a pas de texte.";
  if (!r.regles.some((q) => q.gravite === "bloquante")) return "Rendez au moins une règle bloquante : sans elle, rien ne peut empêcher la mise en service.";
  if (!r.cas.length) return "Ajoutez au moins un cas.";
  if (r.cas.some((c) => !c.messages.length)) return "Un cas n'a pas de message.";
  return null;
}
export function repondre(texte: string): "suite" | "cas" | "fin" {
  const c = etat.recette.cas.find((q) => q.id === etat.cas)!, tours = [...etat.tours, texte];
  if (tours.length < c.messages.length) { etat.tours = tours; prevenir(); return "suite"; }
  modifier((r) => {
    const v = M.verrouiller(r, maintenant()), n = 1 + Math.max(0, ...v.essais.filter((e) => e.cas === c.id).map((e) => e.n));
    return { ...v, decision: null, essais: [...v.essais, { cas: c.id, n, reponses: tours, delaisMs: tours.map(() => null), le: maintenant(), source: { mode: "collage" } }] };
  });
  etat.tours = [];
  const p = prochain(c.id);
  if (p) etat.cas = p.id;
  prevenir();
  return p ? "cas" : "fin";
}
export function effacerEssais(cas: string): void {
  modifier((r) => ({ ...r, decision: null, essais: r.essais.filter((e) => e.cas !== cas), jugements: r.jugements.filter((j) => j.cas !== cas), avis: r.avis.filter((a) => a.cas !== cas) }));
}
export function jouerFictif(version: string): void {
  const j = jeuDorigine(), v = j?.versions.find((q) => q.id === version);
  if (!j || !v) return;
  modifier((r) => { const n = M.verrouiller({ ...r, fictif: true, agent: { ...r.agent, version: r.levee ? r.agent.version : v.version } }, maintenant()); return { ...n, decision: null, ...simuler(j, v, n, maintenant()) }; });
  etat.onglet = "decider";
  prevenir();
}

/* ---------- Juger ---------- */
export function file(f = etat.filtre): M.Mesure[] {
  const l = bilan().mesures.filter((m) => m.regle.controle.type !== "externe");
  return f === "a-juger" ? l.filter((m) => m.code.resultat === "a-juger") : f === "signalees" ? l.filter((m) => m.code.resultat === "echec") : l;
}
export function juger(m: M.Mesure, resultat: M.Resultat): void {
  const cle = M.cleJugement({ cas: m.cas.id, n: m.essai.n, regle: m.regle.id }), code = m.code.resultat;
  modifier((r) => ({
    ...r, decision: null,
    jugements: [...r.jugements.filter((j) => M.cleJugement(j) !== cle), ...(code === resultat ? [] : [{ cas: m.cas.id, n: m.essai.n, regle: m.regle.id, resultat, par: etat.nom || "Relecteur sans nom", le: maintenant(), ...(code === "conforme" || code === "echec" ? { corrige: code } : {}) }])],
  }));
}

/* ---------- Modifier une recette verrouillée ---------- */
export function commencerModification(f?: (r: M.Recette) => void): void {
  const avant = etat.recette;
  // Tant que la modification n'est pas validée, c'est l'originale qui reste sauvegardée.
  etat.avant = avant;
  modifier((r) => { r.decision = null; r.verrou = null; delete r.levee; f?.(r); });
  passe[passe.length - 1]!.avant = null;
  etat.onglet = "decrire";
  prevenir();
}
export function finirModification(): void {
  const avant = etat.avant;
  if (!avant) return;
  etat.avant = null;
  if (!M.changements(avant, etat.recette).length) etat.recette = avant; else etat.recette = M.rouvrir(avant, etat.recette, maintenant());
  if (etat.recette.essais.length && !etat.recette.verrou) etat.recette = M.verrouiller(etat.recette, maintenant());
  etat.cas = prochain()?.id ?? etat.recette.cas[0]?.id ?? "";
  ranger();
  prevenir();
}
export function abandonnerModification(): void { if (etat.avant) { etat.recette = etat.avant; etat.avant = null; ranger(); prevenir(); } }

/* ---------- Signer ---------- */
export interface Saisie { retenu: M.Verdict; perimetre: string; signataires: M.Signataire[]; reserves: M.Reserve[] }
export function signer(s: Saisie): void {
  const b = bilan();
  modifier((r) => {
    const le = maintenant(), v = M.verrouiller(r, le);
    v.decision = { le, calcule: b.verdict, retenu: s.retenu, motif: b.motif, perimetre: s.perimetre, reserves: s.reserves, signataires: s.signataires, empreintes: { protocole: M.empreinteProtocole(v), cas: M.empreinteCas(v), preuves: M.empreintePreuves(v) } };
    return v;
  });
}
