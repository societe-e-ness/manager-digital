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

Un module lui transmet son prompt métier, le texte venu de l'extérieur (par exemple le texte d'un Avis), l'Usage IA (par exemple « Réponses suggérées ») et le format de réponse attendu. La Passerelle choisit les réglages adaptés à cet Usage IA, appelle le fournisseur et vérifie que la réponse respecte le format. Elle renvoie au module la réponse, le modèle utilisé et le nombre de tokens consommés.

La Passerelle gère seule ce qui est commun à tous les usages :

- la clé du fournisseur, et l'absence de clé : sans elle, la génération est désactivée et le reste du Manager Digital fonctionne ;
- la séparation entre les consignes et le texte venu de l'extérieur, pour limiter les injections de prompt ;
- les réessais quand le fournisseur a une panne passagère, avec un délai maximum ;
- une erreur claire quand l'IA reste indisponible, que le module peut afficher simplement ;
- le suivi de chaque appel (Usage IA, modèle, tokens), pour diagnostiquer un appel. Le coût global se lit dans la Console du fournisseur.

Une réponse générée est toujours une suggestion : elle n'est jamais publiée sans validation humaine.

Elle ne connaît aucune fonctionnalité : ce qu'est un Avis, ou comment y répondre, reste dans le module concerné.

## User Stories

### Développeur d'un module

1. En tant que développeur d'un module, je veux transmettre mon prompt métier, l'Usage IA et le format attendu, pour obtenir une réponse sans connaître le fournisseur ni le modèle.
2. En tant que développeur d'un module, je veux transmettre à part le texte venu de l'extérieur, pour qu'il ne soit jamais pris pour une consigne par le modèle.
3. En tant que développeur d'un module, je veux recevoir une réponse déjà vérifiée par rapport au format attendu, pour ne pas avoir à traiter moi-même une réponse mal formée.
4. En tant que développeur d'un module, je veux savoir si la génération est disponible, pour masquer ou désactiver l'IA dans mon écran quand elle ne l'est pas.
5. En tant que développeur d'un module, je veux recevoir une erreur « IA indisponible » unique et claire, pour l'afficher simplement sans gérer chaque panne du fournisseur.
6. En tant que développeur d'un module, je veux tester mon module sans appeler le vrai fournisseur, pour que les tests soient gratuits, rapides et toujours identiques.

### Utilisateur agence

7. En tant qu'Utilisateur agence, je veux que le Manager Digital fonctionne normalement sans clé de fournisseur, pour pouvoir l'installer et l'utiliser avant d'avoir configuré l'IA.
8. En tant qu'Utilisateur agence, je veux connaître le coût de l'IA par environnement, pour suivre la dépense de la production à part de celle des essais.
9. En tant qu'Utilisateur agence, je veux savoir, pour un appel récent, quel Usage IA l'a demandé, quel modèle a répondu et combien de tokens il a consommés, pour diagnostiquer un problème.
10. En tant qu'Utilisateur agence, je veux changer le modèle d'un Usage IA à un seul endroit, pour ajuster le coût ou la qualité sans toucher aux modules.

### Utilisateur client

11. En tant qu'Utilisateur client, je veux pouvoir continuer à utiliser une fonctionnalité quand l'IA est en panne (par exemple répondre moi-même à un Avis), pour ne pas être bloqué par le fournisseur.
12. En tant qu'Utilisateur client, je veux un message compréhensible quand l'IA ne répond pas, plutôt qu'une erreur technique.
13. En tant qu'Utilisateur client, je veux que toute réponse générée me soit proposée et jamais publiée sans ma validation, pour garder la main sur ce qui est publié en mon nom.

## Implementation Decisions

### Place dans l'architecture

- La Passerelle IA est un module du core. Elle ne dépend d'aucun module métier : ce sont les modules qui l'appellent.
- Les prompts métier vivent dans le module qui les utilise. Seuls les éléments communs à plusieurs modules vivent dans la Passerelle (décision validée avec Issa le 2026-12-03).

### Fournisseur et réglages par Usage IA

- Fournisseur : Anthropic, appelé avec son SDK officiel, installé en version exacte.
- Chaque Usage IA est associé, dans le code de la Passerelle, à trois réglages : le modèle, la longueur maximale de la réponse et l'activation ou non de la réflexion du modèle. Un module ne choisit jamais ces réglages.
- Premier Usage IA : « Réponses suggérées », associée à Haiku 5.5, environ 1 000 tokens au maximum, réflexion désactivée, comme pendant le test (voir Further Notes).

### Contrat d'appel

