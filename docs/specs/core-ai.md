# Spec : Passerelle IA (core/ai)

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Décisions structurantes : aucune. Branche : `feature/core-ai`. Suivi : #47.

**Status:** ready-for-agent

## Problem Statement

Plusieurs fonctionnalités du Manager Digital vont s'appuyer sur l'IA : les Réponses suggérées aux Avis d'abord (#46), puis la génération de contenus, les rapports et le Dashboard.

Aujourd'hui, le Manager Digital ne sait appeler aucun modèle de langage (LLM) :

- aucun fournisseur n'est configuré, et aucune clé n'est prévue ;
- sans couche commune, chaque module referait à sa façon l'appel au fournisseur, la gestion de la clé, les réessais et le traitement des erreurs ;
- personne ne saurait combien coûte l'IA, ni quel modèle a produit quel texte ;
- une panne du fournisseur risquerait de bloquer des fonctionnalités qui pourraient s'en passer, comme la réponse manuelle à un Avis.

## Solution

Le Manager Digital dispose d'une Passerelle IA unique, utilisée par tous les modules qui ont besoin d'un LLM.

Un module lui transmet son prompt métier, le texte venu de l'extérieur (par exemple le texte d'un Avis), le type de tâche (par exemple « Réponses suggérées ») et le format de réponse attendu. La Passerelle choisit les réglages adaptés à la tâche, appelle le fournisseur et vérifie que la réponse respecte le format. Elle renvoie au module la réponse, le modèle utilisé et le nombre de tokens consommés.

La Passerelle gère seule ce qui est commun à tous les usages :

- la clé du fournisseur, et l'absence de clé : sans elle, la génération est désactivée et le reste du Manager Digital fonctionne ;
- la séparation entre les consignes et le texte venu de l'extérieur, pour limiter les injections de prompt ;
- les réessais quand le fournisseur a une panne passagère, avec un délai maximum ;
- une erreur claire quand l'IA reste indisponible, que le module peut afficher simplement ;
- le suivi de chaque appel (tâche, modèle, tokens), pour diagnostiquer un appel. Le coût global se lit dans la Console du fournisseur.

Une réponse générée est toujours une suggestion : elle n'est jamais publiée sans validation humaine.

Elle ne connaît aucune fonctionnalité : ce qu'est un Avis, ou comment y répondre, reste dans le module concerné.

## User Stories

### Développeur d'un module

1. En tant que développeur d'un module, je veux transmettre mon prompt métier, le type de tâche et le format attendu, pour obtenir une réponse sans connaître le fournisseur ni le modèle.
2. En tant que développeur d'un module, je veux transmettre à part le texte venu de l'extérieur, pour qu'il ne soit jamais pris pour une consigne par le modèle.
3. En tant que développeur d'un module, je veux recevoir une réponse déjà vérifiée par rapport au format attendu, pour ne pas avoir à traiter moi-même une réponse mal formée.
4. En tant que développeur d'un module, je veux savoir si la génération est disponible, pour masquer ou désactiver l'IA dans mon écran quand elle ne l'est pas.
5. En tant que développeur d'un module, je veux recevoir une erreur « IA indisponible » unique et claire, pour l'afficher simplement sans gérer chaque panne du fournisseur.
6. En tant que développeur d'un module, je veux tester mon module sans appeler le vrai fournisseur, pour que les tests soient gratuits, rapides et toujours identiques.

### Utilisateur agence

7. En tant qu'Utilisateur agence, je veux que le Manager Digital fonctionne normalement sans clé de fournisseur, pour pouvoir l'installer et l'utiliser avant d'avoir configuré l'IA.
8. En tant qu'Utilisateur agence, je veux connaître le coût de l'IA par environnement, pour suivre la dépense de la production à part de celle des essais.
9. En tant qu'Utilisateur agence, je veux savoir, pour un appel récent, quelle tâche l'a demandé, quel modèle a répondu et combien de tokens il a consommés, pour diagnostiquer un problème.
10. En tant qu'Utilisateur agence, je veux changer le modèle d'une tâche à un seul endroit, pour ajuster le coût ou la qualité sans toucher aux modules.

