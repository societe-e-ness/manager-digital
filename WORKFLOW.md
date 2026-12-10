# Workflow d'intégration d'une feature

Du besoin à `main`, en sept étapes. Le vocabulaire auquel doivent se référer les agents et les développeurs est dans : [GLOSSARY.md](GLOSSARY.md). Il est important !

Seule la colonne **Résultat attendu** est obligatoire : le Project, son automatisation et le travail des collègues en dépendent. La façon d'y arriver est libre ; les skills proposés ne sont qu'une option.

## Les étapes

| #   | Étape        | Résultat attendu                                                       | Sans les skills                                                                      | Avec les skills (Claude Code) |
| --- | ------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------- |
| 1   | Cadrer       | Termes nouveaux dans `GLOSSARY.md`, décisions dans `docs/adr/`         | Atelier ou discussion, puis mise à jour des fichiers à la main                       | `/grill-with-docs`            |
| 2   | Spécifier    | `docs/specs/<feature>.md` + une issue de suivi dans le Project         | Copier [`docs/specs/_modele.md`](docs/specs/_modele.md), puis créer l'issue de suivi | `/to-spec`                    |
| 3   | Découper     | Optionnel : un découpage en tâches, coché dans l'issue au fil de l'eau | Liste de tâches écrite directement dans l'issue                                      | `/to-tickets`                 |
| 4   | Développer   | Branche `feature/<feature>` depuis `main`, code testé                  | Au choix de chacun, tests compris                                                    | `/tdd`, `/implement`          |
| 5   | Ouvrir la PR | PR vers `main` avec `Closes #<issue de la spec>` dans la description   | Écrire `Closes #<n>` à la main dans la description                                   | `/pr`                         |
| 6   | Relire       | CI verte + une relecture humaine                                       | Relecture sur GitHub                                                                 | `/code-review` en plus        |
| 7   | Fusionner    | Merge de la PR, branche supprimée ; l'issue passe en « Terminé »       | —                                                                                    | —                             |

La mise en production ne fait pas partie de ce workflow : elle se fait à la main, depuis l'interface Vercel, en choisissant le commit de `main` à publier.

## Le suivi sur GitHub

- **Une issue par spec, jamais une par ticket.** L'issue porte la liste de tâches de la feature. Les tickets détaillés générés par `/to-tickets` restent en local (`.scratch/` est ignoré par git).
- **[Projet Manager Digital](https://github.com/orgs/societe-e-ness/projects/1)** : chaque issue a un Status.

  | Status       | Quand                                     | Qui                                                     |
  | ------------ | ----------------------------------------- | ------------------------------------------------------- |
  | À trier      | issue neuve, pas encore triée             | à la main, ou automatiquement à la création             |
  | À faire      | spec prête (`ready-for-agent` / `-human`) | à la main                                               |
  | En cours     | branche créée, développement commencé     | à la main                                               |
  | En relecture | PR ouverte avec `Closes #…`               | automatique (workflow « Pull request linked to issue ») |
  | Terminé      | PR fusionnée                              | automatique (workflow « Pull request merged »)          |

- **Labels de triage** : `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix` (voir `docs/agents/triage-labels.md`).

## Les éléments utilisés

| Élément                        | Rôle                                                               |
| ------------------------------ | ------------------------------------------------------------------ |
| `GLOSSARY.md`                  | Vocabulaire du métier, à respecter partout                         |
| `docs/adr/`                    | Décisions d'architecture, avec leur pourquoi                       |
| `docs/cadrage/`, `docs/specs/` | Cadrage et spec de chaque feature, versionnés avec le code         |
| `docs/specs/_modele.md`        | Modèle pour écrire une spec à la main                              |
| `.scratch/<feature>/issues/`   | Tickets locaux                                                     |
| `CLAUDE.md`, `docs/agents/`    | Où les skills trouvent le tracker, les labels et la doc du domaine |
| `.claude/skills/`              | Les skills (réinstallables via `skills-lock.json`)                 |
| `.github/workflows/ci.yml`     | CI : typage, build, tests, audit                                   |
| `.github/dependabot.yml`       | Mises à jour mensuelles des dépendances                            |
| `vercel.json`                  | Déploiement du front et de l'API                                   |

## Règles

- Versions exactes et stables pour toute dépendance (`--save-exact`), jamais `npm audit fix --force`.
- Aucune migration ni seed sur une base distante sans accord explicite.
