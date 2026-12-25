// Ce que l'anglais change au-delà de l'écran : la langue de départ, le procès-verbal, et ce qu'il ne doit jamais toucher.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { FRANCAIS } from "./anglais.mjs";

const PAGE = new URL("../../dist/recette.html", import.meta.url).href;

test.describe("navigateur anglais", () => {
  test.use({ locale: "en-US" });
  test("s'ouvre en anglais ; le procès-verbal aussi, réponses exactes exceptées", async ({ page }) => {
    await page.goto(`${PAGE}#exemple=service-client:v3`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#panneau h2").first()).toHaveText("Go-live with reservations");
    await page.click("[data-a=voir-pv]");
    const [d] = await Promise.all([page.waitForEvent("download"), page.click("[data-a=telecharger-pv]")]);
    expect(d.suggestedFilename()).toMatch(/^acceptance-report-shop-assistant/);
    const html = readFileSync(await d.path(), "utf8");
    expect(html).toContain('lang="en"');
    const reste = html.replace(/<style[\s\S]*?<\/style>|<span translate="no"[\s\S]*?<\/span>|<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, "\n").split("\n").filter((l) => FRANCAIS.test(l));
    expect(reste).toEqual([]);
  });
});

test("une recette déjà éprouvée ne change pas quand l'écran change de langue : ses empreintes tiennent", async ({ page }) => {
  await page.goto(`${PAGE}#exemple=service-client:v3`);
  await page.click("[data-v=juger][role=tab]");
  await page.click("[data-a=filtre][data-v=toutes]");
  await page.click("[data-a=juger][data-v=conforme]"); // devient une recette à soi
  const lire = () => page.evaluate(() => JSON.parse(localStorage.getItem("recette/dossiers")!)[0].recette);
  const avant = await lire();
  await page.locator("[data-langue]").first().evaluate((b: HTMLElement) => b.click());
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await lire()).toEqual(avant);
  await page.click("[data-v=decider][role=tab]");
  await expect(page.locator("#panneau")).not.toContainText("no longer match their fingerprint");
});