### Utilisateur client

11. En tant qu'Utilisateur client, je veux pouvoir continuer à utiliser une fonctionnalité quand l'IA est en panne (par exemple répondre moi-même à un Avis), pour ne pas être bloqué par le fournisseur.
12. En tant qu'Utilisateur client, je veux un message compréhensible quand l'IA ne répond pas, plutôt qu'une erreur technique.
13. En tant qu'Utilisateur client, je veux que toute réponse générée me soit proposée et jamais publiée sans ma validation, pour garder la main sur ce qui est publié en mon nom.

## Implementation Decisions

### Place dans l'architecture

- La Passerelle IA est un module du core. Elle ne dépend d'aucun module métier : ce sont les modules qui l'appellent.
- Les prompts métier vivent dans le module qui les utilise. Seuls les éléments communs à plusieurs modules vivent dans la Passerelle (décision validée avec Issa le 2026-12-03).

### Fournisseur et réglages par tâche

- Fournisseur : Anthropic, appelé avec son SDK officiel, installé en version exacte.
- Chaque type de tâche est associé, dans le code de la Passerelle, à trois réglages : le modèle, la longueur maximale de la réponse et l'activation ou non de la réflexion du modèle. Un module ne choisit jamais ces réglages.
- Première tâche : « Réponses suggérées », associée à Haiku 5.5, environ 1 000 tokens au maximum, réflexion désactivée, comme pendant le test (voir Further Notes).

### Contrat d'appel

- Entrée : le prompt système, le prompt utilisateur, le texte venu de l'extérieur (transmis à part), le type de tâche et le schéma de la réponse attendue.
- Sortie : la réponse validée, le modèle utilisé, les tokens en entrée et en sortie.
- Le schéma est envoyé au fournisseur avec sa fonction de sorties structurées : le modèle est contraint de produire une réponse qui le respecte. Le module n'a pas à décrire le format dans son prompt.
- La réponse est ensuite validée avec zod, comme la configuration. Si elle ne respecte pas le schéma, ou si le fournisseur signale qu'il n'a pas pu le respecter, la Passerelle redemande une seule fois, puis renvoie l'erreur « IA indisponible ».
- Si la réponse est coupée parce qu'elle a atteint la longueur maximale, la Passerelle ne redemande pas : elle renvoie l'erreur « IA indisponible » et le signale dans les logs, pour qu'on augmente la limite de la tâche.

### Texte venu de l'extérieur

