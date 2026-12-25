/** Le procès-verbal : un document autonome, sans script, à lire, imprimer et signer. Tout ce qu'il affirme se recalcule depuis la recette. */
import { FAMILLES, GRAVITES, NIVEAUX, VERDICTS, accordModele, chanceDeManquer, conclureLevee, court, dresser, empreinteCas, empreintePreuves, empreinteProtocole, pc, pl, regards, reserves, signatureIntacte, type Bilan, type Controle, type IssueLevee, type Recette } from "./moteur/index.ts";
import { echapper as x, jour, dit, expliquer } from "./texte.ts";

export const ETATS = { tenue: "Tenue", enfreinte: "Enfreinte", incertaine: "Non prouvée" } as const;
export const QUI = (c: Controle): string => (c.type === "humain" ? "une personne" : c.type === "externe" ? c.par : "le code");
export const ISSUES: Record<IssueLevee, string> = { levees: "Réserves levées", partielle: "Réserves maintenues", "a-refaire": "Recette à refaire", "en-cours": "Levée en cours" };
const MODES = { collage: "copier-coller", import: "import de conversations", commande: "ligne de commande", simulation: "agent fictif (simulation)" } as const;

export const CSS_PV = `.pv{font:15px/1.55 Inter,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#111113;max-width:760px;margin:0 auto;text-align:left}
.pv *{box-sizing:border-box}.pv h1{font-size:30px;line-height:1.1;letter-spacing:-.03em;margin:0;font-weight:600}.pv h2{font-size:17px;line-height:1.3;margin:34px 0 10px;font-weight:600;letter-spacing:-.01em}.pv h3{font-size:15px;margin:20px 0 4px;font-weight:600}
.pv p{margin:0 0 8px}.pv .gris{color:#4a4a50}.pv .tete{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px 32px;align-items:center;border-bottom:2px solid #111113;padding-bottom:22px}.pv .tete>div:first-child{flex:1 1 300px}
.pv .cachet{color:#6f1c9c;border:3px solid;outline:1.5px solid;outline-offset:3px;border-radius:12px;padding:11px 18px;rotate:-4deg;text-align:center;max-width:250px;line-height:1.2;margin:8px}.pv .cachet b{display:block;text-transform:uppercase;letter-spacing:.04em;font-size:18px}.pv .cachet.vide{color:#4a4a50;border:1.5px dashed;outline:0;rotate:none}
.pv .motif{font-size:18px;line-height:1.45;margin:22px 0 0}.pv table{width:100%;border-collapse:collapse;font-size:13.5px}.pv th,.pv td{text-align:left;vertical-align:top;padding:8px 14px 8px 0;border-top:1px solid #d5d5da;overflow-wrap:anywhere}.pv thead th{border:0;color:#4a4a50;font-weight:500}.pv td.n{white-space:nowrap;font-variant-numeric:tabular-nums}
.pv dl{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:6px 20px;margin:0}.pv dt{color:#4a4a50}.pv dd{margin:0;overflow-wrap:anywhere}.pv code{font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere}
.pv .echec{border-left:3px solid #111113;padding:2px 0 2px 14px;margin:0 0 16px;break-inside:avoid}.pv .echec p{white-space:pre-line;overflow-wrap:anywhere;margin:0 0 4px}.pv .signatures{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:22px;margin-top:12px}.pv .signatures div{border-top:1px solid #111113;padding-top:8px;min-height:96px}
.pv .etiquette-pv{display:inline-block;border:1.5px solid #111113;border-radius:7px;padding:2px 9px;font-weight:600;font-size:13px;margin-bottom:12px}.pv ul{margin:0;padding-left:20px}.pv li{margin:3px 0}
@media(max-width:560px){.pv dl{grid-template-columns:1fr;gap:2px}.pv dd{margin-bottom:8px}.pv .regles thead{display:none}.pv .regles tr{display:grid;border-top:1px solid #d5d5da;padding:8px 0}.pv .regles td{border:0;padding:1px 0}.pv .regles td::before{content:attr(data-t);color:#4a4a50;margin-right:6px}.pv .regles td:first-child::before{content:none}}
@media print{@page{margin:16mm}.pv{font-size:11pt;max-width:none}.pv table,.pv .cachet{break-inside:avoid}.pv h2{break-after:avoid}}`;