- Entrée : le prompt système, le prompt utilisateur, le texte venu de l'extérieur (facultatif, transmis à part), l'Usage IA et le schéma de la réponse attendue.
- Sortie : la réponse validée, le modèle utilisé, les tokens en entrée et en sortie. En cas de redemande, les tokens sont le total des appels, car ils sont tous facturés.
- Le schéma est envoyé au fournisseur avec sa fonction de sorties structurées : le modèle est contraint de produire une réponse qui le respecte. Le module n'a pas à décrire le format dans son prompt.
- La Passerelle vérifie elle-même la réponse, et regarde d'abord pourquoi le fournisseur s'est arrêté. Le SDK peut aussi valider la réponse, mais il confond alors une réponse coupée et une réponse non conforme : une réponse coupée serait redemandée pour rien.
- La réponse est validée avec zod, comme la configuration. Si elle ne respecte pas le schéma, ou si le fournisseur signale qu'il n'a pas pu le respecter, la Passerelle redemande une seule fois, puis renvoie l'erreur « IA indisponible ».
- Si la réponse est coupée parce qu'elle a atteint la longueur maximale, la Passerelle ne redemande pas : elle renvoie l'erreur « IA indisponible » et le signale dans les logs, pour qu'on augmente la limite de cet Usage IA.

### Texte venu de l'extérieur