- Le texte écrit par des personnes extérieures (par exemple le texte d'un Avis) est transmis à part par le module. La Passerelle le place dans le prompt entre des délimiteurs, avec une consigne commune : ce qui est délimité est une donnée, jamais une instruction.
- Cette protection rend les injections de prompt plus difficiles, sans les empêcher à coup sûr. La vraie protection est la règle suivante : une réponse générée par la Passerelle n'est jamais publiée sans validation humaine.

### Clé du fournisseur

- Une clé par environnement (développement, préproduction, production), créée sur le compte Console de l'agence et nommée clairement (par exemple `manager-digital-prod`). La clé de production est gardée par la personne qui gère le déploiement.
- La clé est lue dans une variable d'environnement optionnelle, validée au démarrage avec le reste de la configuration.
- Sans clé, le serveur démarre normalement. La Passerelle indique que la génération est désactivée, et tout appel renvoie l'erreur « IA indisponible ».
- La clé n'apparaît jamais dans les logs, les erreurs ou les réponses.

### Pannes et réessais

- Erreurs passagères réessayées : trop de requêtes, fournisseur surchargé, erreur serveur du fournisseur, délai dépassé.
- Les autres erreurs (clé invalide, requête refusée) ne sont pas réessayées.
- Les réessais sont faits par le SDK du fournisseur, réglé sur 2 réessais au maximum (3 essais au total), avec une attente qui augmente entre les essais. La Passerelle n'ajoute pas ses propres réessais.
- La Passerelle impose un délai maximum de 30 secondes pour l'ensemble des essais : au-delà, elle coupe la requête, même si le SDK voulait encore réessayer.

### Erreur « IA indisponible »

- Une seule erreur, au format Problem Details (RFC 9457), avec le statut HTTP 503. Elle s'appuie sur le mécanisme Problem Details déjà présent dans le core.
- Le message est lisible par un Utilisateur client. Le détail technique reste dans les logs.

### Suivi des appels et coût

- Chaque appel est enregistré dans les logs : type de tâche, modèle, tokens en entrée et en sortie, durée, nombre d'essais, résultat (succès ou échec). Ces logs servent à diagnostiquer un appel récent : l'hébergeur ne les garde que peu de temps (1 heure à 1 jour selon l'offre), ils ne servent donc pas à suivre le coût.
- Le coût global se lit dans la Console du fournisseur, qui affiche la consommation par clé, donc par environnement.
- Le contenu des prompts et des réponses n'est jamais enregistré, dans aucun environnement, car il contient des données personnelles (prénom et texte des Avis).
- Pas de table en base pour l'instant.

## Testing Decisions

### Principes

- Aucun test n'appelle le vrai fournisseur : les tests sont gratuits, rapides et donnent toujours le même résultat.
- Un faux fournisseur intercepte les appels réseau, sur le modèle du faux Meta Graph (`FakeGraph`, utilisé dans les tests e2e de Diffusion). Il ne répond qu'aux réponses déclarées par le test, et tout appel imprévu fait échouer le test.
- On teste ce qu'un module voit de la Passerelle (la réponse, le modèle, les tokens, l'erreur), pas son fonctionnement interne.
- Les délais (attente entre les essais, 30 secondes maximum) sont simulés ou réduits, pour que les tests ne durent pas 30 secondes.
- La Passerelle n'a pas de route HTTP : elle est testée directement, comme le ferait un module qui l'appelle. Le test de bout en bout, d'une route jusqu'au faux fournisseur, viendra avec #46.

### Scénarios

Réponse :

- Le fournisseur renvoie une réponse conforme : la Passerelle renvoie la réponse, le modèle et les tokens en entrée et en sortie.
- La tâche « Réponses suggérées » est envoyée au fournisseur avec le modèle Haiku 5.5, la longueur maximale prévue, la réflexion désactivée et le schéma attendu.
- Le texte venu de l'extérieur arrive dans le prompt envoyé au fournisseur, entre les délimiteurs.
- Une réponse non conforme au schéma, puis une réponse conforme : succès, après exactement 2 appels.
- Deux réponses non conformes au schéma : erreur « IA indisponible », après exactement 2 appels.
- Une réponse coupée à la longueur maximale : erreur « IA indisponible », après 1 seul appel, et une ligne de log qui le signale.

Pannes :

- Une erreur passagère, puis un succès : la Passerelle renvoie la réponse.
- Trois erreurs passagères : erreur « IA indisponible », après exactement 3 appels.
- Une clé refusée par le fournisseur : erreur « IA indisponible », après 1 seul appel, sans réessai.
- Un fournisseur qui ne répond pas : abandon au bout de 30 secondes, erreur « IA indisponible ».

Clé absente :

- Sans clé, le serveur démarre, la Passerelle indique que la génération est désactivée, et un appel renvoie « IA indisponible » sans aucun appel au fournisseur.
- La validation de la configuration accepte une clé absente ou vide (sur le modèle des tests existants de la configuration).

Erreur et logs :

- L'erreur « IA indisponible » est au format Problem Details, avec le statut 503.
- Chaque appel produit une ligne de log avec la tâche, le modèle, les tokens, la durée, le nombre d'essais et le résultat.
- Les logs ne contiennent jamais le contenu des prompts, celui des réponses, ni la clé.

## Out of Scope

- Les prompts métier : celui des Réponses suggérées vit dans le module des Avis, avec #46. Chaque futur usage de l'IA apportera le sien.
- Le choix du modèle pour les futures tâches (contenus, rapports, Dashboard) : il se fera tâche par tâche, avec un test comme celui fait pour les Réponses suggérées.
- Le repli automatique sur un autre modèle ou un autre fournisseur quand le fournisseur principal est en panne.
- Le streaming, c'est-à-dire l'affichage de la réponse au fur et à mesure de sa génération.
- Le coût par tâche, un écran de suivi des coûts ou l'enregistrement des appels en base : la Console du fournisseur suffit tant qu'il n'y a qu'une tâche. Ce besoin reviendra avec la deuxième tâche.
- Le changement de modèle depuis l'interface : il se fait dans le code.
- Les limites d'utilisation (un nombre maximum d'appels ou un budget par Client).
- La mise en cache des réponses, pour ne pas payer deux fois la même génération.
- L'envoi d'images ou de documents au modèle : la Passerelle ne traite que du texte.

