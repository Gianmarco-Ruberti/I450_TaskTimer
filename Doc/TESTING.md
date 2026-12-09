# TaskTimer — Concept et stratégie de test

| Élément | Valeur |
|---|---|
| Projet | TaskTimer — module 450 (`S-450-01`) |
| Auteur | Gianmarco Ruberti |
| Version du document | 0.1 |
| Date | 9 décembre 2026 |
| Commit de référence | `7ca6572` (version initiale volontairement buggée) |
| Documents de référence | `Doc/S-450-01_Cahier_des_charges_TaskTimer.pdf` (CR-1 à CR-6, contrat API, charte UI), `Doc/S-P450_Grille_evaluation_TaskTimer.pdf` |
| État | Concept et stratégie rédigés. **Aucun test n'est encore implémenté** : les issues 5 à 8 restent à faire. Ce document est repris dans les sections 4 et 5 du rapport. |

Ce document décrit *ce qui* doit être vérifié, *pourquoi* et *dans quel ordre*, avant d'écrire la moindre ligne de test. L'implémentation et les résultats sont décrits en section 6 du rapport et seront ajoutés ici à la fin (section « Résultats »).

---

## 1. Objet et principe

Aucun test n'existe encore dans le projet : cette section décrit le concept que je vais appliquer. Chaque test doit répondre à une question précise et non à vérifier que « ça marche » : il compare un comportement attendu, tiré du cahier des charges ou du contrat API, à un comportement observé et conservé comme preuve.

Un test n'est donc valide que s'il indique, pour chaque cas :

- l'exigence ou le risque visé (CR-x, R-xx) et l'anomalie liée (B-xx) ;
- les données d'entrée exactes et les préconditions ;
- le résultat attendu, chiffré ou textuel, sans ambiguïté ;
- le résultat observé, la date, la version testée et la preuve (commande + sortie, ou capture).

## 2. Objectifs

Les tests poursuivent cinq objectifs :

1. **Vérifier le comportement exigé** par CR-1 à CR-6 et par le contrat API : codes `200`/`201`/`204`/`400`/`404`/`500`, propriété `error`, champs `title`, `priority` et `description`.
2. **Prouver chaque anomalie** B-01 à B-17 par un cas reproductible, et transformer les hypothèses H-04, H-05 et H-07 (issues de la lecture de code, non encore reproduites) en anomalies confirmées ou en points explicitement non vérifiés.
3. **Fournir une mesure avant/après** : les mêmes cas, les mêmes données et les mêmes commandes sont rejoués après correction, pour prouver l'effet de chaque correction et l'absence de régression.
4. **Établir un ordre de correction** : un cas en échec, associé à sa gravité, indique ce qu'il faut corriger d'abord.
5. **Mesurer deux propriétés non fonctionnelles** : le temps de réponse de `GET /api/tasks` sous une charge définie, et le refus d'une entrée invalide sans modification des données.

Ces tests servent à décider si une fonctionnalité est conforme ou non, quelles anomalies corriger en priorité, et, en fin de projet, quelles parties de l'application sont fiables et quel risque résiduel reste.

## 3. Périmètre et exclusions

Le périmètre suit le cahier des charges : je couvre ce qui est nécessaire pour vérifier CR-1 à CR-6, plus les deux mesures demandées, performance et sécurité.

### 3.1 Éléments couverts

| Élément | Ce qui est couvert | Exigence / critère |
|---|---|---|
| API — lecture | `GET /api/tasks` : 200, tableau JSON vide ou rempli, présence et type des champs de chaque tâche. | CR-1 |
| API — création | `POST /api/tasks` : 201 avec l'objet créé, 400 sur données invalides, persistance contrôlée par un GET ensuite. | CR-1, CR-2, CR-5 |
| API — modification | `PUT /api/tasks/:id` : 200 avec l'objet à jour, 400 sur données invalides, 404 sur id inconnu, `createdAt` stable et `updatedAt` actualisé. | CR-1, CR-2, CR-5 |
| API — suppression | `DELETE /api/tasks/:id` : 204 sans corps, 404 sur id inconnu, tâche réellement absente après la réponse. | CR-1 |
| API — erreurs | JSON mal formé, identifiant mal formé, erreur interne : 400, 404 ou 500 avec une propriété `error`, sans écriture. | Contrat API |
| Validation et modèle | `validateTaskPayload()`, champs `title`, `priority` et `description`, refus d'un `createdAt` fourni par le client. | CR-2, CR-5 |
| Interface — chargement | Liste affichée au montage à partir des données persistées (`onMounted` et GET). | CR-1 |
| Interface — opérations | Création, édition et suppression : la liste ne change qu'après confirmation du succès de l'API. | CR-1, annexe A |
| Interface — erreurs et libellés | Messages « Erreur : [message] » sous l'action concernée, priorités Faible / Moyenne / Élevée, libellés français, police et couleurs de la charte. | CR-3, CR-4, CR-6 |
| Performance | `GET /api/tasks` sous une charge définie : nombre de requêtes, concurrence et volume de données. | PER1, PER2 |
| Sécurité | Entrée invalide rejetée par l'API, état de la base relevé avant et après la requête. | SEC1, SEC2 |

