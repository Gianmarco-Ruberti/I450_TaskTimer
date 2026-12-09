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