## Further Notes

### Choix du modèle pour les Réponses suggérées

Test fait le 2026-12-08 dans le Playground de la Console Anthropic, sur des Avis de test :

| Modèle     | Avis testés | Qualité                        | Coût par appel | Durée   |
| ---------- | ----------- | ------------------------------ | -------------- | ------- |
| Haiku 5.5  | 10          | 4 bonnes, 6 moyennes, 0 fausse | ~0,0003 $      | 3 à 4 s |
| Sonnet 5.5 | 5           | équivalente                    | ~0,01 $        | 7 à 8 s |

Décision : Haiku 5.5. Sonnet est environ 30 fois plus cher et 2 fois plus lent, pour une qualité équivalente.

Limites connues des réponses de Haiku :

- il répète parfois des réponses déjà publiées ;
- il se trompe parfois sur l'accord en genre, d'où la consigne d'utiliser le prénom ;
- la réflexion étendue (extended thinking) double à peu près le coût (~0,0008 $ par appel), sans gain mesuré.

Le test a été fait sans réflexion, avec le format JSON décrit dans le prompt. Avec les sorties structurées, les prompts devront être simplifiés (le format n'y sera plus décrit) et retestés, avec #46.

### Dépendances

- Cette spec bloque #46 (Avis Google), qui utilisera la Passerelle pour les Réponses suggérées.
- Chaque version de modèle finit par être retirée par Anthropic : il faudra changer le modèle associé à la tâche. Comme cette association vit à un seul endroit, le changement est limité.

### Points ouverts avec #46

Le prompt testé ne correspond pas encore à la spec de #46 sur quatre points, à trancher avec Mathis :

- la langue : décision d'équipe du 2026-12-08, toujours en français pour la V1.1, alors que #46 prévoit de répondre dans la langue de l'Avis ;
- les réponses déjà publiées : le prompt testé les utilise, #46 ne les lit pas ;
- le ton : le prompt testé a un « ton souhaité » par Client, #46 le met hors périmètre ;
- les données transmises : le prompt testé ajoute l'activité et les services du Client.

### À faire avant validation

- Ajouter « Passerelle IA », et si besoin « Avis » et « Réponses suggérées », dans GLOSSARY.md, en vérifiant avec Mathis pour ne pas définir le même mot deux fois.
- Faire valider par Issa les changements du 2026-12-24 (sorties structurées, réglages par tâche, réessais par le SDK, suivi des coûts dans la Console, texte venu de l'extérieur, une clé par environnement).

### À faire avant la mise en production

- Faire valider par l'agence le traitement RGPD : le prénom et le texte des Avis sont envoyés à Anthropic, qui devient sous-traitant (accord de traitement des données accepté pour le compte de l'agence, information des Clients).
