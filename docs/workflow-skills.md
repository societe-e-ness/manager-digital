# Le workflow avec les skills (Claude Code)

Les skills d'AI Hero (`.claude/skills/`, réinstallables via `skills-lock.json`) aident à suivre le [WORKFLOW.md](../WORKFLOW.md). Ils sont optionnels : seul le résultat de chaque étape compte.

| Étape du workflow           | Skill                   | Ce qu'il fait                                                                                   |
| --------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------- |
| Avant l'issue : cadrer      | `/grill-with-docs`      | Pose les questions sur la feature, met à jour `GLOSSARY.md` et `docs/adr/`                      |
| 1. Créer l'issue            | `/to-spec`              | Écrit la spec et crée l'issue dans le Project, avec le label `ready-for-agent`                  |
| 1 bis. Découper (optionnel) | `/to-tickets`           | Découpe la spec en tickets locaux dans `.scratch/<feature>/issues/` (ignoré par git)            |
| 2. Développer               | `/tdd`, `/implement`    | Développe en test d'abord, ou enchaîne les tickets de la spec                                   |
| 4. Ouvrir la PR             | `/pr`                   | Rédige la description de la PR, avec `Closes #<issue>`                                          |
| 5. Relire                   | `/code-review`          | Première relecture par l'IA (standards du dépôt et respect de la spec) ; un humain valide ensuite |

La branche (étape 1), les push, la fusion et le nettoyage se font comme dans le WORKFLOW.md, sans skill.

## Où les skills trouvent leurs infos

| Fichier                        | Rôle                                                       |
| ------------------------------ | ---------------------------------------------------------- |
| `CLAUDE.md`, `docs/agents/`    | Le tracker (GitHub, une issue par spec), les labels, la doc du domaine |
| `GLOSSARY.md`, `docs/adr/`     | Le vocabulaire du métier et les décisions d'architecture   |
| `docs/cadrage/`, `docs/specs/` | Cadrage et spec de chaque feature                          |
| `docs/specs/_modele.md`        | Modèle pour écrire une spec à la main, sans skill          |