`GET /api/tasks/:id` ne fait pas partie du périmètre obligatoire du cahier des charges : je l'utilise uniquement comme moyen de contrôle pour constater l'état réel en base après une opération, sans le compter comme fonctionnalité testée.

### 3.2 Exclusions et raisons

| Élément exclu | Raison de l'exclusion |
|---|---|
| Authentification, autorisation, gestion de comptes | Absentes de l'application et du cahier des charges : il n'y a ni utilisateur ni droit à tester. |
| Édition simultanée et conflits d'écriture | L'API ne gère aucune version ; le cas sort du périmètre du module. |
| Pagination, recherche, tri | Non prévus par le cahier des charges ; les ajouter reviendrait à tester des fonctionnalités inexistantes. |
| Déploiement, HTTPS, reverse proxy | Hors périmètre du module : l'application tourne en local sur cette machine. |
| Navigateurs autres que Chrome, mobile et responsive | La charte ne l'exige pas ; les parcours E2E sont joués sur Chrome uniquement. |
| Panne MongoDB et hypothèse H-04 | Difficile à provoquer de façon reproductible. Une coupure contrôlée de `mongod` est prévue si le temps le permet ; sinon H-04 reste non vérifiée et sera signalée comme telle. |
| Montée en charge distribuée et stress long | Pas d'outil ni de temps disponible ; la performance se limite au protocole reproductible de la section 6.6 du rapport. |
| Correction des anomalies | Étape 5 du travail : ce document ne décrit que les tests, les corrections sont traitées dans la section 8 du rapport. |

Ces exclusions ne sont pas des oublis : elles sortent du cadre du module ou ne peuvent pas être reproduites de façon fiable sur cette machine, où Docker est inutilisable et où MongoDB tourne en mode portable.

## 4. Risques, impacts et liens avec les anomalies

Les risques sont classés par impact sur l'utilisateur et sur les données, puis reliés aux anomalies déjà reproduites (section 3.2 du rapport) ou aux hypothèses de la section 3.3. Deux risques commandent tout le reste : R-01 et R-06, parce qu'ils bloquent l'exécution des autres cas.

| ID | Risque et cause probable | Impact | Anomalies | Niveau | Tests prévus |
|---|---|---|---|---|---|
| R-01 | Création impossible : `priority` est typé `Number` alors que l'interface envoie `low`, `medium` ou `high` (erreur de cast). | Aucune tâche ne peut être créée, ni par l'API ni par l'interface. | B-02 | Bloquant | Unitaire et intégration, en premier |
| R-02 | Données invalides acceptées : `validateTaskPayload()` renvoie toujours `true`, et l'interface ne valide rien avant l'envoi. | La base se remplit de tâches sans titre ou à priorité arbitraire. | B-01, B-07, B-12 | Élevé | Intégration et sécurité |
| R-03 | Toute erreur interne ou de parsing est renvoyée en 200. | Un échec passe pour un succès ; ni l'utilisateur ni un test naïf ne le voient. | B-08 | Élevé | Intégration (JSON mal formé, erreur simulée) |
| R-04 | Dates serveur non maîtrisées : `createdAt` réécrit, `updatedAt` figé. | L'historique des tâches est faux et une date peut être antidatée. | B-03, B-04 | Moyen | Intégration avec attente de 2 s |
| R-05 | Id inconnu traité comme un succès (200 `null`, 204 sans suppression). | L'utilisateur croit avoir modifié ou supprimé une tâche qui n'existe pas. | B-05, B-06 | Moyen | Intégration |
| R-06 | Interface vide au chargement : aucun GET au montage. | L'application paraît inutilisable alors que les données existent. | B-09 | Bloquant | E2E |
| R-07 | Succès affiché sans persistance : création optimiste, index au lieu de l'`_id`, GET au lieu de DELETE. | Saisie perdue et fausse confiance dans la liste affichée. | B-11, B-13, B-14 | Élevé | E2E puis contrôle de l'API |
| R-08 | Aucun message d'erreur exploitable : `#errors` n'est rempli que sur une exception réseau. | L'utilisateur ne sait pas que l'opération a échoué ni quoi corriger. | B-15 | Élevé | E2E en création et en édition |
| R-09 | Interface non conforme : libellés anglais, priorités brutes, Times 12 px, boutons verts, bouton « Create task » trompeur qui recharge la liste. | CR-3 et CR-6 non respectées ; l'interface est refusée à la recette. | B-10, B-16, B-17 | Moyen | E2E et inspection des styles |
| R-10 | Hypothèses non vérifiées : erreur avalée par DELETE, liste non rafraîchie après un POST, priorité sans liste de valeurs. | Une anomalie peut passer entre les mailles du filet. | H-04, H-05, H-07 | Moyen | Cas dédiés ou statut « non vérifiée » justifié |

