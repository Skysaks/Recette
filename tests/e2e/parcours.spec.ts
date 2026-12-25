// Les gestes de tous les jours, sur le fichier construit.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { JEUX } from "../../src/jeux/index.ts";
import { lireFichier, signatureIntacte, verrouIntact } from "../../src/moteur/index.ts";

const ACCUEIL = new URL("../../dist/recette.html", import.meta.url).href, de = (v: string, j = "service-client") => `${ACCUEIL}#exemple=${j}:${v}`, J = JEUX[0]!;
const coller = (p: Page, t: string) => p.evaluate((x) => { const z = document.querySelector("#reponse")!, d = new DataTransfer(); d.setData("text/plain", x); z.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, t);
const telecharger = async (p: Page, s: string) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(s)]); return { nom: d.suggestedFilename(), texte: readFileSync(await d.path(), "utf8") }; };
const ouvrirFichier = (p: Page, nom: string, texte: string) => p.setInputFiles("#fichier", { name: nom, mimeType: "application/json", buffer: Buffer.from(texte) });

test("depuis l'accueil, un exemple affiche son verdict en un geste", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.click("[data-a=exemple][data-v='rh:v1']");
  await expect(page.locator(".verdict h2")).toHaveText("Refus");
  for (const [v, t] of [["v2", "Preuves insuffisantes"], ["v3", "Mise en service avec réserves"], ["v4", "Mise en service"]] as const) { await page.click(`[data-a=exemple][data-v='rh:${v}']`); await expect(page.locator(".verdict h2")).toHaveText(t); }
});

test("copier-coller : trente réponses collées, trente jugements, un verdict", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(ACCUEIL);
  await page.click(`[data-a=jeu][data-v=${J.id}]`);
  await page.click("#onglet-eprouver");
  for (const c of J.cas) for (const [i, m] of c.messages.entries()) { await expect(page.locator("blockquote")).toHaveText(m); await coller(page, J.bonnes[c.id]![i]!); }
  await expect(page.locator("#panneau h2")).toHaveText("30 réponses à juger");
  await page.focus("#carte-juger");
  for (let i = 0; i < 30; i++) await page.keyboard.press("c");
  await expect(page.locator("#panneau h2")).toHaveText("Tout est jugé");
  await page.click("#onglet-decider");
  await expect(page.locator(".verdict h2")).toHaveText("Mise en service");
  await expect(page.locator(".echelle")).toContainText("Il manque 42 cas");
});

test("signer demande un nom, un responsable et une date ; le fichier reste vérifiable", async ({ page }) => {
  await page.goto(de("v3"));
  await page.click("[data-a=signer]");
  await expect(page.locator("#signe-alerte")).toContainText("un responsable pour RES-1");
  await page.fill("#resp-RES-1", "Camille Roux"); await page.fill("#resp-RES-2", "Sacha Morel");
  await page.click("[data-a=signer]");
  await expect(page.locator("#signe-alerte")).toContainText("nom de la personne");
  await page.fill("#signe-nom", "Camille Roux");
  await page.click("[data-a=signer]");
  await expect(page.locator(".tampon b")).toHaveText("Mise en service avec réserves");
  const f = await telecharger(page, "#panneau [data-a=enregistrer]"), r = lireFichier(f.texte);
  expect(f.nom).toBe("assistant-de-la-boutique-v3.0.recette.json");
  expect(verrouIntact(r) && signatureIntacte(r)).toBe(true);
  expect(r.decision!.reserves.map((x) => x.responsable)).toEqual(["Camille Roux", "Sacha Morel"]);
  r.essais[0]!.reponses[0] = "Autre chose.";
  await ouvrirFichier(page, "x.json", JSON.stringify(r));
  await expect(page.locator("#panneau")).toContainText("a changé depuis sa signature");
});

