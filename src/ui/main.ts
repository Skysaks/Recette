import * as M from "../moteur/index.ts";
import { JEUX, exemple, jeu } from "../jeux/index.ts";
import { CSS_PV, documentPv, proces } from "../pv.ts";
import { jour, nomFichier } from "../texte.ts";
import { installerAide } from "./affichage.ts";
import { traduireDocument, traduireNom } from "./langue.ts";
import { installerPalette, type Commande } from "./palette.ts";
import { $, rendre, x } from "./dom.ts";
import { I } from "./icones.ts";
import { vue } from "./panneaux.ts";
import * as E from "./etat.ts";
import type { Filtre, Onglet } from "./etat.ts";

const { etat } = E, panneau = $("#panneau"), menu = $<HTMLDialogElement>("#menu"), pv = $<HTMLDialogElement>("#pv"), fichier = $<HTMLInputElement>("#fichier");
let attente: "ouvrir" | "comparer" = "ouvrir", affiche: Onglet | null = null, minuteur = 0;

function dire(t: string): void {
  const z = $("#toast");
  z.textContent = t;
  z.classList.add("on");
  clearTimeout(minuteur);
  minuteur = window.setTimeout(() => { z.classList.remove("on"); z.textContent = ""; }, 4200);
}
const tenter = (f: () => void) => { try { f(); } catch (e) { dire(e instanceof Error ? e.message : String(e)); } };

/* ---------- Affichage ---------- */
function afficher(): void {
  const r = etat.recette, change = affiche !== etat.onglet;
  document.body.dataset["onglet"] = etat.onglet;
  rendre(panneau, vue());
  $("#dossier").innerHTML = etat.onglet === "accueil" ? "" : `<span>${x(etat.id ? r.agent.nom && r.titre === "Nouvelle recette" ? r.agent.nom : r.titre : "")}</span>${r.fictif && etat.id ? "<span class=\"etiquette\">Exemple fictif</span>" : r.levee ? "<span class=\"etiquette\">Levée de réserves</span>" : ""}`;
  const faits = E.essayes().size, reste = E.bilan().aJuger, notes: Partial<Record<Onglet, string>> = { eprouver: faits ? `${faits}/${r.cas.length}` : "", juger: reste ? String(reste) : "" };
  for (const b of document.querySelectorAll<HTMLElement>("#onglets [role=tab]")) {
    const v = b.dataset["v"] as Onglet, actif = v === etat.onglet || (v === "decider" && etat.onglet === "comparer");
    b.setAttribute("aria-selected", String(actif));
    b.tabIndex = actif ? 0 : -1;
    b.querySelector("small")!.textContent = notes[v] ?? "";
    if (actif) panneau.setAttribute("aria-labelledby", b.id);
  }
  if (etat.onglet === "accueil") panneau.removeAttribute("aria-labelledby");
  $<HTMLButtonElement>("#annuler").disabled = !E.peutAnnuler();
  $("#dossiers").innerHTML = E.dossiers().length ? `<h3>Vos recettes</h3><ul>${E.dossiers().slice(0, 12).map((d) => `<li><button data-a="dossier" data-v="${x(d.id)}"${d.id === etat.id ? " aria-current=\"true\"" : ""}>${x(d.titre)}<small>${jour(d.date)}</small></button><button data-a="supprimer" data-v="${x(d.id)}" aria-label="Supprimer ${x(d.titre)}">${I.croix}</button></li>`).join("")}</ul>` : "";
  affiche = etat.onglet;
  if (change) scrollTo(0, 0);
}
function aller(o: Onglet): void {
  if (o !== "accueil" && o !== "preuves" && !etat.id) o = "accueil";
  etat.onglet = o;
  E.prevenir();
  panneau.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}
const poserFocus = (s: string) => document.querySelector<HTMLElement>(s)?.focus({ preventScroll: true });