Note : le tableau 4.4 du rapport ne rattachait pas encore B-10 et B-12 à un risque ; elles sont ajoutées ici à R-09 et R-02 pour qu'aucune anomalie ne reste orpheline, et le tableau du rapport doit être aligné.

R-01 et R-06 passent en premier parce qu'ils bloquent les autres cas : tant que la création répond 500 et que la liste ne se charge pas, les parcours de modification et de suppression ne peuvent pas être exécutés de bout en bout. Cette priorisation est reprise dans l'ordre d'exécution de la section 8 de ce document.

## 5. Niveaux et types de tests

Je prévois trois niveaux automatisés et deux mesures complémentaires. Chaque niveau répond à une question différente : le test unitaire dit si la règle de validation est juste, le test d'intégration dit si l'API respecte le contrat, le test E2E dit si l'utilisateur obtient le résultat annoncé.

| Niveau | Cible et périmètre | Ce que le test prouve | Isolation et environnement | Minimum imposé |
|---|---|---|---|---|
| Unitaire | `validateTaskPayload()` et les règles de validation du titre, de la priorité et de la description. | La règle accepte ou refuse correctement, avec un refus explicite, sans dépendre de la base, du réseau ou de l'interface. | Aucun accès à MongoDB, à HTTP ni à Vue ; exécution en quelques secondes. | Au moins 3 tests |
| Intégration API | Les cinq routes de `src/routes/tasks.js` sur l'application Express complète, avec le service et le modèle réels. | Le code HTTP, le corps JSON et l'effet réel en base correspondent au contrat API. | Base `tasktimer_test` dédiée, remise à zéro avant la campagne. | Au moins 3 tests : valide, invalide, erreur attendue |
| E2E | Parcours dans `App.vue` : chargement, création, édition, suppression et erreur. | L'utilisateur obtient le résultat annoncé et la liste reste fidèle aux données persistées. | Chrome, interface 5173, API 3000 et MongoDB ; aucun accès direct à la base pendant le parcours. | Au moins 2 parcours : un succès, une erreur |
| Performance | `GET /api/tasks` avec un volume, un nombre de requêtes et une concurrence définis. | Le temps de réponse et le taux d'erreur restent sous le seuil annoncé avant la mesure. | Même environnement local, protocole reproductible et documenté. | 1 test |
| Sécurité | Entrée invalide envoyée à l'API (titre vide, priorité hors liste, JSON mal formé). | La requête est rejetée et aucune donnée n'est créée ni modifiée. | Base de test, état relevé avant et après la requête. | 1 test |

Les trois niveaux sont volontairement isolés : les tests unitaires n'ouvrent ni connexion MongoDB ni socket HTTP ; les tests d'intégration utilisent `tasktimer_test` et jamais la base de démonstration `tasktimer` ; les parcours E2E passent par l'interface et ne trichent pas en appelant l'API directement.

Un cas qui échoue parce que l'application ne respecte pas le cahier des charges est un **résultat**, pas une erreur de test : ces échecs sont conservés et exploités dans la section 7 du rapport.

## 6. Outils retenus et justification

