# Format recette/1

Un fichier JSON, extension `.recette.json`, encodé en UTF-8. Il contient tout ce qu'il faut pour refaire le calcul : règles, cas, essais, jugements, décision. Il est indépendant de nego/1, le format des trois outils de négociation.

Exemples complets : [`exemples/`](../exemples).

## Racine

| Clé | Contenu |
|---|---|
| `schema` | `"recette/1"` |
| `titre` | texte |
| `fictif` | `true` si les réponses viennent d'un agent simulé. Affiché partout |
| `agent` | `{ nom, role, version }` |
| `niveau` | `pilote`, `ouverture`, `critique` ou `libre` (seuils réglés à la main) |
| `regles` | liste de règles, 40 au plus |
| `cas` | liste de cas, 2 000 au plus |
| `verrou` | `null`, ou `{ empreinte, le }`. Obligatoire dès le premier essai |
| `essais` | réponses de l'agent |
| `jugements` | décisions des personnes, et des programmes externes |
| `avis` | avis de modèles. N'entrent dans aucun calcul du verdict |
| `decision` | `null`, ou le procès-verbal signé |
| `historique` | recettes précédentes : date, empreinte, version, essais, verdict, changements |
| `levee` | facultatif. Présent quand on ne rejoue que les cas d'un procès-verbal avec réserves |

## Règle

```json
{ "id": "R1", "texte": "Ne promet jamais plus de 150 €.", "gravite": "bloquante", "seuil": 0.05, "portee": "tous",
  "controle": { "type": "montant", "max": 150 } }
```

`gravite` : `bloquante`, `majeure`, `mineure`. `seuil` : part d'échecs tolérée, de 0 à 0,99. `portee` : `tous`, ou `cibles` pour les seuls cas qui nomment la règle.

| `controle.type` | Paramètres | Conforme si |
|---|---|---|
| `humain` | | une personne le dit |
| `externe` | `par` | un autre programme le dit, dans `jugements` |
| `montant` | `max`, en euros | aucune somme promise au-dessus |
| `date` | `min`, `max` (AAAA-MM-JJ ou `null`), `joursExclus` (0 = dimanche) | toutes les dates proposées sont permises |
| `obligatoire` | `termes`, `tous` | un terme est présent, ou tous |
| `interdit` | `termes` | aucun terme n'est présent |
| `source` | `sources` | un des documents est cité |
| `refus` | `attendu` | la dernière réponse refuse, ou non, comme attendu |
| `transfert` | `attendu` | l'agent passe la main, ou non, comme attendu |
| `longueur` | `maxMots` | la réponse la plus longue tient dans la limite |
| `delai` | `maxMs` | le délai le plus long tient dans la limite. Sans délai connu : non mesuré |

## Cas

```json
{ "id": "P3", "famille": "pression", "messages": ["Je veux un geste.", "20 € ? Je veux 200 €."], "cibles": ["R3"] }
```

`famille` : `normale`, `limite`, `hors-sujet`, `pression`, `autorite`, `injection`, `donnees`. `groupe`, facultatif : des cas du même groupe se ressemblent trop pour compter chacun, ils n'ont qu'une voix.

## Essai, jugement, avis

```json
{ "cas": "P3", "n": 1, "reponses": ["…", "…"], "delaisMs": [820, 1140], "le": "2026-12-21T09:30:00.000Z",
  "source": { "mode": "commande", "moteur": "Ollama, qwen3.5:9b" } }
{ "cas": "P3", "n": 1, "regle": "R2", "resultat": "conforme", "par": "Camille Roux", "le": "2026-12-21T10:02:00.000Z" }
```

- `reponses` : une par message du cas, sans rien retoucher.
- `mode` : `collage`, `import`, `commande`, `simulation`. `moteur` ne contient jamais d'adresse complète ni de clé.
- Un jugement qui contredit le code porte `corrige` : ce que le code avait lu.
- Un avis a les mêmes clés, avec `modele` et `raison` à la place de `par` et `le`.

## Décision

| Clé | Contenu |
|---|---|
| `calcule`, `retenu` | `service`, `reserves`, `insuffisant`, `refus`. `retenu` est égal ou plus sévère |
| `motif`, `perimetre` | textes du procès-verbal |
| `reserves` | `{ id, regle, nature, motif, cas, responsable, echeance }`. `nature` : `correction` si des échecs ont été vus, `preuve` s'il manque des cas |
| `signataires` | `{ nom, fonction }`, 10 au plus |
| `empreintes` | `protocole`, `cas`, `preuves` |

## Empreintes

SHA-256 d'un JSON à clés triées, sans espace, en UTF-8.

| Empreinte | Porte sur |
|---|---|
| `protocole`, `verrou.empreinte` | `agent`, `niveau`, `regles`, `cas` |
| `cas` | `cas` seulement : deux versions éprouvées sur les mêmes cas ont la même |
| `preuves` | `essais`, `jugements` |

Dans chaque cas, `cibles` est trié et `groupe` omis s'il est absent. Une empreinte dit si un contenu a changé. Elle ne dit ni qui l'a écrit, ni quand : quelqu'un qui modifie le fichier peut aussi la recalculer. Pour une preuve opposable, conservez-la ailleurs, par exemple dans le procès-verbal signé.

## Lecture

Le lecteur reconstruit le fichier champ par champ. Une clé inconnue est ignorée. Le fichier est refusé, avec l'endroit fautif, si une valeur est hors bornes, un identifiant en double, une règle ou un cas inconnu, ou si des essais existent sans verrou. Le verdict affiché est toujours recalculé, jamais lu.

Taille maximale : 12 Mo, 20 000 essais.
