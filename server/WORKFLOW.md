# Workflow de développement des features

- Chaque feature a sa branche git dédiée, nommée `feature/<nom-de-la-feature>`.
- Pour commencer à travailler sur la feature, on lance le grill-me sur ce qu'on va vouloir développer pour être totalement au clair sur le **domaine et les termes** de la fonctionnalité (DDD)
- Le grill-me génère un **cadrage** (un document markdown) qui décrit le périmètre ainsi qu'une **spec**, les décisions et les choix techniques de la feature. Ces documents permettent de bien délimiter la feature, et sont disponibles sous `/docs`
- La spec vit dans `docs/specs/`. Sur GitHub, une issue de suivi courte pointe vers ce fichier, et elle est ajoutée au [Project n° 1](https://github.com/orgs/societe-e-ness/projects/1).
- A partir de la spec, on utilise le skill to-tickets, qui décompose la feature en tickets, à partir desquels on va pouvoir travailler. Les tickets restent en local dans `.scratch/<feature>/issues/` (pas d'issue GitHub par ticket) ; l'issue de la spec en porte la liste de tâches, cochée au fur et à mesure. Le détail est dans `docs/agents/issue-tracker.md`.
- Chaque ticket est réalisé en TDD ; codé/vérifié par celui qui le fait, puis commit sur la branche de la feature.
- On peut merge les commits au fur et à mesure sur la branche dev, et lorsque la branche est finie, on la supprime.
