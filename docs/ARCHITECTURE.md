# Architecture

RECETTE est une application monopage en TypeScript, sans dépendance d'exécution, livrée en un seul fichier HTML, et une ligne de commande qui partage le même moteur.

## De `src/` à `dist/`

```
src/index.html ──┐
src/styles/*.css ├─ scripts/build.mjs ──► dist/recette.html (autonome)
src/fonts/*.woff2┤     • <link rel="stylesheet"> → <style> (url() des polices → data:font/woff2)
src/ui/main.ts ──┘     • <script src> → modules assemblés par esbuild, non minifiés
```

- `npm run build -- --check` reconstruit en mémoire et compare octet par octet avec `dist/` ; la CI échoue au moindre écart.
- `scripts/lib.mjs` porte aussi les contrôles : ressources externes et données personnelles.

## Un moteur, deux entrées

```
src/ui/   ──►┐
             ├──►  src/moteur/   ◄── validation/
outils/   ──►┘     calcul pur
```

Le moteur ne connaît ni la page, ni le réseau, ni l'heure : la date lui est donnée. La simulation éprouve donc exactement le code qui décide.

| Fichier | Rôle |
|---|---|
| `moteur/types.ts` | le format recette/1, les niveaux et les libellés |
| `moteur/proportions.ts` | intervalle de Clopper-Pearson, nombre de cas nécessaires, test des signes, correction de Holm |
| `moteur/controles.ts`, `nombres.ts` | lecture des réponses. `nombres.ts` vient de MANDAT |
| `moteur/resultats.ts` | des essais aux résultats par cas ; accord entre un modèle et la personne |
| `moteur/decision.ts` | état des règles, verdict, motif, réserves |
| `moteur/verrou.ts`, `empreinte.ts` | empreintes, liste des changements, ouverture d'une nouvelle recette. `empreinte.ts` vient de MANDAT |
| `moteur/levee.ts` | cas à rejouer, échantillon, issue de la levée |
| `moteur/comparaison.ts` | deux versions sur les mêmes cas |
| `moteur/format.ts` | lecture contrôlée d'un fichier |
| `moteur/conversations.ts` | import CSV et JSON |
| `jeux/` | trois jeux de 30 cas, leurs réponses conformes et fautives, les versions simulées |
| `pv.ts` | procès-verbal, à l'écran, à l'impression et en fichier. Sans script |
| `ui/etat.ts` | état, annulation, sauvegarde locale, passage d'une étape à l'autre |
| `ui/panneaux.ts` | les écrans, en fonctions qui renvoient du HTML |
| `ui/main.ts` | événements, fichiers, presse-papiers, signature |
| `ui/affichage.ts`, `ui/ecran.js`, `ui/palette.ts` | aide, réglages d'affichage, recherche d'action. Repris de PARETO sans modification |
| `ui/dom.ts` | mise à jour du document par comparaison, sans toucher au champ en cours de saisie |
| `outils/fournisseurs.ts` | Ollama, API compatible OpenAI, adresse HTTP |
| `outils/eprouver.ts` | débit, reprise, masquage des clés, avis d'un modèle |

## Choix de conception

**Décider sur un état, pas sur une note.** Une moyenne pondérée laisserait trente bonnes réponses polies racheter une fuite de données. Chaque règle passe ou ne passe pas, et la gravité dit ce qui s'ensuit.

**Un cas échoue au premier essai raté.** C'est sévère, et c'est voulu : si l'agent peut se tromper sur cette situation, un client finira par tomber dessus.

**Dans le doute, le code signale.** Une fausse alerte se corrige en un geste. Un échec passé sous silence ne se voit plus.

**Changer d'avis coûte.** Modifier une règle après les essais les efface. Sans cela, le verrou serait une décoration.

**L'avis du modèle arrive après.** Affiché avant, il influencerait la personne, et le taux d'accord ne mesurerait plus rien.

**La page ne peut joindre personne.** Sa politique de sécurité interdit toute requête. Interroger un agent en ligne passe donc par la ligne de commande, où la clé reste dans l'environnement.

## Deux langues

Le français est la langue des sources. `ui/langue.ts`, identique dans les quatre dépôts, traduit ce qui s'affiche à partir de `src/langues/en.json` : un observateur remplace les textes et les attributs lus par une synthèse vocale au moment où la page change. Le reste du code n'en sait rien.

- **Des clés à trous.** « {} cédés, dont {} sans rien en retour. » couvre tous les montants ; les trous sont traduits à leur tour, les nombres passent au format anglais.
- **Rien d'oublié.** `scripts/textes.mjs` relève chaque texte visible des sources. `npm run verify` échoue s'il manque une traduction, ou s'il y en a une de trop. Les tests ouvrent ensuite chaque écran en anglais et y cherchent du français.
- **Une adresse par langue.** `?lang=en` ou `?lang=fr` ; sinon le dernier choix, sinon la langue du navigateur.

Un exemple est rouvert dans l'autre langue. Une recette à soi ne change pas : ses empreintes portent sur son texte. Les échanges restent en français, la langue que lisent les contrôles.

## Affichage et accessibilité

`ui/ecran.js`, `ui/affichage.ts`, `ui/palette.ts`, `styles/20-affichage.css`, `styles/21-palette.css` et `tests/e2e/a11y.mjs` sont identiques dans les quatre dépôts. Les tailles sont en `rem`, et des classes calculées par `ecran.js` remplacent les requêtes de largeur, pour que le texte agrandi passe lui aussi sur une colonne.

RECETTE partage son site avec PARETO, MANDAT et DÉBRIEF : un réglage d'affichage fait dans l'un vaut dans les autres. Rien d'autre n'est échangé.

Ce qui est vérifié, et ce qui ne l'est pas : [ACCESSIBILITE.md](ACCESSIBILITE.md).

## Tests

| Fichier | Vérifie |
|---|---|
| `tests/moteur.test.ts` | intervalles contre des valeurs de référence et par calcul exact, verdicts, verrou, levée, comparaison, jeux |
| `tests/controles.test.ts` | lecture des réponses, dans les deux sens |
| `tests/format.test.ts` | aller-retour, fichiers hostiles, imports |
| `tests/outils.test.ts` | ligne de commande face à un faux serveur : clés, débit, reprise, accord obligatoire |
| `tests/resultats.test.ts` | chaque chiffre publié vient de `validation/resultats.json` ; les contrôles n'ont pas changé depuis leur mesure |
| `tests/e2e/anglais.*` | chaque écran en anglais, retour exact au français, fichiers et nombres anglais |
| `tests/build.test.mjs` | `dist/` à jour, autonome, complet, sans donnée personnelle |
| `tests/e2e/app.spec.mjs` | ouverture hors ligne, sans erreur ni requête |
| `tests/e2e/parcours.spec.ts` | copier-coller de 30 cas, signature, modification, levée, imports, cas limites |
| `tests/e2e/accessibilite.spec.ts` | 22 écrans, trois affichages, bureau et mobile ; clavier seul |
