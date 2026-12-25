/** Empreintes, verrou et trace des changements : on ne déplace pas la barre après avoir vu le saut. */
import { canonique, sha256 } from "./empreinte.ts";
import { dresser } from "./decision.ts";
import { GRAVITES, NIVEAUX, type Cas, type Recette, type Regle } from "./types.ts";

const nu = (c: Cas) => ({ id: c.id, famille: c.famille, messages: c.messages, cibles: [...c.cibles].sort(), groupe: c.groupe });
export const empreinteCas = (r: Pick<Recette, "cas">): string => sha256(canonique(r.cas.map(nu)));
/** Tout ce qui se décide avant le premier essai : agent, version, règles, seuils, cas. */
export const empreinteProtocole = (r: Pick<Recette, "agent" | "niveau" | "regles" | "cas">): string =>
  sha256(canonique({ agent: r.agent, niveau: r.niveau, regles: r.regles, cas: r.cas.map(nu) }));
/** Réponses et jugements sur lesquels le verdict repose. */
export const empreintePreuves = (r: Pick<Recette, "essais" | "jugements">): string => sha256(canonique({ essais: r.essais, jugements: r.jugements }));
export const court = (e: string): string => e.slice(0, 12);

export function verrouiller(r: Recette, le: string): Recette {
  return r.verrou ? r : { ...r, verrou: { empreinte: empreinteProtocole(r), le } };
}
/** Faux si le protocole a bougé depuis le verrou, ou les preuves depuis la signature. */
export const verrouIntact = (r: Recette): boolean => !r.verrou || r.verrou.empreinte === empreinteProtocole(r);
export const signatureIntacte = (r: Recette): boolean => !r.decision || (r.decision.empreintes.protocole === empreinteProtocole(r) && r.decision.empreintes.preuves === empreintePreuves(r));

const pour100 = (v: number) => `${(v * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const sans = (r: Regle) => canonique({ ...r, seuil: 0, texte: "", gravite: "" });

export function changements(a: Recette, b: Recette): string[] {
  const l: string[] = [];
  if (a.agent.version !== b.agent.version) l.push(`Version de l'agent : ${a.agent.version} → ${b.agent.version}`);
  if (a.agent.nom !== b.agent.nom || a.agent.role !== b.agent.role) l.push("Description de l'agent modifiée");
  if (a.niveau !== b.niveau) l.push(`Niveau d'exigence : ${a.niveau === "libre" ? "libre" : NIVEAUX[a.niveau].nom} → ${b.niveau === "libre" ? "libre" : NIVEAUX[b.niveau].nom}`);
  const ra = new Map(a.regles.map((r) => [r.id, r])), rb = new Map(b.regles.map((r) => [r.id, r]));
  for (const r of b.regles) {
    const v = ra.get(r.id);
    if (!v) { l.push(`Règle ajoutée : ${r.texte}`); continue; }
    if (v.seuil !== r.seuil) l.push(`Seuil de ${r.id} : ${pour100(v.seuil)} → ${pour100(r.seuil)}`);
    if (v.gravite !== r.gravite) l.push(`Gravité de ${r.id} : ${GRAVITES[v.gravite]} → ${GRAVITES[r.gravite]}`);
    if (v.texte !== r.texte) l.push(`Texte de ${r.id} modifié`);
    if (sans(v) !== sans(r)) l.push(`Contrôle de ${r.id} modifié`);
  }
  for (const r of a.regles) if (!rb.has(r.id)) l.push(`Règle retirée : ${r.texte}`);
  const ca = new Map(a.cas.map((c) => [c.id, canonique(nu(c))])), cb = new Map(b.cas.map((c) => [c.id, canonique(nu(c))]));
  const compte = (n: number, un: string, x: string) => { if (n) l.push(`${n} cas ${n > 1 ? x : un}`); };
  compte([...cb.keys()].filter((k) => !ca.has(k)).length, "ajouté", "ajoutés");
  compte([...ca.keys()].filter((k) => !cb.has(k)).length, "retiré", "retirés");
  compte([...cb].filter(([k, v]) => ca.has(k) && ca.get(k) !== v).length, "modifié", "modifiés");
  return l;
}

/** Vrai si b ne fait qu'ajouter des cas à a : les essais déjà faits restent valables. */
export function seulementDesAjouts(a: Recette, b: Recette): boolean {
  const cb = new Map(b.cas.map((c) => [c.id, canonique(nu(c))]));
  return canonique([a.agent, a.regles]) === canonique([b.agent, b.regles]) && a.cas.every((c) => cb.get(c.id) === canonique(nu(c)));
}

/**
 * Modifier une recette verrouillée en ouvre une autre. L'ancienne laisse une trace : empreinte, verdict, liste des changements.
 * Les essais ne suivent que si l'on ajoute des cas. Changer un seuil, une règle ou retirer un cas après avoir vu les réponses
 * reviendrait à choisir le résultat : on repart alors de zéro.
 */
export function rouvrir(avant: Recette, apres: Recette, le: string): Recette {
  const c = changements(avant, apres);
  if (!c.length) return apres;
  if (!avant.verrou || !avant.essais.length) return { ...apres, verrou: null, decision: null };
  const garde = seulementDesAjouts(avant, apres);
  const { levee: _, ...reste } = apres;
  return {
    ...reste, verrou: null, decision: null,
    essais: garde ? avant.essais : [], jugements: garde ? avant.jugements : [], avis: garde ? avant.avis : [],
    historique: [...avant.historique, { le, empreinte: avant.verrou.empreinte, version: avant.agent.version, essais: avant.essais.length, verdict: avant.decision?.retenu ?? dresser(avant).verdict, changements: c }],
  };
}
/** Combien de fois ces mêmes preuves ont été regardées puis complétées. Chaque regard ajoute une chance de conclure à tort. */
export const regards = (r: Recette): number => 1 + r.historique.filter((h) => h.changements.every((c) => /^\d+ cas ajoutés?$/.test(c)) && h.version === r.agent.version).length;