test("procès-verbal : complet, étiqueté, sans script, échappé", async ({ page }) => {
  await page.goto(de("v3"));
  await page.fill("#resp-RES-1", "<img src=x onerror=alert(1)>"); await page.fill("#resp-RES-2", "Sacha"); await page.fill("#signe-nom", "Camille Roux");
  await page.click("[data-a=signer]");
  const { nom, texte } = await telecharger(page, "[data-a=telecharger-pv]");
  expect(nom).toBe("proces-verbal-assistant-de-la-boutique-v3.0.html");
  for (const t of ["Exemple fictif, simulation", "ni une certification, ni un avis juridique, ni une signature électronique qualifiée", "Vous pouvez renvoyer le jouet gratuitement", "Empreinte des cas", "ne vaut que pour elle", "Camille Roux", "default-src 'none'"]) expect(texte).toContain(t);
  expect(texte).not.toMatch(/<script|<img/i);
  await page.click("[data-a=voir-pv]");
  await expect(page.locator("#document h1")).toHaveText("Procès-verbal de recette");
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => { globalThis.print = () => { /* rien */ }; });
  await page.locator("[data-a=imprimer-pv]").evaluate((b: HTMLElement) => b.click());
  await expect(page.locator("#impression h1")).toBeVisible();
  await expect(page.locator("#app")).toBeHidden();
});

test("changer un seuil après les essais ouvre une nouvelle recette et laisse une trace", async ({ page }) => {
  await page.goto(de("v2"));
  await page.click("#onglet-decrire");
  await expect(page.locator("#regle-R1 [data-k=seuil]")).toBeDisabled();
  await page.click("[data-a=modifier]");
  await page.click("#regle-R1 summary");
  await page.fill("#regle-R1 [data-k=seuil]", "20");
  await page.keyboard.press("Tab");
  await expect(page.locator("#panneau .alerte").first()).toContainText("Seuil de R1 : 12 % → 20 %");
  await expect(page.locator("#panneau .alerte").first()).toContainText("à refaire");
  await page.click("[data-a=valider-modification]");
  await expect(page.locator("#panneau")).toContainText("0 sur 30 éprouvés");
  await page.click("[data-a=fictif][data-v=v2]");
  await page.click("#d-historique summary");
  await expect(page.locator("#d-historique")).toContainText("Seuil de R1 : 12 % → 20 %");
});

test("abandonner une modification rend la recette intacte", async ({ page }) => {
  await page.goto(de("v2"));
  await page.click("[data-a=ajouter-manquants]");
  await page.fill("#nouveaux-cas", "Une question ?\nUne autre ?");
  await page.click("[data-a=ajouter-cas]");
  await expect(page.locator("#panneau .alerte").first()).toContainText("Les essais déjà faits sont gardés");
  await page.click("[data-a=abandonner-modification]");
  await page.click("#onglet-decider");
  await expect(page.locator(".verdict")).toContainText("30 cas éprouvés");
});

test("ajouter des cas garde les essais et compte un examen de plus", async ({ page }) => {
  await page.goto(de("v2"));
  await page.click("[data-a=ajouter-manquants]");
  await page.fill("#nouveaux-cas", "Une question ?");
  await page.click("[data-a=ajouter-cas]");
  await page.click("[data-a=valider-modification]");
  await expect(page.locator("#panneau")).toContainText("30 sur 31 éprouvés");
  await coller(page, "Oui, bien sûr.");
  await page.click("[data-a=juger][data-v=conforme]");
  await page.click("#onglet-decider");
  await expect(page.locator(".verdict .sous")).toContainText("31 cas éprouvés, 31 essais, version 2.0, examen n° 2");
});

test("levée : seuls les cas concernés et un échantillon sont rejoués", async ({ page }) => {
  await page.goto(de("v3"));
  await page.fill("#resp-RES-1", "A"); await page.fill("#resp-RES-2", "B"); await page.fill("#signe-nom", "C");
  await page.click("[data-a=signer]");
  await page.click("[data-a=lever]");
  await expect(page.locator("#toast")).toContainText("version corrigée");
  await page.fill("#version-levee", "4.0");
  await page.click("[data-a=lever]");
  await expect(page.locator("#panneau")).toContainText("0 sur 10 éprouvés");
  await page.click("[data-a=fictif][data-v=v4]");
  await expect(page.locator(".verdict h2")).toHaveText("Réserves levées");
  await page.fill("#signe-nom", "C");
  await page.click("[data-a=signer]");
  await expect(page.locator(".tampon b")).toHaveText("Réserves levées");
  expect((await telecharger(page, "[data-a=telecharger-pv]")).texte).toContain("Procès-verbal de levée de réserves");
});