Le choix obéit à deux contraintes : rester dans la stack du projet (Node.js 24, npm) et ne pas ajouter de dépendance inutile, sachant que Docker est inutilisable sur cette machine et que MongoDB tourne en mode portable.

| Outil | Usage | Justification | Dépendance ajoutée |
|---|---|---|---|
| `node:test` | Lanceur des tests unitaires et d'intégration | Inclus dans Node.js 24.16.0, donc aucune installation ni configuration ; un seul style de test pour les deux niveaux. | Aucune |
| `node:assert` | Assertions (code HTTP, corps, champs) | Même module natif, messages d'échec lisibles, rien à maintenir. | Aucune |
| `fetch` natif | Requêtes HTTP des tests d'intégration, de performance et de sécurité | Disponible dans Node.js, remplace Supertest : je teste la vraie application sur un vrai port, comme le fait le navigateur. | Aucune |
| `node --experimental-test-coverage` | Couverture des lignes de `backend/src` | Mesure native de `node:test`, évite c8 ou nyc. | Aucune |
| Playwright (devDependency du `frontend`) | Parcours E2E dans Chrome | Pilote un vrai Chrome, attend les réponses réseau (`waitForResponse`) là où une capture manuelle ne prouve rien. **Seule dépendance ajoutée au projet**, et seulement en développement. | 1 (dev) |
| `mongod` portable + base `tasktimer_test` | Base des tests d'intégration, de performance et de sécurité | Déjà installé et documenté en section 2 ; pas besoin de `mongodb-memory-server`, donc pas de nouveau paquet. Base séparée = données de démonstration jamais détruites. | Aucune |
| `curl` | Contrôle ponctuel de l'API et reproduction d'anomalies | Déjà utilisé pour les preuves P-01 à P-09 ; simple et copiable dans le rapport. | Aucune |
| DevTools de Chrome (onglet Network) | Preuve des requêtes réellement envoyées par l'interface | Montre le `PUT /api/tasks/0` ou le `GET` au lieu du `DELETE` que le code seul ne prouve pas. | Aucune |

Outils écartés et pourquoi :

| Outil écarté | Raison |
|---|---|
| Jest, Mocha, Vitest | Dépendances et configuration supplémentaires pour un besoin que `node:test` couvre déjà dans cette version de Node. |
| Supertest | Doublon du `fetch` natif ; le test sur port réel est plus proche du comportement observé dans le navigateur. |
| c8 / nyc | `node --experimental-test-coverage` fournit la mesure demandée sans paquet tiers. |
| k6, Artillery, autocannon | Binaires ou services externes, parfois bloqués par les droits sur cette machine, surdimensionnés pour une mesure locale de 200 requêtes. |
| Selenium | Exige un driver séparé à maintenir ; Playwright embarque son navigateur et gère les attentes réseau. |
| Postman / collections exportées | Utile pour explorer, mais non exécutable par une commande `npm test` reproductible. |