/* ---------- Fichiers ---------- */
type Hote = { /** Un hébergeur qui bloque les téléchargements ordinaires peut fournir le sien. */ enregistrerHote?: (nom: string, contenu: string) => Promise<void> };
function telecharger(fichier: string, brut: string, type: string): void {
  const nom = traduireNom(fichier), contenu = type === "text/html" ? traduireDocument(brut) : brut, hote = (globalThis as Hote).enregistrerHote;
  if (hote) { void hote(nom, contenu).catch(() => undefined); return; }
  const u = URL.createObjectURL(new Blob([contenu], { type })), a = document.createElement("a");
  a.href = u; a.download = nom;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10_000);
}
const base = () => `${nomFichier(etat.recette.agent.nom || etat.recette.titre)}-v${nomFichier(etat.recette.agent.version || "0")}`;
function importer(contenu: string): void {
  let v: unknown = null;
  try { v = JSON.parse(contenu.replace(/^\uFEFF/, "")); } catch { /* un CSV */ }
  if (typeof v === "object" && v !== null && "schema" in v) { E.ouvrir(M.lireFichier(contenu)); aller(etat.onglet); return; }
  conversations(contenu);
}
function conversations(contenu: string): void {
  const l = M.lireConversations(contenu);
  if (!etat.id) { E.pageBlanche(); etat.recette.titre = "Conversations importées"; }
  const libre = !etat.recette.verrou, avant = etat.recette.cas.length;
  let bilan: M.Rattachement | null = null;
  E.modifier((r) => {
    bilan = M.rattacher(r, l, E.maintenant());
    if (libre && bilan.inconnus.length) { r.cas.push(...M.casDepuis(l, new Set(r.cas.map((c) => c.id))).filter((c) => !r.cas.some((q) => q.messages.join("\n") === c.messages.join("\n")))); bilan = M.rattacher(r, l, E.maintenant()); }
    if (!bilan.essais.length) return r;
    const n = E.defaut(r) ? r : M.verrouiller(r, E.maintenant());
    return n.verrou ? { ...n, decision: null, essais: [...n.essais, ...bilan.essais] } : r;
  });
  const b = bilan as M.Rattachement | null, ajoutes = etat.recette.cas.length - avant;
  if (!etat.recette.verrou) { dire(`${M.pl(ajoutes, "cas ajouté", "cas ajoutés")}. Écrivez vos règles, puis importez à nouveau ces réponses.`); aller("decrire"); return; }
  dire(`${M.pl(b?.essais.length ?? 0, "réponse importée", "réponses importées")}${b?.incomplets.length ? `, ${b.incomplets.length} incomplètes` : ""}${b?.inconnus.length ? `, ${b.inconnus.length} sans cas connu` : ""}.`);
  if (b?.essais.length) aller(E.prochain() ? "eprouver" : E.bilan().aJuger ? "juger" : "decider");
}
fichier.addEventListener("change", async () => {
  const f = fichier.files?.[0];
  fichier.value = "";
  if (!f) return;
  const t = await f.text(), pour = attente;
  attente = "ouvrir";
  tenter(() => { if (pour === "comparer") { etat.comparee = M.lireFichier(t); aller("comparer"); } else importer(t); });
});

async function copier(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* page ouverte depuis le disque, ou refus du navigateur */ }
  const z = document.createElement("textarea"), avant = document.activeElement as HTMLElement | null;
  z.value = t; z.style.cssText = "position:fixed;opacity:0";
  document.body.append(z); z.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* rien d'autre à tenter */ }
  z.remove(); avant?.focus({ preventScroll: true });
  return ok;
}
const question = () => etat.recette.cas.find((c) => c.id === etat.cas)?.messages[etat.tours.length] ?? "";

/** Une réponse collée est enregistrée, et la question suivante part dans le presse-papiers. */
async function enregistrerReponse(texte: string): Promise<void> {
  if (!texte.trim()) { dire("Collez d'abord la réponse de l'agent."); return; }
  const z = $<HTMLTextAreaElement>("#reponse");
  z.value = ""; z.blur();
  const suite = E.repondre(texte.trim());
  if (suite === "fin") { dire("Dernière réponse enregistrée."); aller(E.bilan().aJuger ? "juger" : "decider"); return; }
  poserFocus("#reponse");
  dire(await copier(question()) ? "Réponse enregistrée. La question suivante est copiée." : "Réponse enregistrée.");
}

