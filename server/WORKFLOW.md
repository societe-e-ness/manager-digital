# Workflow de développement des features

- Chaque feature a sa branche git dédiée, nommée `feature/<nom-de-la-feature>`.
- Pour commencer à travailler sur la feature, on lance le grill-me sur ce qu'on va vouloir développer pour être totalement au clair sur le **domaine et les termes** de la fonctionnalité (DDD)
- Le grill-me génère un **cadrage** (un document markdown) qui décrit le périmètre ainsi qu'une **spec**, les décisions et les choix techniques de la feature. Ces documents permettent de bien délimiter la feature, et sont disponibles sous `/docs`
- A partir du cadrage, on peut utiliser le skill to-tickets, qui va décomposer la feature en tickets, à partir desquels on va pouvoir travailler.
- Chaque ticket est réalisé en TDD ; codé/vérifié par celui qui le fait, puis commit sur la branche de la feature.
- On peut merge les commits au fur et à mesure sur la branche dev, et lorsque la branche est finie, on la supprime.
