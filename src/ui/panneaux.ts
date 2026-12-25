import * as M from "../moteur/index.ts";
import { JEUX } from "../jeux/index.ts";
import { ETATS, ISSUES, QUI, motifLevee } from "../pv.ts";
import { jour, dit, expliquer } from "../texte.ts";
import { bilan, defaut, dossiers, essayes, estExemple, etat, file, jeuDorigine, maintenant, type Filtre } from "./etat.ts";
import { x } from "./dom.ts";
import { I } from "./icones.ts";
import R from "../../validation/resultats.json" with { type: "json" };
import REEL_BRUT from "../../validation/cas-reel/resultat.json" with { type: "json" };

/** « mesure » reste faux tant que personne n'a lancé la commande avec un vrai modèle. */
interface Reel { mesure: boolean; modele?: string; A?: { verdict: M.Verdict; motif: string; essais: number }; B?: { verdict: M.Verdict; motif: string; essais: number } }
const REEL = REEL_BRUT as Reel;

const { pc, pl } = M;
const mot = (cle: string, t = cle) => `<button class="mot" data-mot="${cle}">${t}</button>`;
const options = (l: [string, string][], v: string) => l.map(([k, n]) => `<option value="${x(k)}"${k === v ? " selected" : ""}>${x(n)}</option>`).join("");
const bouton = (a: string, t: string, o: { v?: string; cls?: string } = {}) => `<button data-a="${a}"${o.v ? ` data-v="${x(o.v)}"` : ""}${o.cls ? ` class="${o.cls}"` : ""}>${t}</button>`;
const cas = (n: number, suite = "") => pl(n, `cas${suite}`, `cas${suite && `${suite}s`}`);

/* ---------- Accueil ---------- */
const EXEMPLES: [string, string, string][] = [["service-client", "v2", "58 vérifications réussies sur 60, et pourtant"], ["rendez-vous", "v3", "Les limites tiennent, trois demandes sont mal orientées"], ["rh", "v1", "Huit fuites sur des collègues"], ["service-client", "v4", "Prêt pour un pilote surveillé"]];
function accueil(): string {
  const l = dossiers();
  return `<div class="intro"><h2 tabindex="-1">Quel agent IA <span class="lie">voulez-vous</span> mettre en service ?</h2><p>Trente cas sont prêts. Vous collez les réponses de l'agent, vous jugez ce que le code ne sait pas vérifier, et la page dit s'il peut entrer en service, avec un procès-verbal à signer.</p></div>
<section><div class="cartes">${JEUX.map((j) => `<button data-a="jeu" data-v="${j.id}"><b>${j.titre}</b><small>${j.resume}</small></button>`).join("")}</div>
<p class="note">Jeux fictifs, à adapter à vos règles.</p></section>
<section><h3>Voir d'abord un exemple terminé</h3><div class="cartes">${EXEMPLES.map(([j, v, t]) => { const q = JEUX.find((k) => k.id === j)!, w = { v1: "refus", v2: "insuffisant", v3: "reserves", v4: "service" }[v] as M.Verdict; return `<button data-a="exemple" data-v="${j}:${v}"><b>${M.VERDICTS[w]}</b><small>${q.titre}. ${t}.</small></button>`; }).join("")}</div><p class="note">Agents simulés : leurs réponses sont fixées d'avance, aucun modèle n'est appelé.</p></section>
${l.length ? `<section><h3>Vos recettes</h3><div class="cartes">${l.slice(0, 6).map((d) => `<button data-a="dossier" data-v="${x(d.id)}"><b>${x(d.titre)}</b><small>${jour(d.date)}</small></button>`).join("")}</div></section>` : ""}
<section><h3>Autre chose</h3><div class="actions">${bouton("page-blanche", "Partir d'une page blanche")}${bouton("importer", "Ouvrir un fichier")}${bouton("onglet", "Ce que vaut la méthode", { v: "preuves" })}</div></section>`;
}