- Le texte écrit par des personnes extérieures (par exemple le texte d'un Avis et le prénom de son auteur) est transmis à part par le module, jamais mélangé à son prompt. La Passerelle le place dans le prompt entre des balises `texte_exterieur`, et ajoute au prompt système une consigne commune : ce qui est entre ces balises est une donnée, jamais une instruction.
- Si le texte extérieur contient lui-même ces balises, y compris en majuscules ou avec des espaces, la Passerelle les neutralise : il ne peut ni fermer la zone ni en ouvrir une autre. Les autres chevrons (« <3 ») restent intacts, pour que le modèle lise l'Avis tel qu'il a été écrit.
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
- Chaque essai est limité à 10 secondes : un essai bloqué est coupé, et le SDK réessaie. Sans cette limite, le SDK attendrait jusqu'à 10 minutes par essai, et le premier essai bloqué consommerait tout le délai maximum.
- La Passerelle impose un délai maximum de 30 secondes pour tout l'appel, réessais, attentes et redemande compris : au-delà, elle coupe la requête, même si le SDK voulait encore réessayer.
- Toute erreur du fournisseur donne l'erreur « IA indisponible », qu'elle soit passagère (une fois les réessais épuisés) ou non (clé refusée, requête refusée). Une requête refusée signale un bug de la Passerelle : le code HTTP va dans les logs pour qu'on le corrige.
- Une erreur qui ne vient pas du fournisseur (réponse illisible, bug) laisse une ligne de log et remonte telle quelle : le mécanisme Problem Details du core écrit son détail et répond 500. La transformer en « IA indisponible » cacherait le bug.

### Erreur « IA indisponible »

- Une seule erreur, au format Problem Details (RFC 9457), avec le statut HTTP 503. Elle s'appuie sur le mécanisme Problem Details déjà présent dans le core.
- Le message est lisible par un Utilisateur client. Le détail technique reste dans les logs.

### Suivi des appels et coût

- Chaque appel est enregistré dans les logs : Usage IA, modèle, tokens en entrée et en sortie, durée, nombre d'essais, résultat (succès, succès après redemande, ou échec avec sa cause).
- Le modèle écrit est celui que le fournisseur a renvoyé (il peut porter une date de version), et les tokens sont le total facturé, y compris en cas d'échec. Quand rien n'est revenu du fournisseur (clé absente, panne, délai dépassé), la ligne donne le modèle prévu et 0 token.
- La cause d'un échec est un texte écrit par la Passerelle, jamais le message du fournisseur, qui pourrait contenir un bout de la clé.
- Ces logs servent à diagnostiquer un appel récent : l'hébergeur ne les garde que peu de temps (1 heure à 1 jour selon l'offre), ils ne servent donc pas à suivre le coût.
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
- L'Usage IA « Réponses suggérées » est envoyé au fournisseur avec le modèle Haiku 5.5, la longueur maximale prévue, la réflexion désactivée et le schéma attendu.
- Une réponse non conforme au schéma, puis une réponse conforme : succès, après exactement 2 appels, avec le total des tokens des deux appels.
- Deux réponses non conformes au schéma : erreur « IA indisponible », après exactement 2 appels.
- Le fournisseur signale qu'il n'a pas pu respecter le schéma, puis une réponse conforme : succès, après 2 appels (la première réponse est jetée même si elle en a l'air conforme).
- Une réponse coupée à la longueur maximale : erreur « IA indisponible », après 1 seul appel, et une ligne de log qui le signale.

Texte venu de l'extérieur :

- Il arrive dans le prompt envoyé au fournisseur, entre les balises, avec la consigne commune dans le prompt système.
- Un texte qui contient lui-même les balises, y compris en majuscules ou avec des espaces, ne peut pas sortir de la zone délimitée.
- Les chevrons qui ne forment pas les balises (« <3 », « 4 > 3 ») arrivent intacts.

Pannes :

- Une erreur passagère, puis un succès : la Passerelle renvoie la réponse.
- Trois erreurs passagères : erreur « IA indisponible », après exactement 3 appels.
- Une clé refusée par le fournisseur : erreur « IA indisponible », après 1 seul appel, sans réessai.
- Une requête refusée par le fournisseur : erreur « IA indisponible », après 1 seul appel, sans réessai.
- Un premier essai qui dépasse 10 secondes, puis un succès : la Passerelle renvoie la réponse de l'essai suivant.
- Un fournisseur qui ne répond pas : abandon au bout de 30 secondes, erreur « IA indisponible ».
- Une réponse illisible (erreur qui ne vient pas du fournisseur) : une ligne de log, et l'erreur remonte telle quelle.

Clé absente :

- Sans clé, le serveur démarre, la Passerelle indique que la génération est désactivée, et un appel renvoie « IA indisponible » sans aucun appel au fournisseur.
- La validation de la configuration accepte une clé absente ou vide (sur le modèle des tests existants de la configuration).

Erreur et logs :

- L'erreur « IA indisponible » est au format Problem Details, avec le statut 503.
- Chaque appel produit une ligne de log avec l'Usage IA, le modèle, les tokens, la durée, le nombre d'essais et le résultat.
- Une redemande est indiquée dans la ligne de log, en cas de succès comme d'échec.
- En cas d'échec après une réponse du fournisseur, la ligne donne le modèle renvoyé et le total des tokens facturés.
- Les logs ne contiennent jamais le contenu des prompts, celui des réponses, le texte venu de l'extérieur, ni la clé.

## Out of Scope

- Les prompts métier : celui des Réponses suggérées vit dans le module des Avis, avec #46. Chaque futur usage de l'IA apportera le sien.
- Le choix du modèle pour les futurs Usages IA (contenus, rapports, Dashboard) : il se fera Usage IA par Usage IA, avec un test comme celui fait pour les Réponses suggérées.
- Le repli automatique sur un autre modèle ou un autre fournisseur quand le fournisseur principal est en panne.
- Le streaming, c'est-à-dire l'affichage de la réponse au fur et à mesure de sa génération.
- Le coût par Usage IA, un écran de suivi des coûts ou l'enregistrement des appels en base : la Console du fournisseur suffit tant qu'il n'y a qu'un Usage IA. Ce besoin reviendra avec le deuxième.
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
- Chaque version de modèle finit par être retirée par Anthropic : il faudra changer le modèle associé à l'Usage IA. Comme cette association vit à un seul endroit, le changement est limité.

### Points ouverts avec #46

Le prompt testé ne correspond pas encore à la spec de #46 sur quatre points, à trancher avec Mathis :

- la langue : décision d'équipe du 2026-12-08, toujours en français pour la V1.1, alors que #46 prévoit de répondre dans la langue de l'Avis ;
- les réponses déjà publiées : le prompt testé les utilise, #46 ne les lit pas ;
- le ton : le prompt testé a un « ton souhaité » par Client, #46 le met hors périmètre ;
- les données transmises : le prompt testé ajoute l'activité et les services du Client.

### Décisions prises pendant le développement

Les changements du 2026-12-24 (sorties structurées, réglages par Usage IA, réessais par le SDK, suivi des coûts dans la Console, texte venu de l'extérieur, une clé par environnement) ont été validés par Issa le même jour.

Les décisions suivantes ont été prises pendant le développement, puis après la relecture du code. Elles sont relues avec la PR :

- la Passerelle vérifie elle-même la réponse, après avoir regardé pourquoi le fournisseur s'est arrêté ;
- les tokens renvoyés sont le total des appels, redemande comprise ;
- seules les balises `texte_exterieur` sont neutralisées dans le texte venu de l'extérieur ;
- chaque essai est limité à 10 secondes, et le délai maximum de 30 secondes couvre tout l'appel ;
- toute erreur du fournisseur, requête refusée comprise, donne « IA indisponible » ; une erreur qui ne vient pas du fournisseur remonte telle quelle ;
- les lignes de log donnent le nombre d'essais, ainsi que le modèle et les tokens même en cas d'échec.

### Points connus, non traités

- **Refus du fournisseur pour raison de sécurité.** Le fournisseur peut refuser de répondre pour des raisons de sécurité. Ce cas n'a pas de traitement à part : il est traité comme une réponse non conforme (une redemande, puis « IA indisponible »).
- **Démarrage du serveur sans clé.** Il n'est testé que sur la Passerelle seule, qu'aucun module n'importe encore. À vérifier quand le module des Avis l'importera (#46).
- **Réflexion activée.** Ce réglage existe pour chaque Usage IA, comme prévu, mais aucun Usage IA ne l'utilise et il n'est pas testé.

### À faire avant la mise en production

- Faire valider par l'agence le traitement RGPD : le prénom et le texte des Avis sont envoyés à Anthropic, qui devient sous-traitant (accord de traitement des données accepté pour le compte de l'agence, information des Clients).