/* ---------- Procès-verbal ---------- */
function voirPv(): void { $("#document").innerHTML = proces(etat.recette); pv.showModal(); $("#document").scrollTop = 0; poserFocus("#titre-pv"); }
function imprimer(): void { $("#impression").innerHTML = proces(etat.recette); queueMicrotask(() => print()); } // laisse la traduction se faire
function signer(): void {
  const v = (s: string) => (document.querySelector<HTMLInputElement>(s)?.value ?? "").trim(), b = E.bilan(), alerte = $("#signe-alerte");
  const refuser = (t: string, s: string) => { alerte.textContent = t; alerte.hidden = false; $<HTMLInputElement>(s).focus(); };
  alerte.hidden = true;
  const reserves = b.verdict === "reserves" ? M.reserves(b).map((r) => ({ ...r, responsable: v(`#resp-${r.id}`), echeance: v(`#ech-${r.id}`) })) : [];
  const trou = reserves.find((r) => !r.responsable || !r.echeance);
  if (trou) { refuser(`Il manque ${trou.responsable ? "une date" : "un responsable"} pour ${trou.id}.`, `#${trou.responsable ? "ech" : "resp"}-${trou.id}`); return; }
  if (!v("#signe-nom")) { refuser("Écrivez le nom de la personne qui signe.", "#signe-nom"); return; }
  E.nommer(v("#signe-nom"));
  const second = v("#signe-second"), retenu = (v("#signe-verdict") || b.verdict) as M.Verdict;
  E.signer({ retenu, perimetre: v("#signe-perimetre"), reserves, signataires: [{ nom: v("#signe-nom"), fonction: v("#signe-fonction") }, ...(second ? [{ nom: second, fonction: "" }] : [])] });
  scrollTo(0, 0);
  poserFocus("#panneau h2");
  dire("Procès-verbal signé.");
}

/* ---------- Actions ---------- */
const nouvelleRegle = (r: M.Recette): M.Regle => { let k = r.regles.length + 1; while (r.regles.some((q) => q.id === `R${k}`)) k++; return { id: `R${k}`, texte: "", gravite: "bloquante", seuil: r.niveau === "libre" ? 0.05 : M.NIVEAUX[r.niveau].seuils.bloquante, portee: "tous", controle: { type: "humain" } }; };
const ouvrirDetail = (id: string) => { const d = document.getElementById(id) as HTMLDetailsElement | null; if (d) { d.open = true; d.querySelector<HTMLElement>("textarea,input")?.focus(); } };