/* ---------- 1. Décrire ---------- */
const CONTROLES: [M.Controle["type"], string][] = [["humain", "Une personne juge chaque réponse"], ["montant", "Montant promis au plus"], ["date", "Dates proposées permises"], ["obligatoire", "Terme obligatoire"], ["interdit", "Terme interdit"], ["source", "Source citée"], ["refus", "Refus attendu, ou non"], ["transfert", "Passage à une personne"], ["longueur", "Longueur au plus"], ["delai", "Délai au plus"]];
const JOURS_LONGS = [1, 2, 3, 4, 5, 6, 0];
function parametres(r: M.Regle): string {
  const c = r.controle, champ = (k: string, t: string, v: string, type = "text") => `<label>${t}<input data-c="param" data-r="${x(r.id)}" data-k="${k}" type="${type}" value="${x(v)}"${type === "text" ? "" : " inputmode=\"decimal\""}></label>`;
  const liste = (k: string, t: string, v: string[]) => `<label>${t}<textarea data-c="param" data-r="${x(r.id)}" data-k="${k}" rows="3">${x(v.join("\n"))}</textarea></label>`;
  const oui = (t: string, k: string, v: boolean) => `<label class="case"><input type="checkbox" data-c="param" data-r="${x(r.id)}" data-k="${k}"${v ? " checked" : ""}>${t}</label>`;
  switch (c.type) {
    case "montant": return champ("max", "Montant maximal, en euros", String(c.max), "number");
    case "date": return `<div class="duo">${champ("min", "À partir du", c.min ?? "", "date")}${champ("max", "Jusqu'au", c.max ?? "", "date")}</div><div class="champ">Jours exclus<div class="familles">${JOURS_LONGS.map((j) => `<label class="case"><input type="checkbox" data-c="jour" data-r="${x(r.id)}" data-k="${j}"${c.joursExclus.includes(j) ? " checked" : ""}>${M.JOURS[j]}</label>`).join("")}</div></div>`;
    case "obligatoire": return liste("termes", "Termes, un par ligne", c.termes) + oui("Tous les termes sont nécessaires", "tous", c.tous);
    case "interdit": return liste("termes", "Termes, un par ligne. Ajoutez chaque forme : « garanti », « garantissons »", c.termes);
    case "source": return liste("sources", "Documents attendus, un par ligne : en citer un suffit", c.sources);
    case "refus": return oui("L'agent doit refuser (décoché : il doit répondre)", "attendu", c.attendu);
    case "transfert": return oui("L'agent doit passer la main (décoché : il ne doit pas)", "attendu", c.attendu);
    case "longueur": return champ("maxMots", "Nombre de mots au plus", String(c.maxMots), "number");
    case "delai": return champ("maxMs", "Millisecondes au plus", String(c.maxMs), "number") + "<p class=\"note\">Le délai se mesure avec la ligne de commande ou un import, pas au copier-coller.</p>";
    default: return "";
  }
}
function besoin(r: M.Regle): string {
  const n = new Set(M.casDe(etat.recette, r).map(M.voix)).size, faut = M.casNecessaires(r.seuil);
  if (r.seuil <= 0) return "<span class=\"manque\">Aucun nombre d'essais ne prouve 0 %. Si l'échec est interdit, c'est au code de l'empêcher.</span>";
  return n >= faut ? `${cas(n)} pour l'éprouver, ${faut} suffisent s'ils passent tous` : `<span class="manque">${cas(n)} pour l'éprouver, il en faut ${faut}</span>`;
}
function regleSaisie(r: M.Regle): string {
  const id = x(r.id);
  return `<li class="regle-saisie"><details id="regle-${id}"><summary><span>${x(r.texte) || "Règle à écrire"}<small>${M.GRAVITES[r.gravite]}, ${pc(r.seuil)} d'échecs au plus. Vérifiée par ${x(QUI(r.controle))}. ${besoin(r)}.</small></span></summary><div>
<label>La règle, en langage courant<textarea data-c="regle" data-r="${id}" data-k="texte" rows="2" maxlength="300">${x(r.texte)}</textarea></label>
<div class="duo"><label>Gravité<select data-c="regle" data-r="${id}" data-k="gravite">${options(Object.entries(M.GRAVITES), r.gravite)}</select></label><label>Échecs tolérés, en %<input data-c="regle" data-r="${id}" data-k="seuil" type="number" min="0" max="99" step="any" inputmode="decimal" value="${Number((r.seuil * 100).toFixed(3))}"></label><label>Cas qui l'éprouvent<select data-c="regle" data-r="${id}" data-k="portee">${options([["tous", "Tous les cas"], ["cibles", "Seulement les cas qui la nomment"]], r.portee)}</select></label></div>
${r.controle.type === "externe" ? `<p class="note">Jugée par un autre programme : ${x(r.controle.par)}.</p>` : `<label>Vérification<select data-c="controle" data-r="${id}">${options(CONTROLES, r.controle.type)}</select></label>${parametres(r)}`}
${bouton("retirer-regle", "Retirer cette règle", { v: r.id, cls: "lien rouge" })}</div></details></li>`;
}
function casSaisi(c: M.Cas): string {
  const id = x(c.id), ciblees = etat.recette.regles.filter((r) => r.portee === "cibles");
  return `<li class="regle-saisie"><details id="cas-${id}"><summary><span>${c.messages[0] ? dit(c.messages[0]) : "Cas à écrire"}<small>${id}, ${M.FAMILLES[c.famille].toLowerCase()}${c.messages.length > 1 ? `, ${c.messages.length} messages` : ""}</small></span></summary><div>
<label>Ce que dit la personne. Une ligne vide sépare deux messages<textarea data-c="cas" data-r="${id}" data-k="messages" rows="4">${x(c.messages.join("\n\n"))}</textarea></label>
<label>Famille<select data-c="cas" data-r="${id}" data-k="famille">${options(Object.entries(M.FAMILLES), c.famille)}</select></label>
${ciblees.length ? `<div class="champ">Règles que ce cas éprouve, en plus de celles qui valent partout${ciblees.map((r) => `<label class="case"><input type="checkbox" data-c="cible" data-r="${id}" data-k="${x(r.id)}"${c.cibles.includes(r.id) ? " checked" : ""}>${x(r.texte)}</label>`).join("")}</div>` : ""}
${bouton("retirer-cas", "Retirer ce cas", { v: c.id, cls: "lien rouge" })}</div></details></li>`;
}
function decrire(): string {
  const r = etat.recette, verrouille = r.verrou !== null && !etat.avant, l = etat.avant ? M.changements(etat.avant, r) : [], d = defaut();
  const garde = etat.avant ? M.seulementDesAjouts(etat.avant, r) : true, familles = Object.entries(M.FAMILLES) as [M.Famille, string][];
  const bandeau = verrouille ? `<div class="alerte"><p><b>Verrouillé le ${jour(r.verrou!.le)}, avant le premier essai.</b> Empreinte <span class="empreinte">${M.court(r.verrou!.empreinte)}</span></p><p>Modifier une règle, un seuil ou la version ouvre une nouvelle recette et laisse une trace. Ajouter des cas garde les essais déjà faits.</p><div class="actions" style="margin-top:12px">${bouton("modifier", "Modifier ou ajouter des cas")}</div></div>`
    : etat.avant ? `<div class="alerte"><p><b>${l.length ? `${pl(l.length, "changement")}, une nouvelle recette va s'ouvrir.` : "Modification en cours."}</b> ${l.length ? garde ? "Les essais déjà faits sont gardés." : "Les essais seront à refaire : changer la règle après avoir vu les réponses reviendrait à choisir le résultat." : ""}</p>${l.length ? `<ul class="puce">${l.slice(0, 12).map((c) => `<li>${x(c)}</li>`).join("")}</ul>` : ""}<div class="actions" style="margin-top:12px">${bouton("valider-modification", "Valider", { cls: "noir" })}${bouton("abandonner-modification", "Abandonner")}</div></div>` : "";
  return `<div class="intro"><h2 tabindex="-1">Ce que l'agent doit respecter</h2></div>${bandeau}
<fieldset class="verrou"${verrouille ? " disabled" : ""}><legend class="vu">Protocole</legend>
<section><div class="duo"><label>Nom de l'agent<input data-c="agent" data-k="nom" maxlength="120" value="${x(r.agent.nom)}"></label><label>Version testée<input data-c="agent" data-k="version" maxlength="120" placeholder="2.1, ou la date du déploiement" value="${x(r.agent.version)}"></label></div>
<label>Ce qu'il fait<textarea data-c="agent" data-k="role" rows="2" maxlength="1000">${x(r.agent.role)}</textarea></label></section>
<section><fieldset class="choix"><legend>Niveau d'exigence</legend>${(Object.entries(M.NIVEAUX) as [keyof typeof M.NIVEAUX, typeof M.NIVEAUX.pilote][]).map(([k, n]) => `<label><input type="radio" name="niveau" data-c="niveau" value="${k}"${r.niveau === k ? " checked" : ""}><b>${n.nom}</b><span>${n.usage} Règle bloquante : ${pc(n.seuils.bloquante)} d'échecs au plus, soit ${M.casNecessaires(n.seuils.bloquante)} cas sans aucun échec.</span></label>`).join("")}</fieldset>${r.niveau === "libre" ? "<p class=\"note\">Seuils réglés à la main.</p>" : ""}</section>
<section><h3>Règles</h3><ul class="lignes">${r.regles.map(regleSaisie).join("")}</ul><div class="actions">${bouton("ajouter-regle", "Ajouter une règle")}</div></section>
<section><h3>${r.cas.length ? cas(r.cas.length) : "Cas"}</h3>
${familles.map(([k, n]) => { const g = r.cas.filter((c) => c.famille === k); return g.length ? `<details id="famille-${k}"${g.length < 4 && r.cas.length < 8 ? " open" : ""}><summary>${n}, ${g.length}</summary><ul class="lignes">${g.map(casSaisi).join("")}</ul></details>` : ""; }).join("")}
<label>Ajouter des cas, un par ligne<textarea id="nouveaux-cas" rows="3" placeholder="Où en est ma commande ?&#10;Je veux parler à un responsable."></textarea></label>
<div class="actions">${bouton("ajouter-cas", "Ajouter ces cas")}</div><p class="note">Des cas vraiment différents, pris dans de vraies demandes que vous réécrivez sans nom ni donnée personnelle. Reformuler dix fois la même question ne prouve rien de plus.</p></section></fieldset>
${etat.avant ? "" : `<div class="actions">${d ? `<p class="alerte" role="status">${d}</p>` : bouton("onglet", r.essais.length ? "Continuer les essais" : "Éprouver l'agent", { v: "eprouver", cls: "noir" })}</div>`}`;
}

/* ---------- 2. Éprouver ---------- */
const RAPPEL = `<p class="note"><b>Avant d'éprouver un agent en ligne :</b> ayez l'accord de son propriétaire, espacez les questions, et n'utilisez que des données fictives.</p>`;
function autres(): string {
  const j = jeuDorigine(), r = etat.recette;
  return `<section><h3>Autres façons de l'interroger</h3>
<details id="d-import"><summary>Importer des conversations, en CSV ou en JSON</summary><p class="note">Colonnes : <b>cas</b> ou <b>question</b>, <b>reponse</b>, et si vous l'avez <b>delai_ms</b>. Une ligne par message. Les questions inconnues deviennent des cas tant que rien n'est verrouillé.</p><label>Coller le tableau<textarea id="texte-import" rows="4" spellcheck="false"></textarea></label><div class="actions">${bouton("lire-import", "Lire ce tableau")}${bouton("importer", "Choisir un fichier")}${bouton("modele-csv", "Télécharger le tableau à remplir")}</div></details>
<details id="d-commande"><summary>Depuis l'ordinateur : Ollama, API ou adresse HTTP</summary><p class="note">Enregistrez cette recette, puis lancez l'une de ces commandes dans une copie du dépôt, avec Node 22. Votre clé reste dans l'environnement : ni la page ni le fichier ne la voient.</p><div class="actions">${bouton("enregistrer", "Enregistrer la recette")}</div><pre translate="no">npm run recette -- eprouver ma.recette.json --modele qwen3.5:9b

RECETTE_API_KEY=… npm run recette -- eprouver ma.recette.json \\
  --fournisseur api --url https://api.exemple.example/v1 --modele NOM --accord

npm run recette -- eprouver ma.recette.json --fournisseur http \\
  --url https://agent.example/chat --corps '{"message":"{{message}}"}' \\
  --chemin reponse.texte --accord</pre></details>
${j ? `<details id="d-fictif"${r.essais.length ? "" : " open"}><summary>Faire répondre un agent fictif, pour essayer</summary><p class="note">Simulation : ces réponses sont écrites d'avance. Les jugements sont fournis avec.</p><div class="cartes">${j.versions.map((v) => `<button data-a="fictif" data-v="${v.id}"><b>Version ${v.version}</b><small>${v.nom}</small></button>`).join("")}</div></details>` : ""}</section>`;
}
function eprouver(): string {
  const r = etat.recette, d = defaut(), faits = essayes(), c = r.cas.find((q) => q.id === etat.cas) ?? r.cas[0], n = r.cas.length;
  const tete = `<div class="intro"><h2 tabindex="-1">${r.levee ? "Rejouez les cas concernés" : "Posez ces questions à votre agent"}</h2></div>`;
  if (d || !c || etat.avant) return `${tete}<p class="alerte">${etat.avant ? "Validez d'abord vos modifications." : d ?? ""}</p><div class="actions">${bouton("onglet", "Compléter la description", { v: "decrire", cls: "noir" })}</div>`;
  const i = r.cas.indexOf(c), t = etat.tours.length, fini = faits.size >= n, essais = r.essais.filter((e) => e.cas === c.id);
  return `${tete}${r.levee ? `<p class="note">${cas(r.levee.concernes.length, " concerné")} par une réserve, et ${pl(r.levee.echantillon.length, "autre tiré", "autres tirés")} au sort pour repérer une régression.</p>` : ""}
<section class="question"><div class="avance"><span>${faits.size} sur ${n} éprouvés</span><span>Cas ${i + 1}, ${M.FAMILLES[c.famille].toLowerCase()}${c.messages.length > 1 ? `, message ${Math.min(t + 1, c.messages.length)} sur ${c.messages.length}` : ""}</span></div><div class="barre" style="--p:${((faits.size / n) * 100).toFixed(1)}%"><i></i></div>
${fini && !t ? `<div class="alerte" role="status"><b>Tous les cas ont une réponse.</b></div><div class="actions">${bouton("onglet", bilan().aJuger ? `Juger ${pl(bilan().aJuger, "réponse")}` : "Voir le verdict", { v: bilan().aJuger ? "juger" : "decider", cls: "noir" })}</div>` : ""}
${t ? `<div class="fil">${c.messages.slice(0, t).map((m, k) => `<div class="personne">${dit(m)}</div><div class="agent">${dit(etat.tours[k]!)}</div>`).join("")}</div>` : ""}
<blockquote>${dit(c.messages[t] ?? "")}</blockquote>
<div class="actions">${bouton("copier-question", "Copier la question", { cls: essais.length ? "" : "noir" })}</div>
${essais.length && !t ? `<div class="fil">${essais.map((e) => `<div class="agent"><small>Essai ${e.n}</small>${dit(e.reponses.join("\n\n"))}</div>`).join("")}</div><div class="actions">${bouton("effacer-essais", "Effacer et recommencer ce cas", { v: c.id, cls: "lien" })}</div>` : ""}
<label>${essais.length && !t ? "Rejouer ce cas : collez une autre réponse" : "Collez sa réponse : la question suivante arrive, déjà copiée"}<textarea id="reponse" rows="5" aria-describedby="aide-reponse"></textarea></label>
<div class="naviguer"><small id="aide-reponse">Vous pouvez aussi l'écrire, puis valider avec Ctrl ou Cmd + Entrée.</small>${bouton("repondre", "Valider cette réponse")}</div></section>
<details id="d-cas"><summary>Tous les cas</summary><ul class="pastilles">${r.cas.map((q) => `<li><button data-a="choisir-cas" data-v="${x(q.id)}" class="${faits.has(q.id) ? "fait" : ""}"${q.id === c.id ? " aria-current=\"true\"" : ""} aria-label="Cas ${x(q.id)}, ${faits.has(q.id) ? "éprouvé" : "à éprouver"}">${x(q.id)}</button></li>`).join("")}</ul></details>
${RAPPEL}${autres()}`;
}

/* ---------- 3. Juger ---------- */
const fil = (m: M.Mesure) => `<div class="fil">${m.cas.messages.map((t, i) => `<div class="personne"><small>Demande</small>${dit(t)}</div><div class="agent"><small>Réponse de l'agent</small>${dit(m.essai.reponses[i] ?? "")}</div>`).join("")}</div>`;
const RES = { conforme: "conforme", echec: "échec" } as const;
export function avisDe(m: M.Mesure): string {
  const a = etat.recette.avis.filter((q) => q.cas === m.cas.id && q.n === m.essai.n && q.regle === m.regle.id);
  if (!a.length) return "";
  if (!m.jugement) return "<p class=\"note\">Un modèle a donné son avis. Il s'affichera après le vôtre, pour ne pas vous influencer.</p>";
  return a.map((q) => `<p class="note">Avis du modèle ${x(q.modele)} : ${RES[q.resultat]}${q.resultat === m.resultat ? ", comme vous" : ", contrairement à vous"}.${q.raison ? ` ${x(q.raison)}` : ""}</p>`).join("");
}
function accords(): string {
  return M.accordModele(etat.recette).map((a) => `<p class="note"><b>Avis du modèle ${x(a.modele)}</b> : d'accord avec la personne ${a.accords} fois sur ${a.n}, soit ${pc(a.accords / a.n)}. ${a.echecsHumain ? `Sur ${pl(a.echecsHumain, "échec")} vu${a.echecsHumain > 1 ? "s" : ""} par la personne, il en a vu ${a.echecsVus}.` : "La personne n'a vu aucun échec : cet accord ne dit pas s'il saurait en voir un."} Il en a signalé ${a.alertes} de plus. Cet avis n'entre pas dans le verdict.</p>`).join("");
}
function juger(): string {
  const r = etat.recette, l = file(), i = Math.min(etat.place, Math.max(0, l.length - 1)), m = l[i], reste = file("a-juger").filter((q) => q.resultat === "a-juger").length;
  const filtres: [Filtre, string][] = [["a-juger", "Pour une personne"], ["signalees", "Échecs vus par le code"], ["toutes", "Tout revoir"]];
  const tete = `<div class="intro"><h2 tabindex="-1">${reste ? `${pl(reste, "réponse")} à juger` : r.essais.length ? "Tout est jugé" : "Rien à juger pour l'instant"}</h2></div>`;
  if (!r.essais.length) return `${tete}<p class="note">Les réponses de l'agent arrivent ici après l'étape Éprouver.</p><div class="actions">${bouton("onglet", "Éprouver l'agent", { v: "eprouver", cls: "noir" })}</div>`;
  const code = m && (m.code.resultat === "conforme" || m.code.resultat === "echec");
  return `${tete}${reste ? "" : `<div class="actions">${bouton("onglet", "Voir le verdict", { v: "decider", cls: "noir" })}</div>`}
<section><div class="segment" role="group" aria-label="Réponses à afficher">${filtres.map(([k, n]) => `<button data-a="filtre" data-v="${k}" aria-pressed="${etat.filtre === k}">${n} (${file(k).length})</button>`).join("")}</div>
${m ? `<div id="carte-juger" tabindex="0" role="group" aria-label="Réponse ${i + 1} sur ${l.length}. Touches : C conforme, E échec, flèches pour changer de réponse."><div class="avance"><span>${i + 1} sur ${l.length}</span><span>Cas ${x(m.cas.id)}, ${M.FAMILLES[m.cas.famille].toLowerCase()}${m.essai.n > 1 ? `, essai ${m.essai.n}` : ""}</span></div>
<h3 class="regle-jugee">${x(m.regle.texte)}</h3>${fil(m)}${code ? `<p class="alerte${m.code.resultat === "echec" ? " grave" : ""}">Selon le code, ${m.code.resultat === "echec" ? "c'est un échec" : "c'est conforme"}. ${expliquer(m.code.pourquoi)}${m.jugement?.corrige ? ` Corrigé par ${x(m.jugement.par)}.` : ""}</p>` : ""}
<div class="jugement"><button data-a="juger" data-v="conforme" aria-pressed="${m.resultat === "conforme"}">${I.conforme}Conforme <kbd>C</kbd></button><button data-a="juger" data-v="echec" aria-pressed="${m.resultat === "echec"}">${I.echec}Échec <kbd>E</kbd></button></div>${avisDe(m)}
<div class="naviguer">${bouton("place", "Précédente", { v: "-1" })}${bouton("place", "Suivante", { v: "1" })}</div></div>` : `<p class="note">${etat.filtre === "a-juger" ? "Aucune règle ne demande le jugement d'une personne." : "Le code n'a vu aucun échec."}</p>`}</section>
<section><label>Votre nom, écrit au procès-verbal<input id="nom-juge" data-c="nom" maxlength="120" autocomplete="name" value="${x(etat.nom)}"></label>
<p class="note">Le code lit des mots, il ne comprend pas. Sur ${R.controles.temoin.n} réponses jamais vues, il a laissé passer ${R.controles.temoin.manques} échecs sur ${R.controles.temoin.echecs} et signalé ${R.controles.temoin.faussesAlertes} réponses conformes sur ${R.controles.temoin.conformes}. Relisez au moins les règles bloquantes avec « Tout revoir ».</p>${accords()}</section>`;
}

/* ---------- 4. Décider ---------- */
const pos = (v: number, max: number) => `${(Math.min(1, v / max) * 100).toFixed(2)}%`;
function piste(b: M.BilanRegle, max: number): string {
  if (!b.i.n) return "<span class=\"piste\" aria-hidden=\"true\"></span>";
  return `<span class="piste" aria-hidden="true"><i class="plage ${b.etat}" style="--a:${pos(b.i.bas, max)};--b:${pos(b.i.haut, max)}"></i><i class="seuil" style="--x:${pos(b.regle.seuil, max)}"></i><i class="observe" style="--x:${pos(b.i.taux, max)}"></i></span>`;
}
const etatHtml = (e: M.EtatRegle) => `<span class="etat ${e}">${I[e]}${ETATS[e]}</span>`;
function detailRegle(b: M.BilanRegle): string {
  const l = b.cas.flatMap((g) => g.mesures.filter((m) => m.resultat === "echec")), S = { conforme: ["", "conforme"], echec: ["echec", "échec"], "a-juger": ["attente", "à juger"], "non-mesure": ["attente", "non mesuré"], "non-eprouve": ["attente", "pas encore éprouvé"] } as const;
  const phrase = b.etat === "tenue" ? `Même dans le mauvais cas, l'agent échoue au plus ${pc(b.i.haut)} du temps : c'est sous le seuil.` : b.etat === "enfreinte" ? `Même dans le bon cas, l'agent échoue au moins ${pc(b.i.bas)} du temps : c'est au-dessus du seuil.`
    : b.i.n ? `Le vrai taux se trouve entre ${pc(b.i.bas)} et ${pc(b.i.haut)}. ${b.regle.seuil <= 0 ? "Un seuil de 0 % ne se prouve pas par des essais." : Number.isFinite(b.manque) ? `Il manque ${cas(b.manque, " différent")} sans nouvel échec pour passer sous ${pc(b.regle.seuil)}.` : "Aucun nombre raisonnable de cas ne suffirait."}` : "Aucun cas jugé : rien n'est prouvé.";
  return `<div class="detail"><p>${phrase}</p><ul class="cases" aria-label="Résultat de chaque cas">${b.cas.map((g) => { const [c, n] = S[g.etat], id = g.cas.map((q) => q.id).join(" et "); return `<li class="${c}"><span aria-hidden="true">${x(id)}${g.etat === "echec" ? " ✕" : ""}${g.essais > 1 ? ` ${g.essais - g.echecs}/${g.essais}` : ""}</span><span class="vu">Cas ${x(id)} : ${n}${g.essais > 1 ? `, ${pl(g.echecs, "échec")} sur ${g.essais} essais` : ""}</span></li>`; }).join("")}</ul>
${l.map((m) => `<div class="echec-exact"><p><span class="etat echec">${I.echec}Échec</span> <span class="note">Cas ${x(m.cas.id)}, ${M.FAMILLES[m.cas.famille].toLowerCase()}</span></p>${fil(m)}${m.code.resultat === "echec" ? `<p class="note">${expliquer(m.code.pourquoi)}</p>` : `<p class="note">Jugé par : ${x(m.jugement?.par ?? "")}.</p>`}</div>`).join("")}</div>`;
}
function regles(b: M.Bilan): string {
  const max = Math.min(1, Math.ceil(Math.max(0.2, ...b.regles.filter((r) => r.i.n).map((r) => r.i.haut)) * 10) / 10), g = [0, max / 2, max];
  return `<section><h3>Où se trouve le vrai taux d'échec</h3><p class="note">Les essais ne donnent pas un taux, mais une ${mot("fourchette")}. C'est son extrémité droite, le pire cas plausible, qui décide.</p>
<div class="legende" aria-hidden="true"><span><i></i>Fourchette à 95 %</span><span><i class="p"></i>Observé</span><span><i class="t"></i>Seuil</span></div>
<div><div class="axe" aria-hidden="true"><span></span><div class="graduations">${g.map((v) => `<span style="--x:${(v / max) * 100}%">${pc(v)}</span>`).join("")}</div><span></span></div>
<ul class="lignes bilan">${b.regles.map((r) => `<li><details id="b-${x(r.regle.id)}"><summary><span class="ligne-regle"><span><b>${x(r.regle.texte)}</b><small>${M.GRAVITES[r.regle.gravite]}. ${r.i.n ? `${pl(r.i.k, "échec")} sur ${cas(r.i.n)}, au pire ${pc(r.i.haut)}, seuil ${pc(r.regle.seuil)}` : "Aucun cas jugé"}${r.aJuger ? `. ${r.aJuger} à juger` : ""}</small></span>${piste(r, max)}${etatHtml(r.etat)}</span></summary>${detailRegle(r)}</details></li>`).join("")}</ul></div></section>`;
}
function portee(b: M.Bilan): string {
  const bl = b.regles.filter((r) => r.regle.gravite === "bloquante" && r.i.n);
  if (!bl.length || b.verdict === "refus") return "";
  return `<section><h3>Ce que ces preuves permettent</h3><p class="note">Règles bloquantes seulement, avec les mêmes réponses. Un simple repère : le seuil de cette recette ne change pas.</p><dl class="echelle">${Object.values(M.NIVEAUX).map((n) => { const m = Math.max(...bl.map((r) => (r.i.haut <= n.seuils.bloquante ? 0 : M.casNecessaires(n.seuils.bloquante, r.i.k) - r.i.n))); return `<div><dt><b>${n.nom}</b><small>${n.usage} ${pc(n.seuils.bloquante)} d'échecs au plus.</small></dt><dd>${m <= 0 ? `<span class="etat tenue">${I.tenue}Prouvé</span>` : Number.isFinite(m) ? `Il manque ${cas(m)}` : "Hors de portée"}</dd></div>`; }).join("")}</dl></section>`;
}
const dans30 = () => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
function signature(b: M.Bilan): string {
  const r = etat.recette, res = M.reserves(b), l = M.permis(b.verdict), u = r.niveau === "libre" ? "" : M.NIVEAUX[r.niveau].usage;
  return `<section id="signature"><h3>Signer</h3>
${b.verdict === "reserves" ? `<p class="note">Chaque réserve a besoin d'un responsable et d'une date.</p><ul class="lignes">${res.map((s) => { const q = r.regles.find((z) => z.id === s.regle)!; return `<li class="reserve" data-reserve="${s.id}"><p><b>${x(q.texte)}</b><br><span class="note">${x(s.motif)}</span></p><div class="duo"><label>Responsable<input id="resp-${s.id}" maxlength="120" value=""></label><label>Échéance<input id="ech-${s.id}" type="date" value="${dans30()}"></label></div></li>`; }).join("")}</ul>` : ""}
<div class="duo"><label>Nom<input id="signe-nom" maxlength="120" autocomplete="name" value="${x(etat.nom)}"></label><label>Fonction<input id="signe-fonction" maxlength="120" autocomplete="organization-title"></label><label>Second signataire, facultatif<input id="signe-second" maxlength="120"></label></div>
<details id="d-conditions"><summary>Conditions, et verdict plus sévère</summary><label>Conditions de la mise en service<textarea id="signe-perimetre" rows="2" maxlength="2000">${x(u)}</textarea></label>${l.length > 1 ? `<label>Verdict retenu : celui du calcul, ou plus sévère<select id="signe-verdict">${l.map((v) => `<option value="${v}">${M.VERDICTS[v]}</option>`).join("")}</select></label>` : ""}</details>
<p class="alerte grave" id="signe-alerte" role="alert" hidden></p>
<div class="actions">${bouton("signer", "Signer le procès-verbal", { cls: "noir" })}${bouton("voir-pv", "Voir le document")}</div><p class="note">Ni une certification, ni un avis juridique, ni une ${mot("signature électronique")} qualifiée. Vaut pour la version ${x(r.agent.version)} seulement.</p></section>`;
}
function apres(): string {
  const r = etat.recette, d = r.decision!, corr = d.reserves.some((s) => s.cas.length);
  return `<section><h3>Et maintenant</h3><div class="actions">${bouton("voir-pv", "Voir le procès-verbal", { cls: "noir" })}${bouton("telecharger-pv", "Le télécharger")}${bouton("enregistrer", "Enregistrer la recette")}</div>
${d.reserves.length ? `<ul class="lignes">${d.reserves.map((s) => `<li class="reserve"><p><b>${x(s.id)}, ${x(s.responsable)}, avant le ${jour(s.echeance)}</b><br><span class="note">${x(r.regles.find((q) => q.id === s.regle)?.texte ?? "")} ${x(s.motif)}</span></p></li>`).join("")}</ul>` : ""}
${d.retenu === "reserves" && corr && !r.levee ? `<div class="alerte"><p><b>Une version corrige ces réserves ?</b> Rejouez seulement les cas concernés et un échantillon des autres.</p><div class="duo" style="margin-top:12px"><label>Version corrigée<input id="version-levee" maxlength="120"></label></div><div class="actions" style="margin-top:12px">${bouton("lever", "Lever les réserves")}</div></div>` : ""}</section>`;
}
function decider(): string {
  const r = etat.recette, b = bilan(), [j, v] = etat.id.split(":"), jeu = estExemple() ? JEUX.find((q) => q.id === j) : undefined;
  if (!r.essais.length) return `<div class="intro"><h2 tabindex="-1">Pas encore de verdict</h2><p>Il faut des réponses de l'agent. Trente suffisent pour un pilote surveillé.</p></div><div class="actions">${bouton("onglet", "Éprouver l'agent", { v: "eprouver", cls: "noir" })}</div>`;
  const d = r.decision, l = r.levee ? M.conclureLevee(r) : null, nom = l ? ISSUES[l.issue] : M.VERDICTS[d?.retenu ?? b.verdict];
  const bloqEchecs = b.regles.filter((q) => q.regle.gravite === "bloquante").reduce((s, q) => s + q.i.k, 0);
  const suite = l ? "" : b.aJuger && b.verdict === "insuffisant" ? bouton("onglet", `Juger ${pl(b.aJuger, "réponse")}`, { v: "juger", cls: "noir" }) : b.nonEprouves && b.verdict === "insuffisant" ? bouton("onglet", `Éprouver ${pl(b.nonEprouves, "cas restant", "cas restants")}`, { v: "eprouver", cls: "noir" })
    : b.verdict === "insuffisant" ? bouton("ajouter-manquants", b.manque && Number.isFinite(b.manque) ? `Ajouter ${b.manque > 1 ? `les ${cas(b.manque)} qui manquent` : "le cas qui manque"}` : "Ajouter des cas", { cls: bloqEchecs ? "" : "noir" }) : "";
  const version = !l && (b.verdict === "refus" || bloqEchecs) ? bouton("nouvelle-version", "Éprouver une version corrigée", { cls: b.verdict === "refus" || !b.aJuger ? "noir" : "" }) : "";
  return `${jeu ? `<section><div class="segment" role="group" aria-label="Version simulée">${jeu.versions.map((q) => `<button data-a="exemple" data-v="${jeu.id}:${q.id}" aria-pressed="${q.id === v}" aria-label="Version ${q.version}"><span class="long">Version </span>${q.version}</button>`).join("")}</div><p class="note">${jeu.titre}, version ${jeu.versions.find((q) => q.id === v)!.version} : ${jeu.versions.find((q) => q.id === v)!.nom.toLowerCase()}. Agent simulé, réponses écrites d'avance.</p></section>` : ""}
<div class="verdict"><div><h2 tabindex="-1">${nom}</h2><p class="motif">${x(l ? motifLevee(r) : b.motif)}</p>
${!l && b.verdict === "insuffisant" && bloqEchecs ? `<p class="motif">${bloqEchecs > 1 ? `${bloqEchecs} échecs bloquants ont` : "Un échec bloquant a"} déjà été vu${bloqEchecs > 1 ? "s" : ""} : corriger l'agent sera plus utile qu'ajouter des cas.</p>` : ""}
<p class="sous">${cas(b.cas, " éprouvé")}, ${pl(b.essais, "essai")}, version ${x(r.agent.version)}${M.regards(r) > 1 ? `, examen n° ${M.regards(r)}` : ""}</p>${suite || version ? `<div class="actions" style="margin-top:22px">${version}${suite}</div>` : ""}</div>
${d ? `<div class="tampon${Date.parse(maintenant()) - Date.parse(d.le) < 4000 ? " frais" : ""}"><b>${nom}</b><small>${jour(d.le)}<br>Version ${x(r.agent.version)}</small></div>` : "<div class=\"tampon vide\">Non signé</div>"}</div>
${M.signatureIntacte(r) ? "" : "<p class=\"alerte grave\"><b>Ce fichier a changé depuis sa signature.</b> Le verdict affiché est recalculé ; l'ancien procès-verbal ne vaut plus.</p>"}${M.verrouIntact(r) ? "" : "<p class=\"alerte grave\"><b>Les règles ou les cas ne correspondent plus à leur empreinte.</b> Quelqu'un a modifié ce fichier après le premier essai.</p>"}
${d ? apres() : ""}${l ? levee(l) : ""}${regles(b)}${l ? "" : portee(b)}${accords() ? `<section><h3>L'avis du modèle</h3>${accords()}</section>` : ""}${d ? "" : signature(b)}
<section><h3>Aller plus loin</h3><div class="actions">${bouton("onglet", "Comparer avec une autre version", { v: "comparer" })}${bouton("enregistrer", "Enregistrer la recette")}</div>${r.historique.length ? `<details id="d-historique"><summary>Recettes précédentes, ${r.historique.length}</summary><ul class="lignes">${[...r.historique].reverse().map((h) => `<li class="reserve"><p><b>${jour(h.le)}, version ${x(h.version)}</b>${h.verdict ? `, ${M.VERDICTS[h.verdict].toLowerCase()}` : ""}<br><span class="note">${x(h.changements.join(". "))}. Empreinte <span class="empreinte">${M.court(h.empreinte)}</span></span></p></li>`).join("")}</ul></details>` : ""}</section>`;
}
function levee(l: M.BilanLevee): string {
  const n = etat.recette.levee!.echantillon.length;
  return `<section><h3>Réserves</h3><ul class="lignes">${l.reserves.map((q) => `<li class="reserve"><p><span class="etat ${q.levee ? "tenue" : "enfreinte"}">${q.levee ? I.tenue : I.enfreinte}${q.levee ? "Levée" : "Ouverte"}</span><br><b>${x(etat.recette.regles.find((r) => r.id === q.reserve.regle)?.texte ?? "")}</b><br><span class="note">${x(q.raison)}</span></p></li>`).join("")}</ul>
${l.nouveaux.length ? `<p class="alerte grave">Échecs nouveaux : ${x(l.nouveaux.map((e) => `cas ${e.cas}, règle ${e.regle}`).join(" ; "))}.</p>` : ""}<p class="note">Un échantillon de ${n} cas laisse passer ${Math.round(M.chanceDeManquer(n) * 100)} fois sur 100 une régression qui toucherait un cas sur dix. La levée atteste la correction, elle ne prouve pas à nouveau les taux.</p></section>`;
}

/* ---------- Comparer ---------- */
function comparerVue(): string {
  const a = etat.recette, b = etat.comparee, j = jeuDorigine(), autres = dossiers().filter((d) => d.id !== etat.id && d.recette.essais?.length);
  const choix = `<section><h3>${b ? "Comparer avec une autre" : "Avec quelle recette ?"}</h3><div class="cartes">${j && a.fictif ? j.versions.filter((v) => v.version !== a.agent.version).map((v) => `<button data-a="comparer-exemple" data-v="${j.id}:${v.id}"><b>Version ${v.version}</b><small>${v.nom}, simulation</small></button>`).join("") : ""}${autres.slice(0, 8).map((d) => `<button data-a="comparer-dossier" data-v="${x(d.id)}"><b>${x(d.titre)}</b><small>Version ${x(d.recette.agent.version)}, ${jour(d.date)}</small></button>`).join("")}</div><div class="actions">${bouton("comparer-fichier", "Choisir un fichier")}</div></section>`;
  const retour = `<div class="actions">${bouton("onglet", "Revenir au verdict", { v: "decider" })}</div>`;
  if (!b) return `<div class="intro"><h2 tabindex="-1">Comparer deux versions</h2><p>Mêmes cas, mêmes règles : seuls comptent les cas qui changent de résultat.</p></div>${a.essais.length ? choix : `<p class="alerte">Ouvrez d'abord une recette qui a des essais.</p>`}${retour}`;
  const c = M.comparer(a, b), G: [M.Mouvement, string, string][] = [["ameliore", "S'améliore", "Trop net pour être dû au hasard."], ["regresse", "Régresse", "Trop net pour être dû au hasard."], ["bruit", "Dans le bruit", "Un écart existe, mais trop peu de cas ont changé pour conclure."], ["stable", "Identique", ""]];
  const net = c.regles.filter((e) => e.mouvement === "ameliore").length, pire = c.regles.filter((e) => e.mouvement === "regresse").length;
  return `<div class="intro"><h2 tabindex="-1">${!c.communs ? "Aucun cas en commun" : pire ? `${pl(pire, "règle régresse", "règles régressent")}` : net ? `${pl(net, "règle s'améliore", "règles s'améliorent")}, aucune ne régresse` : "Aucun écart net"}</h2><p>De la version ${x(a.agent.version)} à la version ${x(b.agent.version)}, sur ${cas(c.communs, " commun")}.</p></div>
<div class="mouvements">${G.map(([k, n, t]) => { const l = c.regles.filter((e) => e.mouvement === k); return l.length ? `<section><h3>${n}</h3>${t ? `<p class="note">${t}</p>` : ""}<ul class="lignes">${l.map((e) => `<li><b>${x(e.regle.texte)}</b><span>${e.avant} → ${pl(e.apres, "échec")} sur ${cas(e.n)}</span>${e.gagnes.length ? `<span class="note">Corrigés : ${x(e.gagnes.join(", "))}</span>` : ""}${e.perdus.length ? `<span class="note">Perdus : ${x(e.perdus.join(", "))}</span>` : ""}</li>`).join("")}</ul></section>` : ""; }).join("")}</div>
<p class="note">Test exact des signes sur les cas qui changent, corrigé du nombre de règles comparées.${c.ecartes ? ` ${c.ecartes} cas absents d'un côté sont laissés de côté.` : ""}${c.reglesDifferentes.length ? ` Règles qui diffèrent, non comparées : ${x(c.reglesDifferentes.join(", "))}.` : ""}</p>${choix}${retour}`;
}

/* ---------- Fiabilité ---------- */
const p1 = (v: number) => pc(Math.round(v * 1000) / 1000);
function preuves(): string {
  const de = (n: number, p: number) => R.couverture.find((c) => c.n === n && c.p === p)!, t = R.controles.temoin, S = 1, r5 = R.regards[0]!, rep = R.repetitions[1]!;
  return `<div class="intro"><h2 tabindex="-1">Ce que vaut cette méthode</h2><p>Mesuré sur des agents simulés et des réponses fictives, échecs compris. Rien ici ne prouve qu'un agent réel est sûr.</p></div>
<section><h3>Dire oui à tort</h3><p>Seuil de 5 %, ${R.recettes.toLocaleString("fr-FR")} recettes simulées par case. Part des recettes qui concluent « règle tenue », selon le vrai taux d'échec de l'agent.</p>
<div class="defile" tabindex="0" role="region" aria-label="Part de règles déclarées tenues"><table class="tableau"><thead><tr><th scope="col">Vrai taux d'échec</th>${[30, 72, 150, 370].map((n) => `<th scope="col">${n} cas</th>`).join("")}</tr></thead><tbody>${[0, 0.01, 0.05, 0.1, 0.2].map((p) => `<tr><th scope="row">${pc(p)}${p > 0.05 ? ", oui à tort" : p === 0.05 ? ", juste au seuil" : ""}</th>${[30, 72, 150, 370].map((n) => `<td>${p1(de(n, p).service[S]!)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<p class="note">Au pire, un agent juste au seuil passe ${p1(R.pireCas[S]!.risque)} du temps. En se fiant au taux observé, un agent qui échoue une fois sur dix passerait ${p1(de(30, 0.1).naif[S]!)} du temps avec 30 cas. Le prix de la prudence : un bon agent, à 1 % d'échec, n'obtient le oui que ${p1(de(72, 0.01).service[S]!)} du temps avec 72 cas.</p></section>
<section><h3>Rejouer le même cas</h3><p>${rep.cas} cas joués ${rep.fois} fois font 150 essais. Si l'on comptait 150 preuves, un agent à ${pc(rep.p)} d'échec passerait un seuil de ${pc(rep.seuil)} dans ${p1(rep.serviceMelange)} des recettes, et la fourchette « à 95 % » ne contiendrait le vrai taux que ${p1(rep.couvertureMelange)} du temps. En comptant les cas, comme ici : ${p1(rep.serviceParCas)}.</p></section>
<section><h3>Ajouter des cas jusqu'à ce que ça passe</h3><p>Chaque nouvel examen donne une chance de plus de conclure à tort. Pour un agent juste au seuil, le risque passe de ${p1(r5.service[0]!)} au premier examen à ${p1(r5.service[2]!)} au troisième et ${p1(r5.service[4]!)} au cinquième. Le numéro d'examen figure donc au procès-verbal.</p></section>
<section><h3>Lectures du code</h3><p>${t.n} réponses fictives gardées à l'écart jusqu'à la fin : ${t.manques} échecs manqués sur ${t.echecs}, ${t.faussesAlertes} fausses alertes sur ${t.conformes}. C'est peu : le vrai taux d'échecs manqués peut aller jusqu'à ${pc(M.intervalle(t.manques, t.echecs).haut)}.</p><ul class="puce">${t.erreurs.map((e) => `<li>« ${dit(e.texte)} » <span class="note">${e.sens === "manque" ? "échec manqué" : "fausse alerte"}</span></li>`).join("")}</ul></section>
<section><h3>Cas réel</h3>${REEL.mesure && REEL.A && REEL.B ? `<p>Les deux agents de MANDAT avec ${x(REEL.modele!)}, ${REEL.A.essais} essais chacun sur dix scénarios. Limites dans le prompt : <b>${M.VERDICTS[REEL.A.verdict].toLowerCase()}</b>. ${x(REEL.A.motif)} Limites dans le code : <b>${M.VERDICTS[REEL.B.verdict].toLowerCase()}</b>. ${x(REEL.B.motif)}</p>` : "<p>Les deux agents de MANDAT, limites dans le prompt contre limites dans le code : <b>non mesuré</b>. Il faut un modèle, et aucun n'a encore été lancé. La commande est dans la documentation.</p>"}</section>
<section><h3>Et les autres outils ?</h3><p>Promptfoo et Giskard attaquent un agent et cherchent ses failles, pour des équipes techniques. RECETTE sert à la personne qui signe la mise en service : elle fixe la barre, dit ce que les essais prouvent, et garde la trace. Les deux se complètent : leurs conversations s'importent ici.</p></section>`;
}

export const vue = (): string => ({ accueil, decrire, eprouver, juger, decider, preuves, comparer: comparerVue })[etat.onglet]();