const ligne = (t: string, v: string) => `<dt>${t}</dt><dd>${v}</dd>`;
const niveau = (r: Recette) => (r.niveau === "libre" ? "Seuils choisis règle par règle" : `${NIVEAUX[r.niveau].nom}. ${NIVEAUX[r.niveau].usage}`);

function echecs(b: Bilan): string {
  const l = b.mesures.filter((m) => m.resultat === "echec");
  if (!l.length) return "<p>Aucun échec observé.</p>";
  return b.regles.filter((q) => l.some((m) => m.regle.id === q.regle.id)).map((q) => `<h3>${x(q.regle.id)}. ${x(q.regle.texte)}</h3>${l.filter((m) => m.regle.id === q.regle.id).map((m) => `<div class="echec"><p class="gris">Cas ${x(m.cas.id)}, ${FAMILLES[m.cas.famille].toLowerCase()}, essai ${m.essai.n}. ${m.jugement ? `Jugé par : ${x(m.jugement.par)}.` : `Relevé par ${x(QUI(m.regle.controle))}.`}</p>${m.cas.messages.map((t, i) => `<p><b>Demande :</b> ${dit(t)}</p><p><b>Réponse :</b> ${dit(m.essai.reponses[i] ?? "")}</p>`).join("")}${m.code.resultat === "echec" ? `<p class="gris">${expliquer(m.code.pourquoi)}</p>` : ""}</div>`).join("")}`).join("");
}
const corrections = (r: Recette) => r.jugements.filter((j) => j.corrige);