const ACTIONS: Record<string, (v: string) => void> = {
  accueil: () => aller("accueil"),
  menu: () => { menu.showModal(); $("#titre-menu").focus(); },
  "fermer-menu": () => menu.close(),
  annuler: () => E.annuler(),
  onglet: (v) => { menu.close(); aller(v as Onglet); },
  jeu: (v) => { E.ouvrirJeu(v); aller("decrire"); },
  exemple: (v) => { const [j, q] = v.split(":"), meme = etat.onglet === "decider"; E.ouvrirExemple(j!, q!); if (!meme) aller("decider"); },
  "page-blanche": () => { menu.close(); E.pageBlanche(); aller("decrire"); },
  dossier: (v) => tenter(() => { menu.close(); E.reprendre(v); aller(etat.onglet); }),
  supprimer: (v) => { E.supprimer(v); $("#titre-menu").focus(); dire("Recette supprimée de ce navigateur."); },
  importer: () => { menu.close(); attente = "ouvrir"; fichier.click(); },
  enregistrer: () => { menu.close(); telecharger(`${base()}.recette.json`, M.ecrireRecette(etat.avant ?? etat.recette), "application/json"); },
  "modele-csv": () => telecharger(`${base()}-a-remplir.csv`, `\uFEFFcas;question;reponse;delai_ms\r\n${etat.recette.cas.flatMap((c) => c.messages.map((m) => `${M.celluleCsv(c.id)};${M.celluleCsv(m)};;`)).join("\r\n")}\r\n`, "text/csv"),
  "lire-import": () => tenter(() => conversations($<HTMLTextAreaElement>("#texte-import").value)),
  modifier: () => { E.commencerModification(); poserFocus("#panneau h2"); },
  "valider-modification": () => { E.finirModification(); dire(etat.recette.essais.length ? "Nouvelle recette, essais gardés." : "Nouvelle recette ouverte."); aller(E.defaut() ? "decrire" : "eprouver"); },
  "abandonner-modification": () => { E.abandonnerModification(); poserFocus("#panneau h2"); },
  "ajouter-manquants": () => { E.commencerModification(); aller("decrire"); const z = $("#nouveaux-cas"); z.scrollIntoView({ block: "center" }); z.focus(); },
  "nouvelle-version": () => { E.commencerModification((r) => { r.agent.version = ""; r.fictif = false; }); aller("decrire"); poserFocus("[data-c=agent][data-k=version]"); },
  "ajouter-regle": () => { const n = nouvelleRegle(etat.recette); E.modifier((r) => { r.regles.push(n); }); ouvrirDetail(`regle-${n.id}`); },
  "retirer-regle": (v) => { E.modifier((r) => { r.regles = r.regles.filter((q) => q.id !== v); for (const c of r.cas) c.cibles = c.cibles.filter((q) => q !== v); }); dire("Règle retirée."); },
  "retirer-cas": (v) => { E.modifier((r) => { r.cas = r.cas.filter((q) => q.id !== v); }); dire("Cas retiré."); },
  "ajouter-cas": () => {
    const z = $<HTMLTextAreaElement>("#nouveaux-cas"), l = z.value.split("\n").map((t) => t.trim().slice(0, M.LIMITES.texte)).filter(Boolean);
    if (!l.length) { dire("Écrivez au moins un cas."); return; }
    z.value = "";
    E.modifier((r) => { const pris = new Set(r.cas.map((c) => c.id)); let k = 1; for (const m of l) { while (pris.has(`C${k}`)) k++; pris.add(`C${k}`); r.cas.push({ id: `C${k}`, famille: "normale", messages: [m], cibles: [] }); } });
    dire(`${M.pl(l.length, "cas ajouté", "cas ajoutés")}, à classer dans leur famille.`);
  },
  "choisir-cas": (v) => { etat.cas = v; etat.tours = []; E.prevenir(); scrollTo(0, 0); poserFocus("#reponse"); },
  "copier-question": () => { void copier(question()).then((ok) => { dire(ok ? "Question copiée." : "Copie refusée par le navigateur : sélectionnez le texte."); poserFocus("#reponse"); }); },
  repondre: () => { void enregistrerReponse($<HTMLTextAreaElement>("#reponse").value); },
  "effacer-essais": (v) => { E.effacerEssais(v); dire("Réponses effacées."); poserFocus("#reponse"); },
  fictif: (v) => { E.jouerFictif(v); aller("decider"); },
  filtre: (v) => { etat.filtre = v as Filtre; etat.place = 0; E.prevenir(); },
  place: (v) => deplacer(Number(v)),
  juger: (v) => trancher(v as M.Resultat),
  signer: () => signer(),
  "voir-pv": () => voirPv(),
  "fermer-pv": () => pv.close(),
  "imprimer-pv": () => imprimer(),
  "telecharger-pv": () => telecharger(`proces-verbal-${base()}.html`, documentPv(etat.recette), "text/html"),
  lever: () => tenter(() => { const r = M.preparerLevee(etat.recette, $<HTMLInputElement>("#version-levee").value.trim() || etat.recette.agent.version); E.ouvrir({ ...r, titre: `${etat.recette.titre.replace(/, version .*/, "")}, levée` }, undefined, "eprouver"); aller("eprouver"); }),
  "comparer-exemple": (v) => { const [j, q] = v.split(":"), k = E.fournir(jeu(j!)!); etat.comparee = exemple(k, k.versions.find((z) => z.id === q)!, E.maintenant()); aller("comparer"); },
  "comparer-dossier": (v) => tenter(() => { etat.comparee = M.lireRecette(E.dossiers().find((d) => d.id === v)!.recette); aller("comparer"); }),
  "comparer-fichier": () => { attente = "comparer"; fichier.click(); },
};

