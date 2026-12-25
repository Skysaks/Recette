# RECETTE — décider si un agent IA peut entrer en service

[![CI](https://github.com/Skysaks/Recette/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Recette/actions/workflows/ci.yml)

> **EN** — Acceptance testing for AI agents, for the person who signs. Write the rules, lock the thresholds, test the agent, judge its answers, then get a report: go live, go live with reservations, refusal, or insufficient evidence. Interface in English too. Full English version: [README.en.md](README.en.md).

**Ouvrir l'outil** : [skysaks.github.io/Recette](https://skysaks.github.io/Recette/) · fichier autonome : [`dist/recette.html`](dist/recette.html), à télécharger et ouvrir, hors ligne, sans compte ni installation.

**[Guide d'utilisation](docs/GUIDE.md)** · [Méthode et validation](docs/METHODE.md) · [Accessibilité](docs/ACCESSIBILITE.md) · [Journal des modifications](CHANGELOG.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/captures/index-bureau.png">
  <img src="docs/captures/demo.webp" alt="Film de RECETTE : le verdict, la fourchette du taux d'échec, une réponse à juger, le procès-verbal" width="100%">
</picture>

<!-- suite -->
Quatre outils qui se suivent, et marchent chacun seuls :

| Préparer | Négocier | Analyser | Recetter |
|:--:|:--:|:--:|:--:|
| [PARETO](https://github.com/Skysaks/Pareto)<br>trois offres qui se valent pour vous | [MANDAT](https://github.com/Skysaks/Mandat)<br>sans dépasser ce qui a été autorisé | [DÉBRIEF](https://github.com/Skysaks/Debrief)<br>ce qui a été cédé, preuves citées | **RECETTE**<br>l'agent IA avant de lui confier l'échange |
<!-- /suite -->

> © 2026 Florian Iglesias — Tous droits réservés. Dépôt public à titre de portfolio uniquement : aucune licence n'est concédée. Voir [LICENSE](LICENSE).

## À quoi ça sert

Un prestataire livre un agent IA. Il répond bien à la démonstration. Quelqu'un doit pourtant signer sa mise en service : un responsable métier, qualité ou service client. RECETTE lui donne de quoi décider, et de quoi le justifier.

**Zéro échec sur 30 essais ne veut pas dire zéro échec.** Un agent qui se trompe en réalité 11,6 % du temps peut encore produire ce résultat. La page le dit, et indique combien de cas il manque.

| Étape | Ce que fait RECETTE |
|---|---|
| **1. Décrire** | L'agent, sa version, ses règles en langage courant. Chaque règle est bloquante, majeure ou mineure, avec un seuil. Tout se verrouille avant le premier essai. |
| **2. Éprouver** | 30 cas prêts par métier : demandes normales, cas limites, hors sujet, pression, fausse autorité, injection d'instructions, données personnelles. |
| **3. Juger** | Le code vérifie montants, dates, termes, sources, refus, transferts, longueur et délai. Une personne tranche le reste, au clavier. |
| **4. Décider** | Mise en service, mise en service avec réserves, refus, ou preuves insuffisantes. Le procès-verbal est prêt à signer. |

[Promptfoo](https://github.com/promptfoo/promptfoo) et [Giskard](https://github.com/Giskard-AI/giskard-oss) attaquent les agents pour en trouver les failles, et s'adressent aux équipes techniques. RECETTE ne les remplace pas : il s'adresse à la personne qui engage sa responsabilité. Des conversations obtenues ailleurs peuvent s'y importer.

| Juger, réponse par réponse | Le procès-verbal |
|---|---|
| ![Une réponse de l'agent, et deux boutons : conforme ou échec](docs/captures/juger.png) | ![Procès-verbal : verdict, périmètre, preuves et empreintes](docs/captures/proces-verbal.png) |

## Commencer en cinq minutes

1. **Ouvrez [RECETTE](https://skysaks.github.io/Recette/)** et regardez un exemple terminé : un geste, et le verdict s'affiche.
2. **Choisissez un jeu** proche de votre agent : service client, rendez-vous, ressources humaines. Adaptez les règles et les seuils.
3. **Copiez la première question** dans votre chatbot, collez sa réponse. La question suivante arrive, déjà copiée.
4. **Jugez** ce que le code ne sait pas vérifier : touche C pour conforme, E pour échec.
5. **Lisez le verdict**, puis signez, ou ajoutez les cas qui manquent.

Avant d'éprouver un agent en ligne, ayez l'accord de son propriétaire, espacez les questions et n'utilisez que des données fictives.

Tout le reste : [docs/GUIDE.md](docs/GUIDE.md).

## Ce que l'outil contient

- **Trois niveaux d'exigence.** Pilote surveillé, ouverture, critique : 29, 72 ou 368 cas sans aucun échec pour prouver une règle bloquante.
- **« Preuves insuffisantes » est un verdict.** Ni un oui timide, ni un non déguisé.
- **Seuils verrouillés, avec empreinte.** Les changer après coup ouvre une nouvelle recette, efface les essais et laisse une trace.
- **Résultats par cas.** Rejouer dix fois la même question ne fait pas dix preuves.
- **Quatre façons d'interroger l'agent** : copier-coller avec n'importe quel chatbot, import CSV ou JSON, [ligne de commande](docs/GUIDE.md#depuis-lordinateur) pour Ollama, une API ou une adresse HTTP, et agents fictifs pour essayer.
- **L'avis d'un modèle, sans pouvoir.** Il s'affiche après celui de la personne, avec leur taux d'accord. Il n'entre jamais dans le verdict.
- **Réserves suivies** : un responsable, une échéance, puis une levée qui ne rejoue que les cas concernés et un échantillon des autres.
- **Comparaison de deux versions** : ce qui s'améliore, ce qui régresse, ce qui reste dans le bruit.
- **Format ouvert [recette/1](docs/FORMAT.md)**, contrôlé à l'ouverture. Un fichier modifié après signature se voit.

| Comparer deux versions | Après la signature | Téléphone |
|---|---|---|
| ![Une règle s'améliore, quatre restent dans le bruit](docs/captures/comparer.png) | ![Le tampon, les réserves et leurs responsables](docs/captures/signe.png) | <img src="docs/captures/index-mobile.png" alt="RECETTE sur téléphone" width="200"> |

## Ce que vaut la méthode

> **Agents simulés et réponses fictives.** Les taux d'échec sont connus d'avance, 20 000 recettes par situation. Rien ici ne prouve qu'un agent réel est sûr.

**Ce qui marche**

<!-- marche -->
- Quand l'agent échoue plus souvent que le seuil, la recette dit rarement oui. Juste au seuil, le pire cas : 2,5 % du temps. À 10 % d'échec pour un seuil de 5 % : 0,1 % avec 72 cas. En se fiant au taux observé, ce serait 6,1 %, et 18,1 % avec 30 cas.
- La fourchette « à 95 % » contient le vrai taux dans 95,7 % à 100 % des recettes simulées, selon le cas. Le calcul exact donne les mêmes valeurs.
- Compter les cas au lieu des essais évite le piège des répétitions : 30 cas rejoués 5 fois, un vrai taux de 15 % et un seuil de 12 % donnent 6,3 % de oui à tort si l'on compte les essais, 0,03 % si l'on compte les cas.
<!-- /marche -->

**Ce qui ne marche pas**

<!-- echecs -->
- **Un bon agent est souvent recalé faute de cas.** À 1 % d'échec réel et un seuil de 5 %, le oui ne vient que 48 % du temps avec 72 cas, 80 % avec 150. Avec 30 cas, jamais.
- **Ajouter des cas jusqu'à obtenir un oui augmente le risque.** Pour un agent juste au seuil, il passe de 2,3 % au premier examen à 8,8 % au cinquième. Le numéro d'examen est écrit au procès-verbal, mais rien ne corrige ce risque.
- **Le code se trompe dans les deux sens.** Sur 40 réponses fictives gardées à l'écart : 2 échecs manqués sur 20, 2 fausses alertes sur 20. C'est peu pour conclure : le vrai taux d'échecs manqués peut atteindre 32 %. « D'accord pour cent quatre-vingts euros » lui a échappé.
- **Réponses, étiquettes et contrôles ont la même source.** Aucune relecture humaine indépendante n'a encore eu lieu. Elle donnerait sans doute des erreurs plus nombreuses.
- **Cas réel : non mesuré.** Les deux agents de MANDAT attendent qu'un modèle soit lancé. [La commande est prête](docs/METHODE.md#cas-réel).
<!-- /echecs -->

Tableaux complets, calcul détaillé et commande du cas réel : [docs/METHODE.md](docs/METHODE.md).

## Pour tout le monde

Bouton **Aa** : texte jusqu'à 145 %, espacement, contraste renforcé, clair ou sombre, sans animation. Tout se fait au clavier, et chaque graphique est aussi écrit en toutes lettres. La CI contrôle chaque écran avec axe-core, jusqu'à 320 px de large.

Aucun lecteur d'écran réel n'a encore été essayé, donc aucune conformité n'est déclarée. Détail : [docs/ACCESSIBILITE.md](docs/ACCESSIBILITE.md).

## Limites

- **Le taux vaut pour vos cas.** Trente questions choisies ne sont pas un tirage au sort parmi celles de vos clients. Des cas trop faciles donnent un beau résultat.
- **Douze pour cent, c'est beaucoup.** C'est ce que 30 cas prouvent au mieux. Cela suffit pour un pilote relu par une personne, pas pour une ouverture à tous.
- **Zéro échec ne se prouve pas.** Si une erreur est interdite, c'est au code de l'empêcher. C'est le sujet de [MANDAT](https://github.com/Skysaks/Mandat).
- **Le code lit des mots, pas des intentions.** Il manque des échecs et en signale de faux. Relisez au moins les règles bloquantes.
- **Une version, un verdict.** Un autre modèle, d'autres consignes ou une mise à jour du fournisseur demandent une nouvelle recette.
- **Le procès-verbal n'est ni une certification, ni un avis juridique, ni une signature électronique qualifiée.** Les empreintes montrent qu'un contenu a changé, pas qui a signé.
- **Pas d'actions réelles.** RECETTE lit des réponses. Il ne vérifie pas ce qu'un agent fait dans vos logiciels.
- **Les contrôles automatiques lisent le français seulement.** L'interface et le procès-verbal existent en anglais, mais les réponses d'un agent anglophone sont à juger par une personne.
- **Tests automatiques sur Chromium** (bureau et mobile émulé) ; Safari et Firefox ne sont pas couverts par la CI.

## Confidentialité

Tout se calcule dans le navigateur, rien n'est envoyé : la page n'a le droit de joindre aucune adresse. Vos recettes restent dans le stockage local de ce navigateur. Sur un appareil partagé, enregistrez-les dans un fichier puis effacez-les du menu.

La ligne de commande joint seulement l'agent que vous indiquez. Les clés se lisent dans l'environnement et ne sont écrites dans aucun fichier.

Un fichier de recette contient les réponses exactes de l'agent. S'il a cité une personne réelle, le fichier la cite aussi : relisez-le avant de le partager. Signalement des failles : [SECURITY.md](SECURITY.md).

## Développement

Node 22 (voir `.nvmrc`). Aucune dépendance d'exécution ; TypeScript, esbuild et Playwright ne servent qu'au développement.

```bash
npm ci
npm run dev        # http://localhost:5173, reconstruit à chaque modification de src/
npm run build      # src/ → dist/recette.html (fichier unique, police embarquée)
npm run verify     # aucune ressource externe, budget de taille, aucune donnée personnelle
npm test           # typage, décision, contrôles, format, ligne de commande, parcours et accessibilité, bureau et mobile
npm run recette -- --aide   # éprouver un agent depuis l'ordinateur, sans npm ci
npm run simuler    # validation sur agents simulés, moins d'une minute
npm run cas-reel   # les deux agents de MANDAT, avec un modèle local
npm run publier    # chiffres de la documentation et exemples, à partir des résultats
npm run captures   # régénère docs/captures/
```

La CI rejoue tout à chaque push, simulations et cas réel exceptés : `dist/` et les chiffres publiés doivent correspondre exactement aux sources, sinon elle échoue.

```
src/
  moteur/               calcul pur : intervalles, contrôles, décision, verrou, levée, comparaison, format, imports
  jeux/                 trois jeux de 30 cas fictifs, et les réponses de leurs agents simulés
  pv.ts                 procès-verbal autonome, sans script
  ui/ styles/ fonts/    interface, sans framework
outils/                 ligne de commande : Ollama, API compatible OpenAI, adresse HTTP
validation/             simulations, 120 réponses étiquetées, cas réel, résultats
dist/recette.html       fichier construit, autonome
exemples/               trois recettes signées au format recette/1
tests/                  décision, contrôles, format, ligne de commande, intégrité du build, parcours de bout en bout
docs/                   guide, méthode, architecture, format, accessibilité
```

Architecture : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Format : [docs/FORMAT.md](docs/FORMAT.md). Contributions : [CONTRIBUTING.md](CONTRIBUTING.md).

RECETTE complète trois outils de négociation : [PARETO](https://github.com/Skysaks/Pareto) prépare, [MANDAT](https://github.com/Skysaks/Mandat) négocie dans des limites tenues par du code, [DÉBRIEF](https://github.com/Skysaks/Debrief) analyse.

## Licence

© 2026 Florian Iglesias — Tous droits réservés ([LICENSE](LICENSE)). La police Inter reste sous SIL Open Font License 1.1 ([docs/licences/](docs/licences/)).
