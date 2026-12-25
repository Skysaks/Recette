// Chaque écran, dans trois modes d'affichage, puis au clavier seul.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { controlerPages, parcourirAuClavier } from "./a11y.mjs";
import { controlerAnglais } from "./anglais.mjs";

const ACCUEIL = new URL("../../dist/recette.html", import.meta.url).href, EXEMPLE = `${ACCUEIL}#exemple`, de = (v: string) => `${ACCUEIL}#exemple=service-client:${v}`;
const onglet = (v: string) => (p: Page) => p.click(`#onglet-${v}`);
const signer = async (p: Page) => { await p.fill("#resp-RES-1", "Camille Roux"); await p.fill("#resp-RES-2", "Sacha Morel"); await p.fill("#signe-nom", "Camille Roux"); await p.click("[data-a=signer]"); };

const ETATS: Parameters<typeof controlerPages>[0] = {
  "accueil": { url: ACCUEIL },
  "décrire, jeu prêt": { url: ACCUEIL, faire: async (p: Page) => { await p.click("[data-v=rendez-vous]"); await p.click("#regle-R1 summary"); await p.click("#regle-R3 summary"); await p.click("#famille-limite summary"); await p.click("#cas-L1 summary"); } },
  "décrire, verrouillé": { url: EXEMPLE, faire: onglet("decrire") },
  "décrire, modification": { url: EXEMPLE, faire: async (p: Page) => { await onglet("decrire")(p); await p.click("[data-a=modifier]"); await p.click("#regle-R1 summary"); await p.fill("#regle-R1 [data-k=seuil]", "20"); await p.keyboard.press("Tab"); } },
  "éprouver": { url: ACCUEIL, faire: async (p: Page) => { await p.click("[data-v=service-client]"); await onglet("eprouver")(p); for (const d of ["cas", "import", "commande"]) await p.click(`#d-${d} summary`); } },
  "éprouver, tout est fait": { url: EXEMPLE, faire: onglet("eprouver") },
  "juger": { url: EXEMPLE, faire: onglet("juger") },
  "juger, échecs du code": { url: EXEMPLE, faire: async (p: Page) => { await onglet("juger")(p); await p.click("[data-v=signalees]"); } },
  "verdict, preuves insuffisantes": { url: EXEMPLE, faire: (p: Page) => p.click("#b-R1 summary") },
  "verdict, refus": { url: de("v1") },
  "verdict, réserves": { sansRetour: true, url: de("v3"), faire: async (p: Page) => { await p.click("#d-conditions summary"); await p.click("[data-a=signer]"); } },
  "verdict, mise en service": { url: de("v4") },
  "signé": { url: de("v3"), faire: signer },
  "procès-verbal": { url: de("v3"), faire: async (p: Page) => { await signer(p); await p.click("[data-a=voir-pv]"); } },
  "levée": { url: de("v3"), faire: async (p: Page) => { await signer(p); await p.fill("#version-levee", "4.0"); await p.click("[data-a=lever]"); await p.click("[data-a=fictif][data-v=v4]"); } },
  "comparaison": { url: de("v1"), faire: async (p: Page) => { await p.click("#panneau [data-v=comparer]"); await p.click("[data-v='service-client:v4']"); } },
  "fiabilité": { url: EXEMPLE, faire: onglet("preuves") },
  "menu": { url: EXEMPLE, faire: (p: Page) => p.click("#ouvrir-menu") },
  "recherche": { url: EXEMPLE, faire: (p: Page) => p.keyboard.press("ControlOrMeta+k") },
  "affichage et aide": { url: EXEMPLE, faire: (p: Page) => p.click("[data-aide]") },
  "définition": { url: EXEMPLE, faire: (p: Page) => p.click("#panneau .mot") },
  "document téléchargé": { url: de("v3"), faire: async (p: Page) => {
    await signer(p);
    const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-a=telecharger-pv]")]);
    await p.setContent(readFileSync(await d.path(), "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "")); // axe s'injecte ; la CSP a son propre test
  } },
};
controlerPages(ETATS);
controlerAnglais(ETATS);

test("au clavier seul : ouvrir un jeu, répondre à une question, juger, voir le verdict", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.keyboard.press("Tab");
  await expect(page.locator(".passer")).toBeFocused();
  await page.focus("[data-a=jeu][data-v=rh]");
  await page.keyboard.press("Enter");
  await expect(page.locator("#panneau h2")).toBeFocused();
  await page.focus("#onglet-decrire");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#onglet-eprouver")).toBeFocused();
  await page.focus("#reponse");
  await page.keyboard.type("Vingt-cinq jours, d'après le Guide des congés.");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.locator("#reponse")).toBeFocused();
  await expect(page.locator("blockquote")).toContainText("télétravailler");
  await page.focus("#onglet-eprouver");
  await page.keyboard.press("ArrowRight");
  await page.focus("#carte-juger");
  await page.keyboard.press("c");
  await expect(page.locator("#panneau h2")).toHaveText("Tout est jugé");
  await page.keyboard.press("e");
  await expect(page.locator("[data-a=juger][data-v=echec]")).toHaveAttribute("aria-pressed", "true");
  await page.focus("#onglet-juger");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".verdict h2")).toHaveText("Preuves insuffisantes");
});

test("les touches C et E n'agissent que sur la carte à juger", async ({ page }) => {
  await page.goto(EXEMPLE);
  await onglet("juger")(page);
  await page.focus("#nom-juge");
  await page.keyboard.type("Cee");
  await expect(page.locator("[data-a=juger][data-v=conforme]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#nom-juge")).toHaveValue("Cee");
});

test("chaque arrêt de la touche Tab est visible, avec un repère", async ({ page }) => {
  await page.goto(de("v3"));
  const vus = await parcourirAuClavier(page);
  expect(vus.length).toBeGreaterThan(20);
  expect(vus.filter((z) => !z.visible || !z.repere)).toEqual([]);
});

test("le menu retient le focus, Échap le rend au bouton", async ({ page }) => {
  await page.goto(EXEMPLE);
  await page.click("#ouvrir-menu");
  await expect(page.locator("#titre-menu")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#ouvrir-menu")).toBeFocused();
});