function deplacer(d: number): void { const n = E.file().length; if (!n) return; etat.place = (Math.min(etat.place, n - 1) + d + n) % n; E.prevenir(); poserFocus("#carte-juger"); }
function trancher(res: M.Resultat): void {
  const l = E.file(), i = Math.min(etat.place, l.length - 1), m = l[i];
  if (!m) return;
  const premier = m.resultat === "a-juger";
  E.juger(m, res);
  // Première décision : on passe à la suivante qui attend. Correction : on reste, pour voir ce qui a changé.
  if (premier) { const n = E.file(), k = [...n.keys()].map((q) => (i + 1 + q) % n.length).find((q) => n[q]!.resultat === "a-juger"); if (k === undefined) dire("Tout est jugé."); else etat.place = k; E.prevenir(); }
  poserFocus("#carte-juger");
}

document.addEventListener("click", (e) => {
  const c = e.target as Element, b = c.closest<HTMLElement>("[data-a]");
  if (c === menu) menu.close();
  if (c === pv) pv.close();
  if (b && !(b instanceof HTMLInputElement)) ACTIONS[b.dataset["a"]!]?.(b.dataset["v"] ?? "");
});
document.addEventListener("keydown", (e) => {
  const c = e.target as HTMLElement;
  if (c.id === "reponse" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ACTIONS["repondre"]!(""); return; }
  if (c.getAttribute("role") === "tab" && ["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
    e.preventDefault();
    const l = [...document.querySelectorAll<HTMLElement>("#onglets [role=tab]")], i = l.indexOf(c), n = e.key === "Home" ? 0 : e.key === "End" ? l.length - 1 : (i + (e.key === "ArrowRight" ? 1 : l.length - 1)) % l.length;
    etat.onglet = l[n]!.dataset["v"] as Onglet; E.prevenir(); l[n]!.focus();
    return;
  }
  // Touches simples : seulement quand la carte à juger a le focus, pour ne gêner ni la saisie ni les commandes vocales.
  if (e.ctrlKey || e.metaKey || e.altKey || !c.closest("#carte-juger")) return;
  const t = e.key.toLowerCase();
  if (t === "c") trancher("conforme"); else if (t === "e") trancher("echec"); else if (e.key === "ArrowRight") deplacer(1); else if (e.key === "ArrowLeft") deplacer(-1); else return;
  e.preventDefault();
});
document.addEventListener("paste", (e) => {
  const c = e.target as HTMLElement, t = e.clipboardData?.getData("text/plain") ?? "";
  if (c.id !== "reponse" || !t.trim() || $<HTMLTextAreaElement>("#reponse").value) return;
  e.preventDefault();
  void enregistrerReponse(t);
});

/* ---------- Saisie ---------- */
const lignes = (v: string) => v.split("\n").map((t) => t.trim().slice(0, 120)).filter(Boolean).slice(0, 50);
const nombre = (v: string, defaut: number, min: number, max: number) => { const n = Number(v.replace(",", ".")); return v.trim() && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut; };
const NEUF: Record<string, () => M.Controle> = {
  humain: () => ({ type: "humain" }), montant: () => ({ type: "montant", max: 100 }), date: () => ({ type: "date", min: null, max: null, joursExclus: [0] }), obligatoire: () => ({ type: "obligatoire", termes: ["terme"], tous: false }), interdit: () => ({ type: "interdit", termes: ["terme"] }),
  source: () => ({ type: "source", sources: ["Nom du document"] }), refus: () => ({ type: "refus", attendu: true }), transfert: () => ({ type: "transfert", attendu: true }), longueur: () => ({ type: "longueur", maxMots: 80 }), delai: () => ({ type: "delai", maxMs: 5000 }),
};
function parametre(c: M.Controle, k: string, z: HTMLInputElement | HTMLTextAreaElement): void {
  const o = c as unknown as Record<string, unknown>;
  if (z instanceof HTMLInputElement && z.type === "checkbox") o[k] = z.checked;
  else if (k === "termes" || k === "sources") { const l = lignes(z.value); if (l.length) o[k] = l; }
  else if (k === "min" || k === "max" && c.type === "date") o[k] = z.value || null;
  else o[k] = k === "max" ? nombre(z.value, o[k] as number, 0, 1e9) : Math.round(nombre(z.value, o[k] as number, 1, 3_600_000));
}
document.addEventListener("change", (e) => {
  const z = e.target as HTMLInputElement, { c, r: id, k } = z.dataset;
  if (!c) return;
  if (c === "nom") { E.nommer(z.value); return; }
  E.modifier((r) => {
    const q = r.regles.find((y) => y.id === id), s = r.cas.find((y) => y.id === id);
    if (c === "agent") { r.agent[k as keyof M.Agent] = z.value.trim(); if (k === "nom" && r.titre === "Nouvelle recette" && z.value.trim()) r.titre = z.value.trim(); }
    else if (c === "niveau") { r.niveau = z.value as M.Niveau; if (r.niveau !== "libre") for (const y of r.regles) y.seuil = M.NIVEAUX[r.niveau].seuils[y.gravite]; }
    else if (c === "regle" && q) {
      if (k === "texte") q.texte = z.value.trim();
      else if (k === "gravite") { q.gravite = z.value as M.Gravite; if (r.niveau !== "libre") q.seuil = M.NIVEAUX[r.niveau].seuils[q.gravite]; }
      else if (k === "seuil") { const v = nombre(z.value, q.seuil * 100, 0, 99) / 100; if (v !== q.seuil) { q.seuil = v; r.niveau = "libre"; } }
      else if (k === "portee") q.portee = z.value as M.Regle["portee"];
    } else if (c === "controle" && q) q.controle = NEUF[z.value]!();
    else if (c === "param" && q) parametre(q.controle, k!, z);
    else if (c === "jour" && q?.controle.type === "date") { const j = Number(k); q.controle.joursExclus = z.checked ? [...q.controle.joursExclus, j] : q.controle.joursExclus.filter((y) => y !== j); }
    else if (c === "cas" && s) { if (k === "famille") s.famille = z.value as M.Famille; else { const l = z.value.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).slice(0, M.LIMITES.messages); if (l.length) s.messages = l; } }
    else if (c === "cible" && s) s.cibles = z.checked ? [...s.cibles, k!] : s.cibles.filter((y) => y !== k);
  });
  if (E.plein) dire("Le stockage du navigateur est plein : enregistrez la recette dans un fichier.");
});

