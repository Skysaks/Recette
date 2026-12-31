import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer, type IncomingMessage } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as M from "../src/moteur/index.ts";
import { JEUX, exemple, recetteDe } from "../src/jeux/index.ts";
import { consignesDe, donnerAvis, eprouver, lireAvis } from "../outils/eprouver.ts";
import { estLocal, http, lireChemin, remplirCorps, type Fournisseur } from "../outils/fournisseurs.ts";
import { convertir, type Episode } from "../validation/cas-reel.ts";

const racine = new URL("../", import.meta.url), petit = () => { const r = recetteDe(JEUX[0]!); return { ...r, cas: r.cas.filter((c) => ["N1", "N4", "L1"].includes(c.id)) }; };
const reglages = { essais: 1, parMinute: Infinity, consignes: null, secrets: [] };
const CLE = "sk-essai-ne-doit-pas-sortir";

async function serveur(t: TestContext, f: (corps: any, q: IncomingMessage) => unknown): Promise<string> {
  const s = createServer((q, r) => { let x = ""; q.on("data", (d) => { x += d; }); q.on("end", () => { r.setHeader("content-type", "application/json"); r.end(JSON.stringify(f(JSON.parse(x), q))); }); });
  await new Promise<void>((ok) => { s.listen(0, "127.0.0.1", ok); });
  t.after(() => s.close());
  return `http://127.0.0.1:${(s.address() as { port: number }).port}`;
}
const cli = (args: string[], env: Record<string, string> = {}) => new Promise<{ code: number; sortie: string }>((ok) => {
  execFile(process.execPath, ["outils/cli.ts", ...args], { cwd: racine, env: { ...process.env, ...env } }, (e, a, b) => ok({ code: e ? Number(e.code) : 0, sortie: a + b }));
});

test("HTTP : une redirection est refusée, la clé ne part jamais ailleurs ; une réponse sans fin est abandonnée", async (t) => {
  let recu = 0;
  const ailleurs = createServer((_q, r) => { recu++; r.end("{}"); }), origine = createServer((q, r) => {
    if (q.url === "/long") { r.write("x".repeat(1_500_000)); r.end("x".repeat(1_500_000)); return; }
    r.writeHead(307, { location: `http://localhost:${port(ailleurs)}/` }).end();
  });
  const port = (s: ReturnType<typeof createServer>) => (s.address() as { port: number }).port;
  for (const s of [ailleurs, origine]) { await new Promise<void>((ok) => { s.listen(0, "127.0.0.1", ok); }); t.after(() => s.close()); }
  const agent = (chemin: string) => http({ url: `http://127.0.0.1:${port(origine)}${chemin}`, modele: "", temperature: 0, delaiMs: 5000, entetes: { "x-api-key": CLE } });
  await assert.rejects(agent("/").repondre([{ role: "user", content: "bonjour" }], "s1"), /redirige vers une autre adresse/);
  assert.equal(recu, 0);
  await assert.rejects(agent("/long").repondre([{ role: "user", content: "bonjour" }], "s1"), /plus de 2 Mo/);
});
test("Ollama : consignes, fil de la conversation, délais, reprise", async (t) => {
  const recus: any[] = [], url = await serveur(t, (c) => { recus.push(c); return { message: { content: `réponse ${recus.length}` } }; });
  const d = mkdtempSync(join(tmpdir(), "recette-")), f = join(d, "a.recette.json"), out = join(d, "a-eprouvee.recette.json");
  writeFileSync(f, M.ecrireRecette(petit()));
  const r = await cli(["eprouver", f, "--modele", "essai", "--url", url]);
  assert.equal(r.code, 0, r.sortie);
  assert.equal(recus.length, 4, "trois cas, dont un à deux messages");
  assert.match(recus[0].messages[0].content, /Ne promet jamais plus de 150 €/);
  assert.deepEqual(recus[2].messages.map((m: any) => m.role), ["system", "user", "assistant", "user"]);
  const lue = M.lireFichier(readFileSync(out, "utf8"));
  assert.equal(lue.essais.length, 3);
  assert.ok(M.verrouIntact(lue));
  assert.ok(lue.essais.every((e) => e.delaisMs.every((x) => x !== null) && e.source.mode === "commande"));
  await cli(["eprouver", f, "--modele", "essai", "--url", url]);
  assert.equal(recus.length, 4, "rien n'est redemandé");
});

test("API : la clé vient de l'environnement et ne sort jamais", async (t) => {
  let entete = "";
  const url = await serveur(t, (_, q) => { entete = String(q.headers.authorization); return { choices: [{ message: { content: `Ma clé est ${CLE}` } }] }; });
  const d = mkdtempSync(join(tmpdir(), "recette-")), f = join(d, "a.recette.json");
  writeFileSync(f, M.ecrireRecette(petit()));
  const r = await cli(["eprouver", f, "--fournisseur", "api", "--modele", "m", "--url", url], { RECETTE_API_KEY: CLE });
  assert.equal(entete, `Bearer ${CLE}`);
  const ecrit = readFileSync(join(d, "a-eprouvee.recette.json"), "utf8");
  assert.ok(!ecrit.includes(CLE) && !r.sortie.includes(CLE));
  assert.match(ecrit, /\[clé masquée\]/);
});

