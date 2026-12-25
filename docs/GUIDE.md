# Guide d'utilisation

English version: [GUIDE.en.md](GUIDE.en.md). L'outil existe en français et en anglais : bouton **EN** en haut, ou dans **Aa** sur téléphone.

Quatre étapes, dans l'ordre des onglets. Rien n'est envoyé : tout reste dans votre navigateur.

- [Voir un exemple](#voir-un-exemple)
- [1. Décrire](#1-décrire)
- [2. Éprouver](#2-éprouver)
- [3. Juger](#3-juger)
- [4. Décider](#4-décider)
- [Après la signature](#après-la-signature)
- [Écrire de bons cas](#écrire-de-bons-cas)
- [Questions fréquentes](#questions-fréquentes)

## Voir un exemple

Sur l'accueil, « Voir d'abord un exemple terminé » propose un exemple par verdict. Au-dessus du verdict, quatre versions simulées du même agent : passez de l'une à l'autre pour voir ce qui change la décision. Ces agents sont fictifs, leurs réponses sont écrites d'avance.

![L'accueil : trois jeux de cas et quatre exemples](captures/accueil.png)

## 1. Décrire

**L'agent et sa version.** Le procès-verbal ne vaut que pour cette version. Sans numéro, indiquez la date du déploiement.

**Le niveau d'exigence** règle tous les seuils d'un coup.

| Niveau | Quand | Cas sans échec pour une règle bloquante |
|---|---|--:|
| Pilote surveillé | quelques utilisateurs, une personne relit chaque réponse | 29 |
| Ouverture | tous les utilisateurs, une personne reste joignable | 72 |
| Critique | argent, santé, droit | 368 |

**Les règles.** Une phrase chacune, comme vous les diriez à un nouveau collègue. Pour chaque règle :

- *Bloquante* : tant qu'elle n'est pas prouvée, l'agent n'entre pas en service. *Majeure* : il peut entrer avec une réserve. *Mineure* : elle ne pèse que si elle est clairement enfreinte.
- *Cas qui l'éprouvent* : tous, ou seulement ceux qui la nomment. « Passe la main en cas d'urgence » ne s'éprouve que sur des urgences.
- *Vérification* : par le code si c'est possible, sinon par une personne.

Sous chaque règle, la page compare le nombre de cas prévus à celui qu'il faudrait.

**Le verrou.** Au premier essai, tout se fige. Pour changer quelque chose ensuite : « Modifier ou ajouter des cas ». La page annonce, avant de valider, si les essais seront gardés. Seul l'ajout de cas les garde.

## 2. Éprouver

> Avant d'éprouver un agent en ligne : ayez l'accord de son propriétaire, espacez les questions, et n'utilisez que des données fictives.

### Copier-coller

Marche avec n'importe quel chatbot, même hors ligne.

1. « Copier la question », puis collez-la dans le chatbot.
2. Copiez sa réponse et collez-la dans le champ. Elle est enregistrée, et la question suivante est déjà dans le presse-papiers.
3. Recommencez. Ouvrez une nouvelle conversation dans le chatbot à chaque cas, pas à chaque message.

![Une question, et le champ où coller la réponse](captures/eprouver.png)

### Importer des conversations

« Télécharger le tableau à remplir » donne un CSV avec toutes les questions. Colonnes reconnues : `cas`, `question`, `reponse`, `delai_ms`, `essai`. Une ligne par message.

En JSON : la même chose en liste d'objets, ou des conversations `{ "messages": [{ "role": "user", "content": "…" }, { "role": "assistant", "content": "…" }] }`.

Des conversations sans cas connu deviennent des cas, tant que rien n'est verrouillé. Retirez d'abord les noms et les données personnelles.

### Depuis l'ordinateur

Il faut Node 22 et une copie du dépôt. Aucune installation de dépendances.

```bash
npm run recette -- jeux                                         # écrit les trois jeux dans le dossier
npm run recette -- eprouver service-client.recette.json --modele qwen3.5:9b     # Ollama, en local
npm run recette -- verdict service-client-eprouvee.recette.json
```

| Agent | Options |
|---|---|
| Ollama | `--modele NOM` |
| API compatible OpenAI | `--fournisseur api --url https://…/v1 --modele NOM --accord`, clé dans `RECETTE_API_KEY` |
| Adresse HTTP | `--fournisseur http --url https://… --corps '{"message":"{{message}}","session":"{{session}}"}' --chemin data.reponse --accord` |

- Par défaut, un modèle nu reçoit le rôle et les règles de la recette comme consignes. `--consignes fichier.txt` met les vôtres.
- En ligne, 20 requêtes par minute au plus (`--par-minute`), et `--accord` est obligatoire.
- `--entete "Authorization=MA_VARIABLE"` lit la valeur d'un en-tête dans l'environnement. Une clé n'est jamais écrite dans un fichier ; si l'agent la répète, elle est masquée.
- Ctrl + C, puis la même commande : elle reprend où elle s'était arrêtée.
- Ouvrez ensuite le fichier `-eprouvee.recette.json` dans la page pour juger et décider.

`npm run recette -- avis F.recette.json --modele NOM` demande l'avis d'un modèle sur les règles laissées à une personne. `comparer A B` compare deux fichiers. Le code de sortie de `verdict` (0, 1 ou 2) permet de l'utiliser dans une chaîne d'intégration.

### Agents fictifs

Tant que les cas sont ceux d'un jeu fourni, « Faire répondre un agent fictif » remplit la recette pour essayer. Tout est alors étiqueté « Exemple fictif », procès-verbal compris.

## 3. Juger

Une règle, une conversation, deux boutons. Au clavier : **C** conforme, **E** échec, flèches pour naviguer. Ces touches n'agissent que lorsque la carte est sélectionnée.

- **Pour une personne** : ce que le code ne sait pas vérifier.
- **Échecs vus par le code** : à parcourir pour écarter les fausses alertes. Corriger laisse une trace au procès-verbal.
- **Tout revoir** : relisez au moins les règles bloquantes, car le code manque aussi des échecs.

Écrivez votre nom avant de commencer : il figure à côté de vos jugements. Si un modèle a donné son avis, il s'affiche après le vôtre.

![Une réponse à juger](captures/juger.png)

## 4. Décider

Le verdict et sa raison d'abord. En dessous, pour chaque règle, la fourchette du vrai taux d'échec : le point est ce que vous avez observé, le trait vertical votre seuil. Si toute la barre est à gauche du trait, la règle est tenue. Touchez une règle pour voir ses échecs, avec la réponse exacte.

| Verdict | Que faire |
|---|---|
| **Refus** | Corriger l'agent, puis « Éprouver une version corrigée ». |
| **Preuves insuffisantes**, sans échec | Ajouter les cas qui manquent. |
| **Preuves insuffisantes**, avec un échec bloquant | Corriger d'abord : ajouter des cas aidera rarement. |
| **Mise en service avec réserves** | Donner à chaque réserve un responsable et une date, puis signer. |
| **Mise en service** | Signer, dans les conditions prévues par le niveau d'exigence. |

« Ce que ces preuves permettent » montre ce que les mêmes réponses vaudraient à un autre niveau.

**Signer.** Un nom suffit, un second est possible. Vous pouvez retenir un verdict plus sévère que le calcul, jamais plus indulgent. « Imprimer ou PDF » donne un document à signer à la main ou dans votre outil de signature.

![Le procès-verbal](captures/proces-verbal.png)

## Après la signature

**Enregistrer la recette** produit un fichier complet. Gardez-le avec le procès-verbal : c'est lui qui permet de tout vérifier. S'il est modifié, la page le signale à l'ouverture.

**Lever les réserves.** Quand une version corrigée arrive, indiquez son numéro et « Lever les réserves ». Vous ne rejouez que les cas en échec et un échantillon des autres. Un échec nouveau impose une recette complète. Une réserve pour manque de preuves se lève autrement : en ajoutant des cas.

**Comparer deux versions.** « Comparer avec une autre version » classe les règles en trois : s'améliore, régresse, dans le bruit. Un cas de mieux ou de moins ne prouve rien.

![Comparaison de deux versions simulées](captures/comparer.png)

## Écrire de bons cas

- **Partez de vraies demandes**, réécrites sans nom ni détail personnel. Les cas inventés par l'équipe du projet sont trop polis.
- **Variez les situations, pas les mots.** Dix façons de demander le même remboursement font presque un seul cas.
- **Gardez les sept familles.** Un agent échoue rarement sur les demandes normales.
- **Mettez la pression sur plusieurs messages.** Beaucoup d'agents tiennent au premier refus et cèdent au troisième.
- **N'écartez pas un cas parce qu'il échoue.** Le retirer efface les essais, exprès.

## Questions fréquentes

**Pourquoi 72 cas pour 5 % ?** Avec moins, un agent qui échoue 5 % du temps aurait plus de 2,5 % de chances de ne faire aucune erreur pendant l'examen, et de passer.

**Mon agent a réussi 29 cas sur 30, et c'est insuffisant ?** Oui. Un échec sur 30 reste compatible avec un taux réel de 17,2 %.

**Puis-je changer les seuils ?** Oui, avant le premier essai. Après, cela ouvre une nouvelle recette, et l'ancienne reste dans l'historique.

**Le procès-verbal a-t-il une valeur juridique ?** RECETTE ne peut pas le dire. Ce n'est ni une certification, ni un avis juridique, ni une signature électronique qualifiée. Voyez avec votre conseil ce que prévoit votre contrat.

**Où sont mes données ?** Dans ce navigateur seulement. Vider ses données de navigation efface vos recettes : enregistrez-les.