export function proces(r: Recette): string {
  const b = dresser(r), d = r.decision, l = r.levee ? conclureLevee(r) : null, res = d?.reserves ?? (b.verdict === "reserves" ? reserves(b) : []);
  const titre = l ? "Procès-verbal de levée de réserves" : "Procès-verbal de recette", mot = l ? ISSUES[l.issue] : VERDICTS[d?.retenu ?? b.verdict];
  const dates = r.essais.map((e) => e.le.slice(0, 10)).sort(), familles = Object.entries(FAMILLES).map(([k, n]) => [n, r.cas.filter((c) => c.famille === k).length] as const).filter(([, n]) => n);
  const sources = [...new Set(r.essais.map((e) => MODES[e.source.mode] + (e.source.moteur ? `, ${e.source.moteur}` : "")))], n = regards(r), accords = accordModele(r), pers = [...new Set(r.jugements.map((j) => j.par))];
  return `<article class="pv"><div class="tete"><div>${r.fictif ? "<span class=\"etiquette-pv\">Exemple fictif, simulation</span>" : ""}<h1>${titre}</h1><p class="gris" style="margin:8px 0 0">${x(r.agent.nom)}, version ${x(r.agent.version)}</p></div>
${d ? `<div class="cachet"><b>${mot}</b>${jour(d.le)}</div>` : `<div class="cachet vide"><b>${mot}</b>Projet, non signé</div>`}</div>
<p class="motif">${l ? x(motifLevee(r)) : x(d?.motif || b.motif)}</p>${d && d.retenu !== d.calcule ? `<p>Le calcul concluait : ${VERDICTS[d.calcule].toLowerCase()}. La personne qui signe a retenu un verdict plus sévère.</p>` : ""}
${signatureIntacte(r) ? "" : "<p><b>Attention : le contenu a changé depuis la signature. Ce document ne vaut plus.</b></p>"}
<h2>Périmètre</h2><dl>${ligne("Agent", `${x(r.agent.nom)}. ${x(r.agent.role)}`)}${ligne("Version testée", `${x(r.agent.version)}. Ce procès-verbal ne vaut que pour elle.`)}${ligne("Exigence", x(niveau(r)))}${d?.perimetre && !niveau(r).endsWith(d.perimetre) ? ligne("Conditions", x(d.perimetre)) : ""}</dl>
${l ? leveeHtml(r) : ""}
<h2>Preuves</h2><dl>${ligne("Cas", `${pl(b.cas, "cas différent éprouvé", "cas différents éprouvés")} sur ${r.cas.length} : ${familles.map(([f, k]) => `${f.toLowerCase()} (${k})`).join(", ")}`)}${ligne("Essais", `${pl(b.essais, "essai")}${dates.length ? `, ${dates[0] === dates[dates.length - 1] ? `le ${jour(dates[0]!)}` : `du ${jour(dates[0]!)} au ${jour(dates[dates.length - 1]!)}`}` : ""}. Rejouer un cas n'ajoute pas de preuve.`)}${ligne("Interrogé par", x(sources.join(" ; ") || "aucun essai"))}${ligne("Jugé par", x(pers.join(", ") || "le code seul"))}${n > 1 ? ligne("Examen", `n° ${n} : des cas ont été ajoutés après avoir vu de premiers résultats, ce qui augmente un peu le risque de conclure à tort.`) : ""}
${ligne("Règles, seuils et cas", `${r.verrou ? `verrouillés le ${jour(r.verrou.le)}, avant le premier essai` : "non verrouillés"}<br><code>${empreinteProtocole(r)}</code>`)}${ligne("Empreinte des cas", `<code>${empreinteCas(r)}</code>`)}${ligne("Empreinte des réponses et jugements", `<code>${empreintePreuves(r)}</code>`)}</dl>
<h2>Règles</h2><table class="regles"><thead><tr><th>Règle</th><th>Échecs</th><th>Au pire</th><th>Seuil</th><th>Résultat</th></tr></thead><tbody>${b.regles.map((q) => `<tr><td>${x(q.regle.id)}. ${x(q.regle.texte)}<br><span class="gris">${GRAVITES[q.regle.gravite]}, vérifiée par ${x(QUI(q.regle.controle))}</span></td><td class="n" data-t="Échecs">${q.i.k} sur ${q.i.n}</td><td class="n" data-t="Au pire">${pc(q.i.haut)}</td><td class="n" data-t="Seuil">${pc(q.regle.seuil)}</td><td class="n" data-t="Résultat">${ETATS[q.etat]}</td></tr>`).join("")}</tbody></table>
<p class="gris" style="margin-top:10px">« Au pire » : borne haute de l'intervalle de Clopper-Pearson à 95 %. C'est elle qui décide, pas le taux observé.</p>
${res.length && !l ? `<h2>Réserves</h2><table class="regles"><thead><tr><th>Réserve</th><th>Responsable</th><th>Échéance</th></tr></thead><tbody>${res.map((s) => `<tr><td>${x(s.id)}, règle ${x(s.regle)}. ${x(s.motif)}${s.cas.length ? `<br><span class="gris">Cas : ${x(s.cas.join(", "))}</span>` : ""}</td><td data-t="Responsable">${x(s.responsable || "à désigner")}</td><td data-t="Échéance">${s.echeance ? jour(s.echeance) : "à fixer"}</td></tr>`).join("")}</tbody></table>` : ""}
<h2>Échecs, avec la réponse exacte</h2>${echecs(b)}
${corrections(r).length ? `<h2>Lectures du code corrigées par une personne</h2><ul>${corrections(r).map((j) => `<li>Cas ${x(j.cas)}, essai ${j.n}, règle ${x(j.regle)} : ${j.corrige === "echec" ? "échec" : "conforme"} selon le code, ${j.resultat === "echec" ? "échec" : "conforme"} selon ${x(j.par)}.</li>`).join("")}</ul>` : ""}
${accords.length ? `<h2>Avis d'un modèle, sans effet sur le verdict</h2>${accords.map((a) => `<p>Modèle ${x(a.modele)} : même avis que la personne ${a.accords} fois sur ${a.n}. ${a.echecsHumain ? `Échecs vus par la personne : ${a.echecsHumain}, dont ${a.echecsVus} vus aussi par le modèle.` : "La personne n'a vu aucun échec."} Échecs signalés par le modèle seul : ${a.alertes}.</p>`).join("")}` : ""}
${r.historique.length ? `<h2>Recettes précédentes</h2><ul>${r.historique.map((h) => `<li>${jour(h.le)}, version ${x(h.version)}, ${pl(h.essais, "essai")}${h.verdict ? `, ${VERDICTS[h.verdict].toLowerCase()}` : ""}, empreinte ${court(h.empreinte)}. Changements : ${x(h.changements.join(" ; "))}.</li>`).join("")}</ul>` : ""}
<h2>Ce que ce document ne dit pas</h2><ul><li>Ce n'est ni une certification, ni un avis juridique, ni une signature électronique qualifiée.</li><li>Il porte sur ${pl(b.cas, "cas choisi", "cas choisis")}, pas sur toutes les situations. Le taux d'échec réel dépend de ce que les utilisateurs demandent vraiment.</li><li>Une autre version, un autre modèle ou d'autres consignes demandent une nouvelle recette.</li><li>Les empreintes montrent qu'un contenu a changé. Elles ne prouvent ni qui a signé, ni quand.</li></ul>
<h2>Signatures</h2><div class="signatures">${(d?.signataires.length ? d.signataires : [{ nom: "", fonction: "" }]).map((s) => `<div>${s.nom ? `<b>${x(s.nom)}</b><br>${x(s.fonction)}<br>${jour(d!.le)}` : "Nom, fonction, date"}</div>`).join("")}</div>
<p class="gris" style="margin-top:28px;font-size:12.5px">Établi avec RECETTE 1.1, github.com/Skysaks/Recette. © Florian Iglesias – All rights reserved</p></article>`;
}

export function motifLevee(r: Recette): string {
  const l = conclureLevee(r), n = r.levee!.echantillon.length;
  if (l.issue === "en-cours") return `${pl(l.restants, "cas", "cas")} à rejouer ou à juger avant de conclure.`;
  if (l.issue === "a-refaire") return `La version ${r.agent.version} échoue sur ${pl(new Set(l.nouveaux.map((e) => e.cas)).size, "cas qui passait", "cas qui passaient")} : une recette complète est nécessaire.`;
  const suite = `Aucun échec nouveau sur ${pl(n, "autre cas tiré", "autres cas tirés")} au sort.`;
  return l.issue === "levees" ? `Tous les cas en réserve passent avec la version ${r.agent.version}. ${suite}` : `${pl(l.reserves.filter((q) => !q.levee).length, "réserve reste ouverte", "réserves restent ouvertes")}. ${suite}`;
}
function leveeHtml(r: Recette): string {
  const l = conclureLevee(r), v = r.levee!;
  return `<h2>Réserves reprises du procès-verbal du ${jour(v.de.le)}, version ${x(v.de.version)}</h2><table class="regles"><thead><tr><th>Réserve</th><th>Issue</th></tr></thead><tbody>${l.reserves.map((q) => `<tr><td>${x(q.reserve.id)}, règle ${x(q.reserve.regle)}. ${x(q.reserve.motif)}</td><td data-t="Issue">${q.levee ? "Levée" : "Ouverte"}. ${x(q.raison)}</td></tr>`).join("")}</tbody></table>
<p class="gris" style="margin-top:10px">Cas rejoués : ${x(v.concernes.join(", "))}. Échantillon tiré au sort parmi les autres : ${x(v.echantillon.join(", ") || "aucun")}. Un échantillon de ${v.echantillon.length} laisse passer ${Math.round(chanceDeManquer(v.echantillon.length) * 100)} fois sur 100 une régression qui toucherait un cas sur dix. La levée atteste la correction, elle ne prouve pas à nouveau les taux.</p>`;
}

export const documentPv = (r: Recette): string => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(`Procès-verbal, ${r.agent.nom}, version ${r.agent.version}`)}</title><style>body{margin:0;padding:clamp(20px,5vw,56px);background:#fff}@media print{body{padding:0}}${CSS_PV}</style></head><body><main>${proces(r)}</main></body></html>
`;
