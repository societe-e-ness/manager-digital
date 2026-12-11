# Workflow d'intégration d'une feature

De l'issue à `main`, en sept étapes. Ce fichier dit **quoi** faire. Le détail (colonnes du Project, CI, Dependabot, commandes) est dans le doc [Manager Digital : méthode de travail GitHub](https://claude.ai/artifact/Px9aEsaay3xKiCDyknBthE). La façon de faire avec les skills est dans [docs/workflow-skills.md](docs/workflow-skills.md).

## Rôles

| Qui             | Ce qu'il fait                                                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chef de projet  | Crée les issues de besoin (feature, demande client, bug remonté), en « À trier ». Priorise. Tranche le métier pendant la spec, la valide, recette sur la préprod |
| Dev responsable | Assigné à l'issue au tri. Écrit la spec avec le chef de projet, découpe les tickets, développe, ouvre la PR                                                      |
| Autre dev       | Relit la PR                                                                                                                                                      |
| Les devs        | Créent seulement les issues techniques découvertes en route (dette, dépendances, infra, bug trouvé en codant), en « À trier »                                    |

Le parcours d'un besoin :

1. **Besoin** : le chef de projet crée l'issue (quoi, pourquoi, pour qui, urgence), en « À trier ».
2. **Tri** (point court, à trois) : accepté, refusé (`wontfix`) ou à préciser (`needs-info`, le chef de projet va chercher l'info). Un dev est assigné, le Module est rempli.
3. **Spec** : le dev l'écrit dans `docs/specs/<feature>.md` en interrogeant le chef de projet. L'issue du besoin _devient_ la carte de la spec : son corps est remplacé par un résumé, le lien vers la spec et la liste des tickets. Aucune nouvelle issue. Spec validée par le chef de projet : `ready-for-human`, « À faire ».
4. **Réalisation** : les étapes ci-dessous. Le dev coche les tickets dans la carte au fil de l'eau : c'est la vue de suivi du chef de projet.
5. **Recette** : après la fusion, le chef de projet recette sur la préprod.

Une spec = un seul dev : les tickets vivent dans `.scratch/`, non versionné, donc sur sa seule machine. On se répartit le travail par feature, pas par ticket.

## Les étapes

| #   | Étape                       | Ce qu'on fait                                                                                                              | Ce qui se passe tout seul                         |
| --- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 1   | Créer l'issue et la branche | Une issue = une spec = une feature. Branche `feature/<feature>` créée depuis l'issue, pour les lier. Carte en « En cours » | —                                                 |
| 2   | Développer                  | Code testé, avec le vocabulaire de [GLOSSARY.md](GLOSSARY.md)                                                              | —                                                 |
| 3   | Pousser                     | Autant de commits et de push qu'on veut, sur sa branche                                                                    | Pas de CI tant qu'aucune PR n'est ouverte         |
| 4   | Ouvrir la PR                | PR vers `main` avec `Closes #<issue>` dans la description                                                                  | La CI démarre, la carte passe en « En relecture » |
| 5   | Relire et corriger          | Relecture humaine, corrections sur la même branche jusqu'à validation                                                      | La CI repasse à chaque push                       |
| 6   | Fusionner                   | CI verte et relecture OK : **Squash and merge**, puis **Delete branch**                                                    | L'issue se ferme, la carte passe en « Terminé »   |
| 7   | Nettoyer en local           | `git switch main`, `git pull --prune`, `git branch -D feature/<feature>`                                                   | —                                                 |

Pour créer la branche liée : sur l'issue, _Development_ → _Create a branch_ (en la renommant `feature/<feature>`), ou `gh issue develop <n> --name feature/<feature> --base main`.

## Règles

- Pas de push direct sur `main` : tout passe par une PR verte et relue.
- Une issue par spec, pas une par petite tâche. On la découpe en sous-issues si besoin.
- Le vocabulaire de `GLOSSARY.md` est à respecter partout. Les règles pour le modifier restent à définir.
- Versions exactes et stables pour toute dépendance (`--save-exact`), jamais `npm audit fix --force`.
- Aucune migration ni seed sur une base distante sans accord explicite.

La mise en production ne fait pas partie de ce workflow : elle se fait à la main, depuis l'interface Vercel, en choisissant le commit de `main` à publier.

## Note finale

Le processus n'est pas documenté exhaustivement ; n'hésitez pas à faire remonter ce qui ne serait pas clair, une interrogation sur le processus, ou une idée pour l'améliorer !