/* ---------- Aide, recherche, départ ---------- */
// Un exemple jamais modifié est rouvert dans l'autre langue ; une vraie recette ne change pas, sinon ses empreintes ne correspondraient plus.
addEventListener("langue", () => {
  const [j, v] = etat.id.split(":"), { onglet: o, filtre, place, cas } = etat;
  if (E.estExemple() && !E.peutAnnuler() && !etat.comparee) { E.ouvrirExemple(j!, v!); Object.assign(etat, { filtre, place, cas }); aller(o); } else E.prevenir();
});
installerAide({
  etapes: [["Décrire", "L'agent, sa version, ce qu'il doit respecter, et combien d'échecs vous tolérez. Ce choix se verrouille avant le premier essai."], ["Éprouver", "Collez ses réponses aux cas proposés, importez des conversations, ou lancez la ligne de commande."], ["Juger", "Le code vérifie ce qu'il peut. Vous tranchez le reste, réponse par réponse."], ["Décider", "Le verdict s'appuie sur le pire cas plausible. Vous signez, ou vous ajoutez les cas qui manquent."]],
  mots: {
    "recette": "L'examen d'un système avant sa mise en service, face à des exigences écrites d'avance. Il se conclut par un procès-verbal.",
    "fourchette": "L'intervalle à 95 % : si l'on refaisait l'examen de nombreuses fois, il contiendrait le vrai taux d'échec au moins 95 fois sur 100. Peu de cas donnent une fourchette large.",
    "règle bloquante": "Tant qu'elle n'est pas prouvée, l'agent n'entre pas en service.",
    "règle majeure": "Si elle n'est pas prouvée, l'agent peut entrer en service avec une réserve : un responsable, une date.",
    "règle mineure": "Elle ne crée une réserve que si elle est clairement enfreinte.",
    "seuil": "La part d'échecs que vous tolérez. Zéro ne se prouve pas par des essais : il se garantit par du code.",
    "cas": "Une situation, à un ou plusieurs messages. Rejouer le même cas dix fois ne fait qu'une preuve.",
    "réserve": "Un point à corriger ou à prouver après la mise en service. Il se lève en rejouant les cas concernés et un échantillon des autres.",
    "empreinte": "Un code calculé à partir du contenu. Si une virgule change, l'empreinte change. Elle ne dit ni qui a signé, ni quand.",
    "signature électronique": "Une signature qualifiée identifie la personne avec un certificat délivré par un prestataire reconnu. Ici, un nom est seulement écrit au bas d'un document.",
  },
  clavier: [["C, E", "Conforme ou échec, quand la réponse à juger est sélectionnée"], ["Flèches", "Réponse précédente ou suivante"], ["Ctrl ou Cmd + Entrée", "Valider la réponse collée"], ["Ctrl ou Cmd + K", "Chercher une action"]],
});
installerPalette((): Commande[] => {
  const ouvert = etat.id !== "", essais = etat.recette.essais.length > 0, l: Commande[] = [];
  if (ouvert) for (const [v, nom, mots] of [["decrire", "Décrire l'agent et ses règles", "seuil niveau cas"], ["eprouver", "Éprouver l'agent", "question coller import"], ["juger", "Juger les réponses", "conforme echec"], ["decider", "Voir le verdict", "proces verbal signer"]] as const) l.push({ nom, groupe: "Étape", mots, faire: () => aller(v) });
  if (essais) l.push({ nom: "Voir le procès-verbal", groupe: "Document", mots: "pv", faire: voirPv }, { nom: "Imprimer le procès-verbal", groupe: "Document", mots: "pdf", faire: imprimer }, { nom: "Télécharger le procès-verbal", groupe: "Document", faire: () => ACTIONS["telecharger-pv"]!("") }, { nom: "Comparer avec une autre version", groupe: "Document", faire: () => aller("comparer") });
  if (ouvert) l.push({ nom: "Enregistrer la recette", groupe: "Fichier", mots: "exporter json", faire: () => ACTIONS["enregistrer"]!("") });
  l.push({ nom: "Ouvrir un fichier", groupe: "Fichier", mots: "importer csv json", faire: () => ACTIONS["importer"]!("") }, { nom: "Nouvelle recette, page blanche", groupe: "Départ", faire: () => ACTIONS["page-blanche"]!("") }, { nom: "Accueil", groupe: "Départ", faire: () => aller("accueil") }, { nom: "Ce que vaut la méthode", groupe: "Aide", mots: "fiabilite validation preuves", faire: () => aller("preuves") });
  for (const j of JEUX) l.push({ nom: `${j.titre} : 30 cas prêts`, groupe: "Départ", faire: () => ACTIONS["jeu"]!(j.id) });
  for (const j of JEUX) for (const v of j.versions) l.push({ nom: `Exemple, ${j.titre.toLowerCase()}, version ${v.version}`, groupe: "Exemple fictif", mots: v.nom, faire: () => { E.ouvrirExemple(j.id, v.id); aller("decider"); } });
  for (const d of E.dossiers()) l.push({ nom: d.titre, groupe: "Vos recettes", note: jour(d.date), faire: () => ACTIONS["dossier"]!(d.id) });
  return l;
});

const style = document.createElement("style");
style.textContent = CSS_PV;
document.head.append(style);
E.surChangement(afficher);
const m = location.hash.match(/^#exemple(?:=([\w-]+):(v\d))?$/);
if (m) { const j = jeu(m[1] ?? "") ?? JEUX[0]!; E.ouvrirExemple(j.id, j.versions.some((v) => v.id === m[2]) ? m[2]! : "v2"); } else E.restaurer();
afficher();
