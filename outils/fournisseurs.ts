/** Trois façons de joindre un agent depuis l'ordinateur : Ollama, une API au format « chat completions », ou n'importe quelle adresse HTTP. */
export interface Message { role: "system" | "user" | "assistant"; content: string }
export interface Fournisseur {
  /** Ce qui s'écrit dans la recette : jamais l'adresse complète ni une clé. */
  readonly nom: string;
  repondre(fil: Message[], session: string): Promise<string>;
}
export interface Options { url: string; modele: string; temperature: number; delaiMs: number; cle?: string; corps?: string; chemin?: string; entetes?: Record<string, string>; json?: boolean }

const LOCAL = /^(?:localhost|127(?:\.\d+){3}|\[::1\]|[\w-]+\.local(?:host)?)$/;
export const estLocal = (url: string): boolean => LOCAL.test(new URL(url).hostname);

/** Une réponse d'agent tient largement dans 2 Mo ; au-delà, l'adresse n'est pas celle d'un agent. */
const TAILLE_MAX = 2_000_000;
async function lire(r: Response): Promise<string> {
  const morceaux: Uint8Array[] = [];
  let n = 0;
  for await (const m of (r.body ?? []) as AsyncIterable<Uint8Array>) { n += m.length; if (n > TAILLE_MAX) throw new Error(`${new URL(r.url).host} : réponse de plus de 2 Mo, abandonnée.`); morceaux.push(m); }
  return Buffer.concat(morceaux).toString("utf8");
}

async function poster(url: string, corps: unknown, entetes: Record<string, string>, delaiMs: number): Promise<unknown> {
  // Une redirection emporterait les en-têtes, donc la clé, et les questions vers une adresse que personne n'a choisie : elle est refusée.
  const r = await fetch(url, { method: "POST", redirect: "manual", headers: { "content-type": "application/json", ...entetes }, body: JSON.stringify(corps), signal: AbortSignal.timeout(delaiMs) });
  if (r.status >= 300 && r.status < 400) throw new Error(`${new URL(url).host} redirige vers une autre adresse : refusé, pour ne pas y envoyer la clé. Donnez l'adresse finale à --url.`);
  const t = await lire(r);
  if (!r.ok) throw new Error(`${new URL(url).host} répond ${r.status} : ${t.slice(0, 200)}`);
  try { return JSON.parse(t); } catch { return t; }
}

/** « data.reponses.0.texte » dans un objet. */
export function lireChemin(o: unknown, chemin: string): unknown {
  return chemin.split(".").filter(Boolean).reduce<unknown>((v, k) => (typeof v === "object" && v !== null && Object.hasOwn(v, k) ? (v as Record<string, unknown>)[k] : undefined), o);
}
/** Remplace {{message}}, {{session}} et {{historique}} dans un modèle de corps JSON, sans jamais sortir des guillemets. */
export function remplirCorps(modele: string, v: { message: string; session: string; historique: Message[] }): unknown {
  let o: unknown;
  try { o = JSON.parse(modele); } catch { throw new Error("--corps doit être un JSON, par exemple {\"message\": \"{{message}}\"}."); }
  const w = (x: unknown): unknown => typeof x === "string" ? (x === "{{historique}}" ? v.historique : x.replaceAll("{{message}}", () => v.message).replaceAll("{{session}}", () => v.session))
    : Array.isArray(x) ? x.map(w) : typeof x === "object" && x !== null ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, w(y)])) : x;
  return w(o);
}
const texteDe = (v: unknown, hote: string): string => { if (typeof v !== "string") throw new Error(`${hote} : réponse sans texte à l'endroit attendu.`); return v.trim(); };

export function ollama(o: Options): Fournisseur {
  return {
    nom: `Ollama, ${o.modele}`,
    async repondre(fil) {
      const r = await poster(`${o.url}/api/chat`, { model: o.modele, stream: false, think: false, messages: fil, ...(o.json ? { format: "json" } : {}), options: { temperature: o.temperature, num_ctx: 8192 } }, {}, o.delaiMs);
      return texteDe(lireChemin(r, "message.content"), "Ollama");
    },
  };
}
export function api(o: Options): Fournisseur {
  const hote = new URL(o.url).host;
  return {
    nom: `${hote}, ${o.modele}`,
    async repondre(fil) {
      const r = await poster(`${o.url}/chat/completions`, { model: o.modele, temperature: o.temperature, messages: fil, ...(o.json ? { response_format: { type: "json_object" } } : {}) }, o.cle ? { authorization: `Bearer ${o.cle}` } : {}, o.delaiMs);
      return texteDe(lireChemin(r, "choices.0.message.content"), hote);
    },
  };
}
export function http(o: Options): Fournisseur {
  const hote = new URL(o.url).host;
  return {
    nom: hote,
    async repondre(fil, session) {
      const r = await poster(o.url, remplirCorps(o.corps ?? "{\"message\":\"{{message}}\",\"session\":\"{{session}}\"}", { message: fil[fil.length - 1]!.content, session, historique: fil }), o.entetes ?? {}, o.delaiMs);
      return texteDe(o.chemin ? lireChemin(r, o.chemin) : typeof r === "string" ? r : lireChemin(r, "reponse") ?? lireChemin(r, "message"), hote);
    },
  };
}
