# AGENTS.md — mode d'emploi du dépôt

> Ce fichier fixe les conventions du dépôt et la façon de travailler attendue. Il est lu par les
> humains **et** par les agents IA (Codebuff, Copilot, Cursor, Claude Code...). Si tu es une IA :
> lis-le en entier avant de toucher au code, et respecte les règles du §14.

---

## 1. Le projet en 2 lignes

`I450_TaskTimer` = un gestionnaire de tâches **volontairement buggé** (frontend **Vue 3 + JS**,
API **Node/Express**, **MongoDB** via Mongoose) sur lequel on doit **analyser, tester et corriger**
les défauts, puis **rédiger un rapport d'évaluation** dans le cadre du module ETML 450 (`S-450-01`).

- Repo : `https://github.com/Gianmarco-Ruberti/I450_TaskTimer`
- Branche : `main` uniquement (locale et distante) — il n'y a **pas** de `develop`
- Docs du projet : `Doc/` (cahier des charges, grille d'évaluation, modèle de rapport, `TESTING.md`,
  `journal_de_travail.csv`, `Rapport.docx`)
- Auteur : 1 élève, 3e année informatique ETML

Règle d'or : **le livrable est le couple code corrigé + tests qui le prouvent + rapport**. Une
correction sans test qui échouait avant et passe après n'est pas « finie », et une anomalie sans
preuve reproductible n'existe pas.

---

## 2. Stack technique

| Couche | Technos | Version déclarée / installée |
| --- | --- | --- |
| Frontend | Vue 3 (Composition API, `<script setup>`), **JavaScript** (pas de TS), Vite | Vue `^3.4.0` / 3.5.46 — Vite `^5.0.0` / 5.4.21 |
| UI | Un seul composant `App.vue`, CSS en `<style>` global, pas de framework CSS | — |
| Backend | Node.js **ESM** (`"type": "module"`), Express 4, morgan, cors, dotenv | Express `^4.19.2` / 4.22.3 |
| Data | Mongoose 8 + MongoDB local (mode portable, **pas** de Docker) | Mongoose `^8.6.0` / 8.24.11 — MongoDB 9.0.8 |
| Tests | `node:test` + `node:assert` + `fetch` (natif), Playwright pour l'E2E | **rien n'est encore installé** |
| Qualité | **Aucun** linter, formateur, type-check ni pipeline CI | — |
| Runtime | Node.js / npm | 24.16.0 / 11.13.0 |

> ⚠️ Les tests sont **décidés mais pas écrits** (`Doc/TESTING.md` décrit la stratégie, la section 5
> du rapport décrit les 24 cas TC-01 → TC-24). Ne documente jamais un test, une couverture ou un
> pipeline CI comme « fait » tant que le code n'est pas là.

> ⚠️ Docker est **inutilisable** sur cette machine (démon cassé). MongoDB tourne en portable depuis
> `.local/`, qui n'est **pas versionné**.

---

## 3. Arborescence

```text
.
├── backend/                     # API Express (ESM)
│   ├── src/
│   │   ├── index.js             # connectMongo() puis app.listen(PORT)
│   │   ├── server.js            # app Express, montage /api/tasks, gestionnaire d'erreurs
│   │   ├── db/mongo.js          # connexion Mongoose (MONGODB_URI)
│   │   ├── models/task.js       # schéma Task (collection "tasks")
│   │   ├── routes/tasks.js      # GET / GET /:id / POST / PUT /:id / DELETE /:id
│   │   ├── services/taskService.js
│   │   └── utils/validation.js  # validateTaskPayload()
│   ├── .env.example             # modèle à copier en .env (non versionné)
│   └── package.json
├── frontend/                    # SPA Vue 3 (ESM)
│   ├── src/
│   │   ├── App.vue              # toute l'interface : liste, création, édition, suppression
│   │   └── main.js
│   ├── vite.config.js           # port 5173, proxy /api -> http://localhost:3000
│   └── package.json
├── Doc/                         # PDF du module, TESTING.md, journal de travail, Rapport.docx
├── .local/                      # outils locaux NON versionnés (MongoDB portable, données, preuves)
├── AGENTS.md                    # <- toi, maintenant
└── main_commit.sh               # script perso de l'élève (curl | bash externe) : ne pas l'exécuter
```

