# Règles de travail

Pour toute personne ou IA qui modifie ce dépôt.

## Avertissements

Ne jamais ignorer un avertissement : logs, compilation, tests, lint, dépendances, CI. Le signaler et proposer de l'examiner et de le corriger, même si la commande réussit et même s'il existait déjà. Le masquer ou monter un seuil n'est pas le corriger.

## Corrections

Pour chaque problème à corriger :

1. Trouver la cause, puis réfléchir à son propre correctif.
2. Chercher une solution plus propre, déjà documentée et déjà utilisée ailleurs. Citer la source, ou dire que la recherche n'a rien donné.
3. Comparer les deux, et garder la plus propre et la moins risquée.
4. Vérifier qu'elle ne cause pas d'autre problème : test qui échouait puis passe, suite complète, avertissements comparés avant et après.