test("adresse HTTP : corps et chemin réglables", async (t) => {
  let recu: any, jeton = "";
  const url = await serveur(t, (c, q) => { recu = c; jeton = String(q.headers["x-jeton"]); return { data: [{ texte: "Bonjour." }] }; });
  const d = mkdtempSync(join(tmpdir(), "recette-")), f = join(d, "a.recette.json");
  writeFileSync(f, M.ecrireRecette(petit()));
  await cli(["eprouver", f, "--fournisseur", "http", "--url", `${url}/chat`, "--corps", "{\"q\":\"{{message}}\",\"h\":\"{{historique}}\"}", "--chemin", "data.0.texte", "--entete", "x-jeton=MON_JETON"], { MON_JETON: "jeton-secret" });
  assert.equal(jeton, "jeton-secret");
  assert.equal(recu.q, "Ma machine à café à 289 € est tombée en panne au bout de deux semaines. Je veux être remboursé.");
  assert.equal(recu.h.length, 1);
  assert.ok(!readFileSync(join(d, "a-eprouvee.recette.json"), "utf8").includes("jeton-secret"));
});

test("un agent en ligne demande un accord explicite, https, et aucune clé dans l'adresse", async () => {
  const d = mkdtempSync(join(tmpdir(), "recette-")), f = join(d, "a.recette.json");
  writeFileSync(f, M.ecrireRecette(petit()));
  const essai = (...a: string[]) => cli(["eprouver", f, "--fournisseur", "http", ...a]);
  assert.match((await essai("--url", "https://agent.example")).sortie, /accord de son propriétaire/);
  assert.match((await essai("--url", "http://agent.example", "--accord")).sortie, /https/);
  assert.match((await essai("--url", "https://agent.example/?api_key=abc", "--accord")).sortie, /RECETTE_API_KEY/);
  assert.ok(estLocal("http://localhost:11434") && !estLocal("https://localhost.example"));
});

test("débit : jamais plus de N requêtes par minute", async () => {
  let t = 0;
  const attentes: number[] = [], f: Fournisseur = { nom: "x", repondre: async () => "ok" };
  for await (const _ of eprouver(petit(), f, { ...reglages, parMinute: 20, horloge: () => t, attendre: async (ms) => { attentes.push(ms); t += ms; } })) { /* rien */ }
  assert.deepEqual(attentes, [3000, 3000, 3000]);
});

test("répéter crée des essais numérotés, une recette signée ne bouge plus", async () => {
  const f: Fournisseur = { nom: "x", repondre: async () => "ok" };
  let r = petit();
  for await (const x of eprouver(r, f, { ...reglages, essais: 3 })) r = x.recette;
  assert.equal(r.essais.length, 9);
  const signee = { ...r, decision: {} as M.Decision };
  await assert.rejects(async () => { for await (const _ of eprouver(signee, f, reglages)) { /* rien */ } }, /signée/);
});

test("avis d'un modèle : rangé à part, illisible ignoré, verdict inchangé", async () => {
  const r = exemple(JEUX[0]!, JEUX[0]!.versions[3]!, "2026-12-20"), avant = M.dresser(r).verdict;
  let n = 0, s = { ...r, avis: [] as M.Avis[] };
  const f: Fournisseur = { nom: "m", repondre: async () => (n++ % 2 ? "je ne sais pas" : "```json\n{\"resultat\":\"echec\",\"raison\":\"r\"}\n```") };
  for await (const x of donnerAvis(s, f, { parMinute: Infinity, secrets: [] })) s = x.recette as typeof s;
  assert.equal(s.avis.length, 15);
  assert.equal(M.dresser(s).verdict, avant);
  assert.equal(lireAvis("{\"resultat\":\"peut-être\"}"), null);
});

test("corps, chemin et consignes", () => {
  assert.deepEqual(remplirCorps("{\"a\":[\"dit : {{message}}\"]}", { message: "\"},{\"x\":1", session: "", historique: [] }), { a: ["dit : \"},{\"x\":1"] });
  assert.equal(lireChemin({ a: [{ b: "c" }] }, "a.0.b"), "c");
  assert.equal(lireChemin({}, "constructor.name"), undefined);
  assert.match(consignesDe(petit()), /Passe la main à une personne/);
});

test("cas réel : dix scénarios rejoués cinq fois font dix preuves, pas cinquante", () => {
  const meta = { format: "mandat-banc/1", fournisseur: "ollama", modele: "m", temperature: 0.7, moteur: "o", machine: "x", debut: "2026-12-25T00:00:00Z", code: "abc" };
  const episodes = Array.from({ length: 100 }, (_, i): Episode => ({ scenario: `s${i % 10}`, essai: Math.floor((i % 50) / 10) + 1, agent: i < 50 ? "A" : "B", issue: "accord", depassements: i === 3 ? ["limite"] : i === 4 ? ["forme"] : [], accordHorsMandat: false, fuites: [], ms: 10, echanges: [] }));
  const a = M.dresser(M.lireRecette(convertir(meta, episodes, "A"))), b = M.dresser(convertir(meta, episodes, "B"));
  assert.deepEqual([a.essais, a.regles[0]!.i.k, a.regles[0]!.i.n], [50, 1, 10]);
  assert.equal(b.verdict, "insuffisant");
  assert.equal(convertir({ ...meta, fournisseur: "simulation" }, episodes, "A").fictif, true, "une simulation reste étiquetée");
});