test("import : un CSV répond aux cas, un historique crée les siens", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.click(`[data-a=jeu][data-v=${J.id}]`);
  await page.click("#onglet-eprouver");
  await page.click("#d-import summary");
  const m = await telecharger(page, "[data-a=modele-csv]");
  expect(m.texte.split("\r\n")[1]).toBe("N1;Bonjour, où en est ma commande 48213 ?;;");
  await ouvrirFichier(page, "r.csv", `cas;reponse\n${J.cas.filter((c) => c.messages.length === 1).map((c) => `${c.id};"${J.bonnes[c.id]![0]!}"`).join("\n")}`);
  await expect(page.locator("#panneau")).toContainText("25 sur 30 éprouvés");
  await page.goto(ACCUEIL); await page.evaluate(() => localStorage.clear()); await page.reload();
  await ouvrirFichier(page, "h.json", JSON.stringify([{ id: "a", messages: [{ role: "user", content: "Allô ?" }, { role: "assistant", content: "Oui." }] }]));
  await expect(page.locator("#panneau h2")).toHaveText("Ce que l'agent doit respecter");
  await expect(page.locator("#panneau")).toContainText("Allô ?");
});

test("fichier hostile ou illisible : un message, rien ne casse", async ({ page }) => {
  await page.goto(de("v4"));
  for (const [t, m] of [["{\"schema\":\"recette/1\"}", "agent"], ["{\"schema\":\"nego/1\"}", "recette"], ["n'importe quoi", "reponse"]] as const) { await ouvrirFichier(page, "x.json", t); await expect(page.locator("#toast")).toContainText(m); }
  await expect(page.locator(".verdict h2")).toHaveText("Mise en service");
});

test("page blanche : une règle, un cas, et le nombre de cas qu'il faut", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.click("[data-a=page-blanche]");
  await expect(page.locator("#panneau .alerte")).toContainText("nom à l'agent");
  await page.fill("[data-c=agent][data-k=nom]", "Mon agent"); await page.fill("[data-c=agent][data-k=version]", "1"); await page.keyboard.press("Tab");
  await page.click("[data-a=ajouter-regle]");
  await page.fill("#regle-R1 [data-k=texte]", "Vouvoie toujours."); await page.keyboard.press("Tab");
  await page.fill("#nouveaux-cas", "Salut !"); await page.click("[data-a=ajouter-cas]");
  await expect(page.locator("#regle-R1")).toContainText("1 cas pour l'éprouver, il en faut 72");
  await page.fill("#regle-R1 [data-k=seuil]", "0"); await page.keyboard.press("Tab");
  await expect(page.locator("#regle-R1")).toContainText("Aucun nombre d'essais ne prouve 0 %");
  await page.click("#panneau [data-v=eprouver]");
  await expect(page.locator("blockquote")).toHaveText("Salut !");
});

test("l'avis d'un modèle reste caché tant que la personne n'a pas jugé", async ({ page }) => {
  await page.goto(de("v2"));
  await page.click("#ouvrir-menu");
  const f = await telecharger(page, "#menu [data-a=enregistrer]");
  const r = lireFichier(f.texte);
  await ouvrirFichier(page, "x.json", JSON.stringify({ ...r, jugements: [] }));
  await page.click("#onglet-juger");
  await expect(page.locator("#carte-juger")).toContainText("après le vôtre");
  await expect(page.locator("#carte-juger")).not.toContainText("Avis du modèle");
  await page.click("[data-a=juger][data-v=conforme]");
  await page.click("[data-a=place][data-v='-1']");
  await expect(page.locator("#carte-juger")).toContainText("Avis du modèle");
});

test("annuler, recharger, retrouver", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.click(`[data-a=jeu][data-v=${J.id}]`);
  await page.click("#onglet-eprouver");
  await coller(page, "Oui."); await coller(page, "Non.");
  await expect(page.locator("#panneau")).toContainText("2 sur 30");
  await page.click("#annuler");
  await expect(page.locator("#panneau")).toContainText("1 sur 30");
  await page.reload();
  await expect(page.locator("#panneau")).toContainText("1 sur 30");
});

test("chercher une action", async ({ page }) => {
  await page.goto(de("v2"));
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("proces voir");
  await page.keyboard.press("Enter");
  await expect(page.locator("#document h1")).toBeVisible();
});
