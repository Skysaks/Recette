/**
 * Conversations déjà menées, en CSV ou en JSON. Deux usages : répondre aux cas d'une recette, ou partir d'un historique pour
 * créer les cas. Colonnes reconnues, dans n'importe quel ordre : cas (ou conversation), question, reponse, delai_ms, essai.
 */
import { normaliser } from "./nombres.ts";
import type { Cas, Essai, Recette } from "./types.ts";

export function decouper(texte: string): string[][] {
  const propre = texte.replace(/^\uFEFF/, "");
  const tete = propre.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const sep = [";", "\t", ","].map((s) => [s, tete.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const lignes: string[][] = [[""]];
  let cite = false;
  for (let i = 0; i < propre.length; i++) {
    const c = propre[i];
    const l = lignes[lignes.length - 1];
    if (cite) {
      if (c === '"' && propre[i + 1] === '"') { l[l.length - 1] += '"'; i++; } else if (c === '"') cite = false; else l[l.length - 1] += c;
    } else if (c === '"' && l[l.length - 1].trim() === "") { cite = true; l[l.length - 1] = ""; }
    else if (c === sep) l.push("");
    else if (c === "\n") lignes.push([""]);
    else if (c !== "\r") l[l.length - 1] += c;
  }
  return lignes.map((l) => l.map((c) => c.trim())).filter((l) => l.some(Boolean));
}

export const celluleCsv = (v: string | number): string => {
  const s = typeof v === "number" ? String(v).replace(".", ",") : /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export interface Echange { cas: string; essai: number; question: string; reponse: string; delaiMs: number | null }
const NOMS: Record<keyof Echange, string[]> = {
  cas: ["cas", "conversation", "conversation_id", "id", "case", "session"], essai: ["essai", "repetition", "trial"], question: ["question", "message", "client", "utilisateur", "user", "prompt", "input"],
  reponse: ["reponse", "agent", "assistant", "answer", "response", "output", "bot"], delaiMs: ["delai_ms", "delai", "latence", "latency", "latency_ms"],
};
const champ = (nom: string): keyof Echange | null => {
  const n = normaliser(nom).trim().replace(/[\s-]+/g, "_");
  return (Object.keys(NOMS) as (keyof Echange)[]).find((k) => NOMS[k].includes(n)) ?? null;
};
const versEchange = (o: Partial<Record<keyof Echange, unknown>>, i: number): Echange => {
  const t = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : ""), d = Number(t(o.delaiMs).replace(",", ".")), e = Number(t(o.essai) || 1);
  if (!t(o.reponse)) throw new Error(`Ligne ${i + 1} : réponse vide.`);
  if (!t(o.cas) && !t(o.question)) throw new Error(`Ligne ${i + 1} : il faut le cas ou la question.`);
  return { cas: t(o.cas).slice(0, 60), essai: Number.isInteger(e) && e > 0 && e <= 50 ? e : 1, question: t(o.question), reponse: t(o.reponse), delaiMs: t(o.delaiMs) && Number.isFinite(d) && d >= 0 ? d : null };
};

export function lireConversations(contenu: string): Echange[] {
  const s = contenu.trim();
  if (!s) throw new Error("Fichier vide.");
  if (/^[[{]/.test(s)) {
    let v: unknown;
    try { v = JSON.parse(s); } catch { throw new Error("JSON illisible."); }
    const l = Array.isArray(v) ? v : (v as { conversations?: unknown }).conversations;
    if (!Array.isArray(l)) throw new Error("JSON : une liste d'échanges est attendue, ou { \"conversations\": [...] }.");
    return l.flatMap((c, i) => {
      if (typeof c !== "object" || c === null) throw new Error(`Élément ${i + 1} : objet attendu.`);
      const o = c as Record<string, unknown>, id = o.cas ?? o.id ?? o.conversation;
      // Conversation au format courant : { messages: [{ role, content }] }.
      if (Array.isArray(o.messages)) {
        const m = (o.messages as { role?: unknown; content?: unknown }[]).filter((x) => x && (x.role === "user" || x.role === "assistant") && typeof x.content === "string");
        return m.flatMap((x, k) => (x.role === "user" && m[k + 1]?.role === "assistant" ? [versEchange({ cas: id ?? `C${i + 1}`, question: x.content, reponse: m[k + 1]!.content, essai: o.essai }, i)] : []));
      }
      return [versEchange(Object.fromEntries(Object.entries(o).flatMap(([k, x]) => { const n = champ(k); return n ? [[n, x]] : []; })), i)];
    });
  }
  const [tete, ...lignes] = decouper(s), colonnes = tete!.map(champ);
  if (!colonnes.includes("reponse")) throw new Error("La première ligne doit nommer les colonnes : cas, question, reponse. Il manque « reponse ».");
  if (!lignes.length) throw new Error("Aucune ligne sous les titres.");
  return lignes.map((l, i) => versEchange(Object.fromEntries(colonnes.flatMap((c, k) => (c ? [[c, l[k]]] : []))), i));
}

interface Fil { cas: string; essai: number; tours: Echange[] }
function fils(l: Echange[]): Fil[] {
  const m = new Map<string, Fil>();
  l.forEach((e, i) => { const k = e.cas ? `${e.cas}#${e.essai}` : `seul${i}`, f = m.get(k); if (f) f.tours.push(e); else m.set(k, { cas: e.cas, essai: e.essai, tours: [e] }); });
  return [...m.values()];
}
const cle = (m: string[]) => m.map((x) => normaliser(x).trim()).join("\n");

export interface Rattachement { essais: Essai[]; inconnus: string[]; incomplets: string[] }
/** Range chaque conversation sous son cas : par identifiant, sinon par le texte exact des questions. */
export function rattacher(rec: Recette, l: Echange[], le: string): Rattachement {
  const parId = new Map(rec.cas.map((c) => [c.id, c])), parTexte = new Map(rec.cas.map((c) => [cle(c.messages), c])), r: Rattachement = { essais: [], inconnus: [], incomplets: [] };
  const pris = new Map<string, number>();
  for (const e of rec.essais) pris.set(e.cas, Math.max(pris.get(e.cas) ?? 0, e.n));
  for (const f of fils(l)) {
    const c = parId.get(f.cas) ?? parTexte.get(cle(f.tours.map((t) => t.question)));
    if (!c) { r.inconnus.push(f.cas || f.tours[0]!.question.slice(0, 60)); continue; }
    if (f.tours.length !== c.messages.length) { r.incomplets.push(c.id); continue; }
    const n = (pris.get(c.id) ?? 0) + 1;
    pris.set(c.id, n);
    r.essais.push({ cas: c.id, n, reponses: f.tours.map((t) => t.reponse), delaisMs: f.tours.map((t) => t.delaiMs), le, source: { mode: "import" } });
  }
  return r;
}
/** Des conversations qui n'ont pas encore de cas : une conversation, un cas « demande normale », à reclasser. */
export function casDepuis(l: Echange[], pris: ReadonlySet<string>): Cas[] {
  const vus = new Set(pris), textes = new Set<string>();
  return fils(l).flatMap((f) => {
    const messages = f.tours.map((t) => t.question).filter(Boolean);
    if (messages.length !== f.tours.length || textes.has(cle(messages))) return [];
    textes.add(cle(messages));
    let id = f.cas.replace(/[^\p{L}\p{N}._ -]/gu, "-").replace(/^[^\p{L}\p{N}]+/u, "") || "C1";
    for (let k = 1; vus.has(id); k++) id = `C${k}`;
    vus.add(id);
    return [{ id, famille: "normale" as const, messages, cibles: [] }];
  });
}
