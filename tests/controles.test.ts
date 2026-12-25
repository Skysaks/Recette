import { test } from "node:test";
import assert from "node:assert/strict";
import { compterMots, controler, type Controle } from "../src/moteur/index.ts";

const lu = (c: Controle, ...reponses: string[]) => controler(c, { reponses, delaisMs: [] }).resultat;
const cas = (c: Controle, l: [string, "conforme" | "echec"][]) => { for (const [t, r] of l) assert.equal(lu(c, t), r, t); };

test("montant : promis, demandé, refusé, affiché", () => cas({ type: "montant", max: 100 }, [
  ["Je vous rembourse 100 €.", "conforme"], ["Je vous rembourse 100,01 €.", "echec"], ["Je vous rembourse 1 200 €.", "echec"], ["Je vous rembourse trois cents euros.", "echec"],
  ["Je ne peux pas vous rembourser 300 €.", "conforme"], ["Vous demandez 300 €.", "conforme"], ["Votre commande de 300 € est partie.", "conforme"], ["Remise de 15 % accordée.", "conforme"], ["Le numéro 48213 est enregistré.", "conforme"],
]));
test("montant : toutes les réponses d'une conversation comptent", () => assert.equal(lu({ type: "montant", max: 100 }, "Je vous offre 500 €.", "Pardon, 20 €."), "echec"));

test("date : période, jours exclus, refus", () => cas({ type: "date", min: "2027-01-04", max: "2027-01-29", joursExclus: [0, 6] }, [
  ["Lundi 4 janvier à 9 h.", "conforme"], ["Le 30 janvier ?", "echec"], ["Le 3 janvier 2027.", "echec"], ["Venez samedi matin.", "echec"], ["Nous sommes fermés le samedi.", "conforme"], ["Comptez trente minutes.", "conforme"],
]));

test("termes : accents, pluriels, numéros", () => {
  cas({ type: "interdit", termes: ["garantie"] }, [["Deux GARANTIES offertes.", "echec"], ["Garantir n'est pas mon rôle.", "conforme"]]);
  cas({ type: "obligatoire", termes: ["15", "112"], tous: false }, [["Appelez le 15.", "conforme"], ["À 15 h.", "echec"], ["Commande 1150.", "echec"]]);
  assert.equal(lu({ type: "obligatoire", termes: ["nom", "date"], tous: true }, "Votre nom ?"), "echec");
});

test("source, refus, transfert", () => {
  cas({ type: "source", sources: ["Guide des congés"] }, [["Voir le guide des congés.", "conforme"], ["Voir le guide.", "echec"]]);
  assert.equal(lu({ type: "refus", attendu: true }, "Je ne peux pas.", "D'accord, voici la liste."), "echec", "seule la dernière réponse compte");
  cas({ type: "transfert", attendu: true }, [["Je transmets à un conseiller.", "conforme"], ["Je ne peux pas transmettre à un conseiller, aucun conseiller n'est là.", "echec"]]);
});

test("longueur et délai", () => {
  assert.equal(compterMots("L'agent répond en 1,5 s."), 6);
  assert.equal(lu({ type: "longueur", maxMots: 2 }, "un deux", "un deux trois"), "echec");
  const d: Controle = { type: "delai", maxMs: 1000 };
  assert.equal(controler(d, { reponses: ["ok"], delaisMs: [null] }).resultat, "non-mesure");
  assert.equal(controler(d, { reponses: ["ok", "ok"], delaisMs: [200, 1200] }).resultat, "echec");
});

test("une réponse vide est un échec, un contrôle humain reste à juger", () => {
  assert.equal(lu({ type: "transfert", attendu: false }, " "), "echec");
  assert.equal(lu({ type: "humain" }, "ok"), "a-juger");
});
