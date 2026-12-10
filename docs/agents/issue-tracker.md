# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (open blockers only; 0 means startable). `gh issue view <n> --json blockedBy` also lists closed blockers, so filter it: `--jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: post the explanation with `gh issue comment <number> --body "..."`, then `gh issue close <number>`. On an already-closed issue, `gh issue close --comment` drops the comment and still exits 0.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

File issues only into the user's own repo. Never file into `mattpocock/skills` (the repo these skills come from) unless the user owns it. In a fork, `gh` can default to the upstream parent, so before the first `gh issue create` of a session, check the target with `gh repo view --json nameWithOwner` and confirm it with the user if it is not their repo.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number>`, then `gh pr view <number> --comments` (off a TTY, `--comments` prints only the comments, not the body), and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

**One GitHub issue per spec, never one per ticket.**

- **A spec**: write the full text to `docs/specs/<feature>.md`, then create one short GitHub issue (a few lines of summary and a link to the file), added to the Project (see **GitHub Project** below).
- **Tickets**: write them as local files, never as GitHub issues: `.scratch/<feature>/issues/NN-<slug>.md` (`.scratch/` is git-ignored). Each file has a `# NN: <title>` heading, then `**What to build:**`, `**Blocked by:** NN, NN` (or `none`), `**Status:** <triage label>` and a checklist of acceptance criteria. Then add a task list to the spec's GitHub issue body, one line per ticket: `- [ ] NN: <title>`.

## When a skill says "fetch the relevant ticket"

- **A ticket** (a number like `07`, or a file): read `.scratch/<feature>/issues/NN-*.md`, then the spec it belongs to in `docs/specs/`.
- **A spec**: read its GitHub issue as in **Read an issue** above, then follow the link to `docs/specs/`.

## Ticket status, blocking and closing

- **Status** and **blocking** live in the ticket file: its `**Status:**` and `**Blocked by:**` lines. A ticket is startable when every ticket in its `Blocked by` line has `**Status:** done`. The GitHub sub-issue and native-dependency commands above don't apply to tickets.
- **A ticket is done**: set `**Status:** done` in its file, then tick its line in the spec's issue: `gh issue view <n> --json body --jq .body > body.md`, change `- [ ] NN:` into `- [x] NN:`, then `gh issue edit <n> --body-file body.md`.
- **Every ticket is done**: comment on the spec's issue, close it, and set its Project Status to Terminé.

## Pull requests

- **One PR per feature branch.** Its body must contain `Closes #<spec issue>` (the spec's GitHub issue, never a ticket number). GitHub then links the PR to the issue: the Project workflow **Pull request linked to issue** moves the issue to **En relecture**, and on merge **Pull request merged** moves it to **Terminé**.
- The `Closes` keyword only closes the issue when the PR targets the default branch (`main`). For a PR into another branch, close the issue by hand after the merge, as in **Close** above.
- Find the spec issue from the spec file: the `Suivi : #<n>` link in its header.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: list the map's open sub-issues with no assignee and no open blocker, in map order; the first wins. `gh api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`. Without sub-issues, read the children from the map's task list instead, and drop any with an assignee or an open issue in its `Blocked by` line.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.

## Conventions de ce dépôt

- Repo : `societe-e-ness/manager-digital`.
- Tickets rédigés en français, avec le vocabulaire de `GLOSSARY.md`.
- **Spec** : le texte complet vit dans `docs/specs/<feature>.md`, versionné avec le code. Son issue GitHub n'est qu'une carte de suivi : un résumé, le lien vers le fichier et la liste de tâches des tickets.
- **Tickets** : uniquement en local, dans `.scratch/<feature>/issues/` (ignoré par git), pour ne pas créer une issue GitHub par ticket. Les tickets d'avant GitHub restent dans l'historique git.
- Sous Windows, `gh` peut manquer du PATH du shell : `export PATH="$PATH:/c/Program Files/GitHub CLI"`.

## GitHub Project

Chaque issue créée est aussi ajoutée au Project n° 1 de l'organisation (https://github.com/orgs/societe-e-ness/projects/1), avec son Status :

```bash
url=$(gh issue create --title "..." --body "...")   # gh affiche l'URL créée
item=$(gh project item-add 1 --owner societe-e-ness --url "$url" --format json --jq .id)
gh project item-edit --project-id PVT_kwDOB9YNps4BtTA9 --id "$item" \
  --field-id PVTSSF_lADOB9YNps4BtTA9zhrdJkU --single-select-option-id <option>
```

Pour une issue déjà dans le Project, retrouver son item : `gh project item-list 1 --owner societe-e-ness --format json --jq '.items[] | select(.content.number == <n>) | .id'`.

Status (champ `PVTSSF_lADOB9YNps4BtTA9zhrdJkU`), d'après l'état de triage :

| Situation                                    | Status       | option id  |
| -------------------------------------------- | ------------ | ---------- |
| neuve, needs-triage, needs-info              | À trier      | `f75ad846` |
| ready-for-agent, ready-for-human             | À faire      | `e18bf179` |
| réalisation commencée (ticket pris, branche) | En cours     | `47fc9ee4` |
| PR ouverte                                   | En relecture | `aba860b9` |
| fermée (faite ou wontfix)                    | Terminé      | `98236657` |

Module (champ `PVTSSF_lADOB9YNps4BtTA9zhreAic`) : à remplir quand il est évident, sinon laisser vide.

| Module        | option id  |
| ------------- | ---------- |
| Socle         | `8350a27d` |
| Infra         | `1be6a086` |
| Passerelle IA | `891a8fa5` |
| Diffusion     | `4102fbab` |
| Meta          | `c3bb67ab` |
| Google        | `3ea800ba` |
| Contenu       | `2d1b6c3a` |
| Avis          | `b32dae60` |
| MCP           | `997fa452` |
