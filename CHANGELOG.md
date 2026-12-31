# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions datées.

## [1.1.1] — 2026-12-31

### Sécurité

- **Les redirections sont refusées.** Un agent dont l'adresse redirige aurait emporté les en-têtes `--entete`, donc la clé, et les questions vers un autre serveur. La ligne de commande s'arrête et demande l'adresse finale.
- Une réponse de plus de 2 Mo est abandonnée au lieu de remplir la mémoire.

## [1.1.0] — 2026-12-25

### Ajouté

- **Interface complète en anglais** : écrans, messages, aide, fichiers produits et format des nombres. Elle suit la langue du navigateur ; bouton **FR / EN** en haut, ou dans **Aa** sur téléphone.
- Procès-verbal en anglais. Les réponses de l'agent y restent mot pour mot.
- [Guide d'utilisation en anglais](docs/GUIDE.en.md), captures et démonstration filmée dans les deux langues.
- Dans **Aa**, « Les quatre outils » : un lien vers chacun.
- Formulaires de signalement et de suggestion, en français et en anglais.

## [1.0.0] — 2026-12-25

### Ajouté

- Recette d'un agent IA en quatre étapes : décrire, éprouver, juger, décider.
- Quatre verdicts, appuyés sur la borne défavorable de l'intervalle à 95 % : mise en service, avec réserves, refus, preuves insuffisantes. Nombre de cas manquants.
- Trois niveaux d'exigence, règles bloquantes, majeures ou mineures, seuils verrouillés avec empreinte. Toute modification laisse une trace.
- Trois jeux fictifs de 30 cas : service client et remboursements, prise de rendez-vous, assistant interne RH. Quatre agents simulés pour chacun.
- Contrôles automatiques : montant, date, terme obligatoire ou interdit, source, refus, transfert, longueur, délai. Jugement humain au clavier, avis d'un modèle sans effet sur le verdict.
- Copier-coller, import CSV et JSON, ligne de commande pour Ollama, une API ou une adresse HTTP.
- Procès-verbal autonome, réserves avec responsable et échéance, levée ciblée, comparaison de deux versions.
- Format ouvert recette/1, contrôlé à l'ouverture.
- Validation publiée : agents simulés au taux d'échec connu, 120 réponses étiquetées dont 40 gardées à l'écart. Cas réel prêt à lancer, non mesuré.
- Tests unitaires, parcours bureau et mobile, contrôles d'accessibilité, CI et publication GitHub Pages.