Conclusion : **une seule dépendance ajoutée** (Playwright, en développement, pour l'E2E). Tout le reste s'appuie sur Node.js 24, MongoDB portable et Chrome déjà présents. Si l'installation de Playwright échoue, les parcours E2E seront déclarés « non exécutés » avec la raison et une preuve manuelle datée, jamais « réussis ».

## 7. Environnement, ressources et jeux de données

Les tests utilisent la même machine et les mêmes versions que la section 2 du rapport :

| Élément | Valeur |
|---|---|
| Système | Windows (Git Bash) |
| Node.js / npm | 24.16.0 / 11.13.0 |
| MongoDB | 9.0.8 portable, `127.0.0.1:27017` |
| API | `http://localhost:3000` |
| Interface | `http://localhost:5173` |
| Navigateur | Chrome |
| Base de test | `mongodb://127.0.0.1:27017/tasktimer_test` |
| Base de démonstration | `mongodb://127.0.0.1:27017/tasktimer` — **jamais utilisée pour un test destructif** |

La base de test est `tasktimer_test`, obtenue en changeant `MONGODB_URI` (variable d'environnement du processus de test, pas de modification de `backend/.env`). Avant chaque campagne, les tâches de test sont supprimées pour repartir d'un état connu, et les données créées portent le préfixe `TEST-` pour rester reconnaissables.

### 7.1 Jeux de données

| Jeu | Contenu | Usage |
|---|---|---|
| J-1 | Base vide. | Vérifier que GET renvoie `[]` et qu'une suppression sur un id inconnu ne casse rien. |
| J-2 | Trois tâches de référence : priorités `low`, `medium` et `high`, une description vide et deux remplies, dates de création à J-3, J-2 et J-1. | Lecture, modification, contrôle de `createdAt` et `updatedAt`. |
| J-3 | Données invalides : `title` `""`, `"   "` ou absent ; `priority` `1`, `42`, `"urgent"` ou absent ; `description` non-chaîne ; `createdAt` envoyé par le client. | Validation, codes 400 et refus sans écriture. |
| J-4 | Identifiants : `"abc"` (mal formé) et `0123456789abcdef01234567` (valide mais inconnu). | Contrôle des 400 et des 404. |
| J-5 | Corps JSON tronqué, par exemple `{"title": "x",` et corps vide. | Gestion des erreurs de parsing (B-08). |
| J-6 | 100 tâches générées. | Mesure de performance de `GET /api/tasks`. |

Chaque exécution est horodatée et associée à la version testée. Les preuves de la section 3 du rapport ont été produites le 25 novembre 2026 sur la version initiale ; les exécutions de tests reporteront la même information : commande, date, version et résultat.

## 8. Ordre d'exécution et justification

L'ordre suit le risque et les dépendances : on commence par ce qui est rapide et n'attend rien, puis par ce qui bloque le reste.

1. **Préparation** — MongoDB, backend et frontend démarrés ; `GET /api/tasks` répond 200 ; `MONGODB_URI` pointe sur `tasktimer_test` ; base remise à zéro ; commit noté.
2. **Tests unitaires de validation** (R-02) — aucun accès base ni réseau, quelques secondes, et ils expliquent la cause du 500 de création avant même de lancer l'API.
3. **Intégration : création et erreurs** (R-01, R-03) — les deux risques les plus graves ; tant que la création renvoie 500, tout le reste du CRUD est bloqué, donc ce sont les premiers résultats à obtenir.
4. **Intégration : dates, ids inconnus, modification et suppression** (R-04, R-05, H-04) — s'appuient sur les tâches créées à l'étape 3 ou sur le jeu J-2 ; l'attente de 2 s y est nécessaire pour distinguer `createdAt` et `updatedAt`.
5. **E2E** (R-06, R-07, R-08, R-09, B-10, B-12) — en dernier parmi les tests fonctionnels, car un parcours d'interface n'a de sens que si l'API répond correctement et si la liste se charge au montage.
6. **Performance** (PER1, PER2) — sur le jeu J-6, une fois la lecture stabilisée : mesurer un `GET` dont le format de réponse va encore changer n'aurait aucune valeur.
7. **Sécurité** (SEC1, SEC2) — entrée invalide et relevé de la base avant/après ; exécuté après la validation pour montrer le refus réel, puis rejoué à l'identique après correction.

Justification en une phrase : les tests unitaires d'abord parce qu'ils sont instantanés et sans dépendance ; les risques R-01 et R-03 ensuite parce qu'ils bloquent le reste ; l'E2E après l'API parce qu'il dépend d'elle ; performance et sécurité en dernier parce qu'elles mesurent un comportement qui doit déjà être stable.

La séquence est rejouée **à l'identique** après chaque correction (section 8 du rapport), dans le même ordre, pour que la comparaison avant/après porte sur les mêmes cas et les mêmes données.

## 9. Critères d'entrée et de sortie

### 9.1 Critères d'entrée (tous nécessaires)

- MongoDB, backend et frontend démarrés ; `GET http://localhost:3000/api/tasks` répond 200 ;
- `MONGODB_URI` pointe sur `tasktimer_test` et la base est remise à zéro avec le jeu de données voulu ;
- les tests sont écrits, exécutables par une commande npm et la version testée (commit) est notée ;
- les résultats de la version initiale sont conservés avant toute correction.

### 9.2 Critères de sortie et seuils mesurables

| Critère | Seuil mesurable | Vérification |
|---|---|---|
| Exécution | 100 % des cas TC-xx exécutés au moins une fois sur la version initiale ; aucun cas « non exécuté » sans justification écrite. | Journal d'exécution et section 7 du rapport |
| Minimum imposé | Au moins 3 tests unitaires de validation, 3 tests d'intégration (valide, invalide, erreur attendue), 2 parcours E2E (succès et erreur), 1 test de performance et 1 test de sécurité, tous exécutables. | Scripts npm et section 6 du rapport |
| Traçabilité | Chaque anomalie B-01 à B-17 est reliée à au moins un cas TC-xx, ou déclarée non vérifiée avec sa raison. | Tableau de traçabilité, section 7 du rapport |
| Après correction | 100 % des cas liés à une anomalie corrigée réussissent ; aucune anomalie bloquante ou élevée ne reste ouverte. | Retests et section 8 du rapport |
| Non-régression | Aucun cas réussi avant correction n'échoue après ; taux de réussite global supérieur ou égal à 95 %. | Comparaison des deux exécutions |
| Performance | p95 de `GET /api/tasks` inférieur à **200 ms** pour **200 requêtes**, concurrence **10** et **100 tâches**, avec **0 erreur HTTP** ; seuil annoncé avant la mesure. | Mesures de la section 6.6 du rapport |
| Couverture de code | Mesurée et reportée ; objectif indicatif de 80 % des lignes de `backend/src`, sans confondre couverture et qualité. | Rapport de couverture |
| Preuves | Pour chaque type de test : commande, date, version testée, résultat et statut, conservés. | Section 6.8 du rapport |

### 9.3 Règles de conduite

- Un cas qui ne peut pas être exécuté à cause d'une anomalie bloquante est marqué **« bloqué »** avec sa cause, jamais « réussi ».
- Si un seuil n'est pas atteint, l'écart est analysé et expliqué : il n'est ni masqué ni contourné en modifiant le test.
- Un test ne s'adapte pas à un bug : c'est le code qui s'adapte au cahier des charges.
- Aucun test destructif ne s'exécute sur la base `tasktimer`.

## 10. Correspondance avec le rapport

| Bloc de ce document | Chapitre du rapport (`Doc/Rapport.docx`) | État dans le rapport |
|---|---|---|
| Métadonnées du tableau initial | — | Reste dans ce fichier (en-tête du rapport à la place) |
| §1 Objet et principe | 4.1 Objectifs (introduction) | Déjà rédigé, identique |
| §2 Objectifs | 4.1 Objectifs | Déjà rédigé |
| §3.1 Éléments couverts | 4.2 Périmètre (tableau 4.1) | Déjà rédigé |
| §3.2 Exclusions et raisons | 4.2 Exclusions (tableau 4.2) | Déjà rédigé |
| §4 Tableau R-01 à R-10 | 4.4 (tableau 4.4) | Déjà rédigé — B-10 (R-09) et B-12 (R-02) désormais rattachées |
| §4 Paragraphe de priorisation R-01 / R-06 | 4.4 (fin de chapitre) et 5.1 | Déjà en 4.4, repris et développé en 5.1 |
| §5 Niveaux et types de tests | 4.3 (tableau 4.3) | Déjà rédigé |
| §6 Outils retenus et outils écartés | 5.2 Outils et justification | Écrit : outils retenus, outils écartés, conclusion |
| §7 Environnement, base `tasktimer_test`, jeux J-1 à J-6 | 4.5 (tableau 4.5) | Déjà rédigé |
| §8 Ordre d'exécution en 7 étapes | 5.3 Ordre d'exécution et justification | Écrit : 7 étapes numérotées |
| §8 Justification de chaque étape | 5.1 et 5.3 | Écrit en 5.1 et 5.3 |
| §9.1 Critères d'entrée | 4.6 (tableau 4.6) | Déjà rédigé |
| §9.2 Critères de sortie et seuils | 4.6 (tableau 4.6) | Déjà rédigé |
| §9.3 Règles de conduite | 4.6 (fin de chapitre) | Déjà rédigé |
| — (matière : §3.1, §7, §9.2) | 5.4 Scénarios CRUD, erreurs et limites | Écrit : scénarios S-01 à S-16 |
| — (matière : §7 jeux J-1 à J-6, §9.2 seuils) | 5.5 Cas TC-xx et conditions de réussite | Écrit : TC-01 à TC-24, au moins un cas par anomalie B-01 à B-17 |
| §10 Cette table | — | Reste dans ce fichier (table de travail) |
| §11 Résultats | 6.3 à 6.8 puis 7 | À remplir après les tests (issues 5 à 8) |

## 11. Résultats

À remplir à la fin de l'étape 4, une fois les tests implémentés (issues 5 à 8) : commandes exécutées, date, version testée, nombre de cas réussis / échoués / bloqués, échecs expliqués par leur anomalie, couverture mesurée et limites.
