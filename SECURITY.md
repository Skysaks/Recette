# Sécurité / Security policy

## Signaler une faille

Merci de **ne pas ouvrir d'issue publique** pour un problème de sécurité.

Signale-le en privé sur GitHub : **Security → Report a vulnerability** sur ce dépôt. Indique ce qui est
touché, comment le reproduire et l'impact attendu. Accusé de réception sous 7 jours ; merci de laisser un
délai raisonnable pour corriger avant toute divulgation.

*Please report vulnerabilities privately through GitHub's "Report a vulnerability" button, never in a
public issue.*

## Périmètre

Dans le périmètre : l'ouverture d'un fichier recette/1, CSV ou JSON hostile, toute exécution de code par une réponse
d'agent affichée dans la page ou le procès-verbal, une clé écrite dans un fichier ou affichée par la ligne de commande,
un fichier modifié après signature qui passerait pour intact, `dist/recette.html`.
Limites connues et documentées, hors périmètre : quelqu'un qui modifie un fichier peut aussi recalculer ses empreintes
(voir [docs/FORMAT.md](docs/FORMAT.md)), et l'accès physique à un appareil déjà déverrouillé. Hors périmètre aussi : la
plateforme d'hébergement et les failles de dépendances déjà suivies en amont.

## Ce qui est déjà en place

- **Politique de sécurité (CSP) dans le fichier lui-même** : la page ne peut ni charger ni envoyer quoi que ce soit.
- **Les réponses d'un agent sont des données.** Elles sont échappées avant affichage, et le procès-verbal téléchargé ne
  contient aucun script : sa propre politique les interdit.
- **Fichiers importés contrôlés avant usage** : schéma, bornes, tailles, identifiants interdits. Les clés inconnues sont
  ignorées, et le verdict est toujours recalculé.
- **Clés lues dans l'environnement seulement**, refusées dans une adresse, masquées si l'agent les répète. Un agent en
  ligne se joint en https, avec un débit limité et un accord explicite. Les redirections sont refusées : la clé ne suit pas.
- **Aucune requête réseau à l'ouverture**, police comprise. Le build et la CI échouent si une ressource externe
  réapparaît.
- **Une cellule de tableau qui commencerait par une formule est désamorcée** dans les CSV produits.
- **Aucun secret dans le code** ; `npm run verify` cherche jetons et adresses à chaque push.
- **Aucune dépendance d'exécution** ; cinq dépendances de développement à version exacte, contrôlées par
  `npm audit` en CI. Actions GitHub épinglées par empreinte SHA, jeton de CI en lecture seule.