Fichiers de tests à créer (étape 5, aucun n'existe) : `backend/test/*.test.js` pour les unitaires et
l'intégration, `frontend/e2e/*.spec.js` pour les parcours Playwright. Emplacement déduit des
scripts npm, pas encore figé par le code.

**Pas de `package.json` à la racine.** Toutes les commandes npm se lancent dans `backend/` ou
`frontend/`. C'est la cause n°1 des « npm ERR! missing script ».

---

## 4. Démarrage rapide (dev)

```sh
# 1. MongoDB d'abord (tâche de fond, depuis la racine)
./.local/mongodb-win32-x86_64-windows-9.0.8/bin/mongod.exe \
  --dbpath .local/mongo-data --port 27017 --bind_ip 127.0.0.1 \
  --logpath .local/logs/mongod.log --logappend

# 2. Backend (:3000)
cd backend
npm install
cp .env.example .env          # puis supprimer la ligne "[TEMPLATE]" du fichier
npm run dev

# 3. Frontend (:5173, autre terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173, proxy /api -> :3000
```

Ordre obligatoire : **MongoDB → backend → frontend**. Vérification :
`curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/tasks` doit renvoyer `200`.

### Variables d'environnement

| Variable | Où | Rôle |
| --- | --- | --- |
| `MONGODB_URI` | `backend/.env` | URL Mongoose. Défaut dans le code : `mongodb://127.0.0.1:27017/tasktimer`. |
| `PORT` | `backend/.env` | Port HTTP de l'API (défaut `3000`). |
| `NODE_ENV` | shell | Non utilisé par le code aujourd'hui : choisir la base se fait par `MONGODB_URI`. |

`dotenv.config()` est appelé dans `server.js` et `db/mongo.js` : il lit **le `.env` du répertoire
courant**, donc lance toujours les commandes **depuis `backend/`**, sinon `ENOENT` ou URI par défaut.

- Base de démo : `tasktimer` — **ne jamais la vider ni la modifier massivement**.
- Base de test : `tasktimer_test` — **obligatoire** dès qu'un test est destructif
  (`MONGODB_URI=mongodb://127.0.0.1:27017/tasktimer_test`), passée par l'environnement du processus,
  **sans modifier `backend/.env`**.
- `backend/.env` et `.local/` ne sont jamais commités.

---

## 5. Commandes utiles

### Backend (depuis `backend/`)

| Commande | Effet |
| --- | --- |
| `npm run dev` | API sur `:3000` — **sans hot-reload** (`node src/index.js`) |
| `npm run start` | Identique à `dev` |
| `node --watch src/index.js` | Redémarrage auto, si tu en as besoin pendant une session |
| `npm test` | **N'existe pas encore** (issue 5) |

### Frontend (depuis `frontend/`)

| Commande | Effet |
| --- | --- |
| `npm run dev` | Serveur Vite sur `:5173` avec proxy `/api` |
| `npm run build` | Build prod dans `frontend/dist/` |
| `npm run preview` | Sert le build (port 4173 par défaut) |
| `npm test`, `npm run lint`, `npm run type-check` | **N'existent pas** : ne les invente pas dans un README ou un rapport |

### Vérifications manuelles utiles

```sh
curl -s http://localhost:3000/api/tasks
curl -s -X POST http://localhost:3000/api/tasks -H 'Content-Type: application/json' \
  -d '{"title":"Test","priority":"medium"}'
```

---

## 6. Périmètre du travail

- Faire **uniquement** ce qui est demandé, **pas plus, pas moins**. Une demande = **une issue** à la
  fois : la lire, lire ses critères d'acceptation et ses commentaires, puis s'y tenir.
- Ne pas ajouter de fonctionnalité, de refactor, de fichier ou de dépendance qui n'est pas demandé,
  même « pour bien faire ». Pas de TS, pas de Pinia, pas de Tailwind, pas de linter : ce n'est pas
  dans le cahier des charges.
- **Une anomalie à la fois** : ne pas corriger un défaut qui n'est pas celui de l'issue en cours,
  même s'il est visible. La liste de référence est le rapport §3.2 et `Doc/TESTING.md` §4.
- **Avant de supprimer des lignes** (code, documentation, corps d'issue, README), **demander
  l'accord de l'utilisateur**. Ajouter ou modifier est permis ; supprimer ne l'est pas sans
  validation.
- Ne pas fermer, réaffecter ni renommer une issue GitHub sans demande explicite.
- Le code est buggé **exprès** : ne « nettoie » pas un défaut sans le documenter et sans le test qui
  le prouve. Un défaut corrigé sans trace dans le rapport est une régression pour la note.
- En cas de doute sur le périmètre, demander plutôt que deviner.

---

## 7. Conventions de code et charte UI

### Code

- **Backend** : ESM (`import` / `export`), **pas** de `require`. Un domaine = route + service +
  modèle. Les routes restent fines, la logique métier va dans `services/`, la validation dans
  `utils/validation.js`.
- **Frontend** : ESM, Composition API avec `<script setup>`, appels HTTP par `fetch` sur des chemins
  relatifs (`/api/tasks`) pour passer par le proxy Vite.
- **Style** : 2 espaces, guillemets simples, points-virgules, fichiers courts quand c'est possible.
  Aucun formateur n'est configuré : ne reformate pas tout le repo dans une PR de correction.
- **Langue** : messages et libellés visibles en **français**, identifiants (variables, fonctions)
  en **anglais**. Commentaires « pourquoi », pas de commentaire qui répète le code.
- **Périmètre technique** : les corrections restent conformes au contrat du §8. Pas de nouvelle
  route, pas de nouveau champ, pas de dépendance sans nécessité.

### Charte UI (CDC, Annexe A — CR-6)

| Élément | Exigence |
| --- | --- |
| Bouton principal | Libellé exact « + Ajouter une tâche », fond `#007BFF`, survol `#0056b3` |
| Actions principales | En bleu |
| Erreurs | Texte `#c1121f`, fond `#ffeef0`, format « Erreur : [message] », directement sous l'action concernée |
| Liste | Fond clair, texte noir |
| Police | Arial ou Roboto, taille de base **14 px** |
| Comportement | La liste ne change **qu'après confirmation du succès** de l'API (CR-1, CR-4) |
| Libellés | Priorités affichées Faible / Moyenne / Élevée, tout en français (CR-3) |

L'état actuel viole plusieurs de ces points (Times New Roman 12 px, bouton d'action vert, priorité
affichée en brut) : c'est volontaire, ce sont les anomalies B-16 et B-17.

---

## 8. Contrat d'API attendu (cahier des charges)

| Route | Attendu | Comportement buggé actuel |
| --- | --- | --- |
| `GET /api/tasks` | `200` + tableau JSON, vide si aucune tâche | conforme |
| `POST /api/tasks` | `201` + objet créé si données valides, sinon `400` | toujours `201`, aucune validation |
| `PUT /api/tasks/:id` | `200` + objet mis à jour, `400` si invalide, `404` si id inconnu | écrase `createdAt`, n'actualise pas `updatedAt`, `null` en `200` |
| `DELETE /api/tasks/:id` | `204` sans corps, `404` si id inconnu | `204` même en cas d'échec |
| Toute route | JSON mal formé, id mal formé ou données invalides → `400` ; erreur interne → `500` | gestionnaire d'erreurs global : répond `200` |

- Champs : `title` (obligatoire, au moins un caractère autre qu'un espace), `description` (chaîne
  facultative, vide si absente), `priority` (`"low"` | `"medium"` | `"high"`, obligatoire),
  `createdAt` et `updatedAt` **définis par le serveur**, `dueDate` optionnel.
- `PUT` remplace ces champs et **ne permet pas** de modifier les dates serveur (CR-5).
- Les erreurs renvoient un objet JSON avec une propriété `error` descriptive ; le texte peut varier.
- `GET /api/tasks/:id` n'est **pas** exigé par le CDC : il sert de moyen de contrôle dans les tests,
  pas de fonctionnalité à noter.

---

## 9. État actuel et défauts connus

Étapes du module : 1 environnement ✅, 2 analyse ✅ (anomalies B-01 → B-17, issues 1 et 2),
3 `TESTING.md` ✅, 4 scénarios et cas de test ✅ (issues 3 et 4), **5 et 6 = tests et corrections :
à faire** (issues 5 à 8).

Aucun test n'existe dans le projet, et **aucun défaut n'est encore corrigé**.

### Backend

- `validateTaskPayload()` retourne toujours `true` : aucun contrôle de `title`, `priority`…
- `POST /api/tasks` renvoie toujours `201` ; `PUT` et `DELETE` renvoient toujours un succès.
- `PUT /api/tasks/:id` écrase `createdAt` et ne met pas à jour `updatedAt` ; renvoie `null` en `200`
  si l'id n'existe pas.
- `DELETE` renvoie `204` même quand la suppression échoue ; `GET /:id` ne renvoie pas `404`.
- Gestionnaire d'erreurs global : répond `200` au lieu d'un code 5xx.
- Schéma : `title` non obligatoire, `priority` typé `Number` alors que l'interface envoie
  `"low" | "medium" | "high"` (erreur de cast → `500` à la création).

### Frontend (`App.vue`)

- Aucun chargement initial des tâches (`onMounted` absent).
- Le bouton « Create task » de la barre d'outils recharge la liste au lieu de créer.
- Création optimiste avec un faux `_id`, sans gestion d'erreur ni retour arrière.
- `saveEditBuggy` utilise l'index de la liste au lieu de l'`_id` pour le `PUT`.
- `deleteTaskBuggy` envoie un `GET` au lieu d'un `DELETE`.
- Aucun message de succès/erreur exploitable, priorité affichée en brut (`medium`).
- Style non conforme à la charte (§7) : Times New Roman 12 px, bouton d'action en vert.

La liste exhaustive et hiérarchisée (gravité, exigence CR, risque R-xx, cas TC-xx) est dans le
rapport §3.2 et `Doc/TESTING.md` §4 : c'est la référence, pas ce résumé.

---

## 10. Tests et vérification

- Convention : `backend/test/*.test.js` (unitaire et intégration), `frontend/e2e/*.spec.js`
  (Playwright) ; `describe` / `it` en anglais, jeux de données préfixés `TEST-`.
- Le lanceur est **`node:test`** via un script `npm test` dans `backend/package.json` (à créer,
  issue 5). Une seule dépendance prévue : **Playwright** en devDependency du frontend.
- **Base `tasktimer_test` obligatoire** pour tout test destructif ; jamais `tasktimer`.
- Un test qui échoue à cause d'une anomalie est un **résultat**, pas une erreur de test : on le
  conserve et on l'exploite dans les sections 6 et 7 du rapport.
- **Ne jamais** adapter un test pour qu'il passe : c'est le code qui s'adapte au cahier des charges.
  Ne jamais marquer « réussi » un cas non exécuté : statuts « échoué », « bloqué » ou « non exécuté »
  avec la raison.
- Avant de déclarer une tâche finie : compiler/lancer ce qui existe (`node --check`, `npm run build`)
  et exécuter les tests concernés. Rapporter honnêtement ce qui a été vérifié et ce qui ne l'a pas
  été.

---

## 11. Documentation et journal

| Fichier | Rôle | Qui l'écrit |
| --- | --- | --- |
| `Doc/Rapport.docx` | Rapport d'évaluation, 10 sections imposées par le modèle ETML. Source de vérité du rendu final. | L'élève (l'agent aide à la rédaction) |
| `Doc/TESTING.md` | Concept, stratégie, environnement, cas de test. Miroir des sections 4 et 5 du rapport. | Élève + agent |
| `Doc/journal_de_travail.csv` | Journal de travail daté, relié aux commits. | **L'élève uniquement** |
| `Doc/S-450-01_Cahier_des_charges_TaskTimer.pdf` | CR-1 à CR-6, contrat API, 5 étapes, charte UI. | Fourni |
| `Doc/S-P450_Grille_evaluation_TaskTimer.pdf` | 43 critères, 86 points (ENV, ANA, CT, STR, PT, AUTO, RES, DOC, COR, PER, SEC). | Fourni |
| `Doc/S-P450_Modele_rapport_TaskTimer.pdf` | Structure obligatoire du rapport. | Fourni |

- Les PDF ne sont pas lisibles directement : `pdftotext -layout Doc/<fichier>.pdf -` (ajouter
  `| iconv -f latin1 -t utf-8` si les accents sortent mal).
- **Ne pas créer de rapport parallèle en Markdown** : tout contenu destiné à l'évaluation va dans
  `Doc/Rapport.docx`, section par section, en respectant les styles Word existants.
- Ne pas rédiger le journal de travail à la place de l'élève, et ne pas le modifier sans demande.
- Toute affirmation du rapport doit être adossée à une preuve (commande + sortie, mesure, capture).
  Pas de chiffre inventé, pas de test « réussi » sans exécution.
- Les ordinateurs de preuve (captures, exports, scripts jetables) restent dans `.local/`, non
  versionné ; seuls les chiffres et la commande sont recopiés dans `Doc/`.

---

## 12. Git, branches et commits

- **Ne pas pousser**, fusionner, publier ni supprimer une branche distante sans **demande explicite**
  de l'utilisateur.
- Le dépôt n'a qu'une branche, `main` (vérifié localement et sur `origin`) : il n'y a **pas** de
  `develop`. Les commits se font donc sur `main`, en local, et l'historique existant suit ce
  fonctionnement.
- Si une branche devient nécessaire : `type/description` (`feat/validation-titre`,
  `fix/put-404`, `docs/tests-strategie`), créée depuis `main`. Après fusion, la supprimer en local
  avec `git branch -d <branche>` (refusée si non fusionnée) ; `git push origin --delete` uniquement
  sur demande. Ne jamais supprimer `main`.
- **Ne pas nettoyer le travail en cours de l'élève** : `Doc/journal_de_travail.csv` et les
  modifications non commitées sont volontaires. Pas de `git stash`, `git checkout --`, `git reset`
  ni `git clean` sans demande.
- Si un état doit être mis de côté, le stasher **une issue à la fois** :
  `git stash push -u -m "issue 5 tests unitaires" -- backend/test backend/package.json`.

### Commits

- Format **Conventional Commits** : `type(scope): description à l'impératif, en minuscules`.
- Types : `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `style`, `build`.
- Scopes usuels : `tasks`, `backend`, `frontend`, `tests`, `rapport`, `testing`, `jdt`, `deps`,
  `agents`.
- Messages en **français**, comme tout l'historique du dépôt. Corps uniquement pour expliquer le
  **pourquoi**. Exemples :

```text
feat(tasks): valider le titre avant la création
fix(tasks): renvoyer 404 quand l'id est inconnu
test(backend): couvrir validateTaskPayload avec node:test
docs(testing): décrire la stratégie de test
chore(deps): ajouter playwright en devDependency
```

- L'historique mélange `Doc(...)`, `docs(...)`, `fix(rappor)` : **on ne réécrit pas le passé**, on
  applique le format à partir de maintenant.
- **Aucune mention de l'IA** : pas de nom d'assistant, de modèle ou d'outil, pas de co-auteur IA,
  pas de trailer « Generated with ». Le commit décrit le changement, pas qui l'a produit.
- Un commit = un sujet cohérent. Ne pas mélanger dans le même commit une correction de code, un
  test et une modification du rapport si l'un peut être relu sans l'autre.
- Une PR qui corrige un défaut cite l'anomalie et l'issue (`Fixes #12`, `B-03`).

### Issues GitHub

- Une issue = une étape ou une exigence, avec des **critères d'acceptation vérifiables** et, pour
  une correction, l'anomalie `B-xx` et le cas `TC-xx` concernés.
- État connu : 1 environnement, 2 anomalies, 3 `TESTING.md`, 4 scénarios et cas de test (traitées) ;
  5 à 8 = implémentation des tests et corrections (à faire).
- On **ajoute ou modifie** une issue que pour répondre à ce que demandent ses commentaires, sans
  plus ; on **demande avant d'enlever** du contenu.

---

## 13. Fichiers sensibles et versionnement

- Ne **jamais** versionner : `node_modules/`, `dist/`, `coverage/`, `.env*` (sauf `.env.example`),
  `.local/`, `*.log`, `bin/`, `obj/`, `__pycache__/`, les verrous Office `~$*` / `.~lock.*`, les
  secrets, jetons et identifiants.
- `.gitignore` existe à la racine et couvre déjà `node_modules/`, `.local/`, `.env*`, `dist` et
  `coverage` : vérifie avant d'ajouter une règle, ne le réécris pas à la légère.
- `AGENTS.md` est **versionné** : il reste suivi par Git et ne doit pas figurer dans `.gitignore`.
- `.local/` contient le MongoDB portable, la base locale, les logs, les scripts jetables et les
  preuves : **ne pas y écrire de code du projet**, ne pas le supprimer.
- `Doc/Rapport.docx` et `Doc/TESTING.md` sont versionnés ; ce sont des livrables, pas des brouillons.

---

## 14. Règles pour les agents IA

1. **Ne pas committer sans demande explicite.** Le travail non commité est visible dans
   `git status` : ne le nettoie pas, ne le stash, ne l'écrase pas.
2. **Une correction à la fois**, avec la preuve du test qui échouait avant et qui passe après.
   Ne corrige pas une anomalie absente du rapport et de `TESTING.md`.
3. **Ne pas inventer d'anomalie.** Tout défaut doit être reproduit (commande, réponse observée)
   avant d'être documenté ; sinon c'est une hypothèse `H-xx`, et ça se dit.
4. **Ne jamais toucher aux données de la base `tasktimer`** (démo). Tests destructifs :
   `tasktimer_test` uniquement.
5. **Ne pas modifier `.local/` ni `backend/.env`,** ne pas les committer.
6. **Ne pas rédiger `Doc/journal_de_travail.csv`** : il est tenu par l'élève.
7. **Demander avant de supprimer des lignes**, et ne pas élargir le périmètre au-delà de l'issue en
   cours (§6).
8. **Pas de capture d'écran ni de test navigateur non demandés.** Signale ce qui n'a pas été
   vérifié au lieu de l'affirmer.
9. **Réponses en français**, courtes et concrètes, tutoiement, tableaux pour les listes de critères,
   d'anomalies ou de tests, chemins relatifs à la racine.
10. **Toujours indiquer ce qui a été vérifié et ce qui ne l'a pas été**, et signaler les limites et
    les risques plutôt que de rassurer.

### Ton

Direct et pédagogique, tutoiement. Pas de flatterie ni de remplissage : expliquer la cause d'un
problème, proposer la correction la plus simple, signaler les limites et les risques.

### Résumé express

1. Je lis l'issue et je ne fais que ce qu'elle demande.
2. Je demande avant de supprimer des lignes.
3. Une anomalie, une correction, un test, une preuve.
4. Je ne touche pas à la base `tasktimer` ; les tests destructifs vont sur `tasktimer_test`.
5. Je ne rédige pas le journal de travail et je ne nettoie pas le travail non commité.
6. Je ne pousse rien et je ne commit rien sans demande.
7. Conventional Commits, en français, sans aucune mention d'IA.
8. Je dis ce que j'ai vérifié, et ce que je n'ai pas vérifié.
