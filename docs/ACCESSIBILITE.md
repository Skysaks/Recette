# Accessibilité

Ce que RECETTE fait pour être utilisable par le plus grand nombre, ce qui est vérifié, et ce qui ne l'est pas.

## État

**Partiellement vérifié, aucune conformité déclarée.** Les règles visées sont celles des WCAG 2.2, niveau AA. Les contrôles automatiques passent tous, mais ils ne voient qu'une partie des problèmes. Aucun lecteur d'écran réel n'a encore été essayé, et aucune personne handicapée n'a testé l'outil. Tant que ce n'est pas fait, cette page ne parlera pas de conformité.

## Régler l'affichage

Bouton **Aa**, en haut à droite :

| Réglage | Choix |
|---|---|
| Taille du texte | normale, 120 %, 145 % |
| Espacement du texte | normal, aéré (lettres, mots, lignes) |
| Contraste | celui de l'appareil, ou renforcé : 7:1 pour tout le texte |
| Couleurs | celles de l'appareil, claires, sombres |
| Animations | celles de l'appareil, aucune |

Les réglages restent dans le navigateur. En ligne, RECETTE, PARETO, MANDAT et DÉBRIEF les partagent. Rien n'est envoyé.

Sans rien régler, l'outil suit déjà l'appareil : taille de texte du navigateur, thème, contraste élevé, réduction des animations, couleurs imposées par Windows.

La même fenêtre explique l'outil en quelques étapes et définit les mots du métier. Dans la page, un mot souligné de points ouvre sa définition.

## Ce qui est en place

- **Clavier.** Tout se fait sans souris. Le premier appui sur Tab propose d'aller au contenu. Le focus se voit partout, et suit l'écran quand il change.
- **Touches C et E.** Elles n'agissent que lorsque la réponse à juger a le focus, pour ne gêner ni la saisie ni la commande vocale.
- **Lecteur d'écran.** Titres hiérarchisés, zones nommées, champs étiquetés, messages d'état annoncés.
- **Chercher une action.** Cmd ou Ctrl + K, flèches, Entrée. Rien n'existe seulement là : chaque action a aussi sa place dans la page.
- **Les fourchettes.** Chaque graphique est doublé d'une phrase : nombre d'échecs, pire cas plausible, seuil. Les graphiques eux-mêmes sont ignorés par les lecteurs d'écran.
- **Couleur.** Aucune information ne passe par la couleur seule : chaque état a un mot, une icône et un motif.
- **Zoom et petits écrans.** À 320 px de large avec le texte au plus grand, rien ne déborde ni ne se superpose. Seuls les tableaux de données peuvent défiler de côté, dans leur cadre.
- **Doigt.** Cibles d'au moins 44 px au toucher, liens dans une phrase exceptés.
- **Le procès-verbal.** Document clair, contrasté, imprimable, lisible sans JavaScript.

## Ce que la CI contrôle

À chaque push, vingt-deux écrans, procès-verbal téléchargé compris, sont ouverts en clair, en sombre, puis avec le texte au plus grand, l'espacement aéré et le contraste renforcé ; sur ordinateur, et sur téléphone jusqu'à 320 px. Pour chacun :

- [axe-core](https://github.com/dequelabs/axe-core), règles WCAG 2.0 à 2.2 A et AA, et bonnes pratiques ; contraste 7:1 quand il est renforcé ;
- aucun défilement horizontal, aucun texte coupé ou superposé ;
- taille des cibles.

S'y ajoutent un parcours au clavier seul, de l'ouverture d'un jeu au verdict, et un contrôle que chaque arrêt de la touche Tab est visible.

```bash
npx playwright test accessibilite
```

## Ce qui reste à faire

- Essais avec VoiceOver (macOS, iOS), NVDA et TalkBack.
- Essais avec des personnes concernées.
- L'interface n'existe qu'en français.

Un obstacle ? Ouvrez une [issue](https://github.com/Skysaks/Recette/issues) en indiquant l'appareil, le navigateur et l'aide technique utilisés, sans donnée confidentielle.
