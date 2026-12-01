# 00: Aligner l'arborescence back sur le README

**What to build:** Le README fixe l'architecture du back : `core/` pour le socle, qui n'importe jamais `modules/`, et `modules/` pour le métier, où les modules ne s'importent jamais entre eux. Au fil des intégrations RS, le code s'en est écarté. Le métier social est dans `core/plugin-social/`, les droits dans `core/rights/` au lieu de `core/authorization/`, et les erreurs dans `core/problems/` au lieu de `core/common/`. Ce ticket remet les dossiers à leur place avant l'Administration, qui s'appuie sur `core/accounts/` et `core/authorization/`. Il ne fait que déplacer des fichiers, sans rien changer au comportement.

**Blocked by:** —

Décisions (2026-12-01) :
- **Déplacements** :
  - `core/plugin-social/` → `modules/social/`. Les fichiers gardent leur nom : `plugin-social.controller.ts` est l'entrée côté Plugin WP.
  - `core/rights/` → `core/authorization/`, `me.controller.ts` compris.
  - `core/problems/` → `core/common/problems/`.
  - `core/crypto/` → `core/common/crypto/`.
- **Restent en place** : `core/plugin-auth/`, l'authentification OAuth du Plugin WP (ADR 0002), qui est du socle puisque `modules/social` s'en sert. Restent aussi `core/auth/`, `core/integrations/`, `core/database/`, `core/config/` et `core/health/`.
- **Aucun renommage** de classe, de module Nest (`RightsModule`, `RightsService` et `PluginSocialModule` gardent leur nom), de route ni de `type` d'erreur.
- **Constat préalable** : `plugin-social` ne dépend que du socle (auth, database, integrations, plugin-auth, problems, rights), et aucun dossier de `core/` ne l'importe. Le déplacement respecte donc la règle d'import sans autre changement.
- **Pas de contrôle automatique** de la règle d'import, car le server n'a pas d'ESLint. La règle reste écrite dans le README et vérifiée en revue de code.

**Status:** ready-for-agent

- [ ] Les quatre dossiers sont déplacés comme décrit, et les dossiers vides qui restent (`core/accounts/`) sont conservés tels quels
- [ ] Les imports de `server/src/` et de `server/test/` sont mis à jour, et `app.module.ts` importe le module social depuis `modules/social/`
- [ ] Aucun fichier de `core/` n'importe `modules/`
- [ ] La section « Architecture back-end » du README décrit exactement l'arborescence obtenue : `common/` (problems, crypto), `authorization/` (droits, `GET /me`), `plugin-auth/` (OAuth du Plugin WP), et `modules/social/` en lieu et place de « social »
- [ ] `npm run build`, les tests unitaires et les tests e2e passent, sans qu'aucun test soit modifié en dehors de ses imports
