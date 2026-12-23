# Manager Digital

Plateforme de l'agence pour piloter la présence digitale de ses Clients : sites web, réseaux sociaux et contenus générés par IA.

## Acteurs

**Client** :
Une entreprise cliente de l'agence, propriétaire d'un ou plusieurs Sites.
_Éviter_ : Plugin WP (ce n'est pas un client au sens technique)

**Utilisateur agence** :
Un membre de l'agence. Il peut agir pour tous les Clients.

**Utilisateur client** :
Une personne rattachée à un ou plusieurs Clients. Son accès est limité aux Sites et aux réseaux sociaux de ces Clients.

**Invitation** :
La création d'un Utilisateur par l'agence, depuis l'Administration, avec un lien magique pour sa première connexion. Un Utilisateur client qui existe déjà est simplement rattaché au nouveau Client, sans lien, sauf s'il n'avait plus aucun Client. Un Utilisateur agence invité reçoit toutes les Fonctionnalités, sur tous les Sites ; l'e-mail ne doit appartenir à personne.
_Éviter_ : inscription (personne ne crée son propre compte)

## Sites

**Site** :
Un site web appartenant à un Client, WordPress ou non.

**Plugin WP** :
L'extension WordPress de l'agence, installée sur un Site, depuis laquelle on consulte et rédige des actualités.
_Éviter_ : client, plugin

## Droits

**Fonctionnalité** :
Une action précise du Manager Digital qu'un Utilisateur peut avoir le droit de faire, par exemple diffuser une Actualité ou gérer les Intégrations.
_Éviter_ : module, permission

**Fonctionnalités du Site** :
Les Fonctionnalités que l'agence ouvre sur un Site. Les Packs et les surcharges d'un Utilisateur ne vont jamais au-delà : une Fonctionnalité absente du Site n'est accessible à personne sur ce Site.
_Éviter_ : modules du Site

**Pack** :
Un ensemble de Fonctionnalités attribué d'un coup à un Utilisateur, pour un Site ou pour tous. Des surcharges peuvent ensuite lui ajouter ou lui retirer une Fonctionnalité précise.
_Éviter_ : module, offre

**Administration** :
L'espace du Manager Digital réservé aux Utilisateurs agence, où l'on gère les Clients, leurs Sites et les Utilisateurs : on les crée, on les modifie, on invite les Utilisateurs et on leur attribue leurs droits.
_Éviter_ : back-office, admin

## Réseaux sociaux

**Intégration** :
Un accès autorisé par une personne sur son compte Meta ou Google, au nom de l'agence ou d'un Client. Ce n'est qu'un moyen d'atteindre des Ressources.
_Éviter_ : connexion, compte connecté

**Ressource** :
Une page Facebook, un compte Instagram, un compte publicitaire ou une Fiche Google, que l'on atteint par une ou plusieurs Intégrations. Une même page n'est qu'une seule Ressource, même si plusieurs personnes l'ont connectée.
_Éviter_ : compte, porte

**Publication** :
Un contenu publié sur une Ressource (un post Facebook, un post Instagram).
_Éviter_ : post

## Contenus

**Actualité** :
Un article rédigé dans le Plugin WP, par une personne, par l'IA ou les deux, publié sur un Site et diffusable sous forme de Publications.
_Éviter_ : article, post, news

**Diffusion** :
L'envoi d'une Actualité vers une ou plusieurs Ressources, où chacune devient une Publication.
_Éviter_ : partage, cross-post

## Réputation

**Fiche Google** :
L'établissement d'un Client sur Google Business Profile (Maps et recherche Google). C'est une Ressource, atteinte par une Intégration Google et rattachée à au plus un Site.
_Éviter_ : GMB, fiche GMB, établissement, location

**Avis** :
Une note de 1 à 5 étoiles, avec ou sans texte, laissée par un internaute sur une Fiche Google.
_Éviter_ : review, commentaire

**Réponse** :
Le texte publié sur Google en réponse à un Avis, au nom du Client. Un Avis a au plus une Réponse.
_Éviter_ : commentaire

**Réponse suggérée** :
Une proposition de Réponse rédigée par l'IA pour un Avis sans Réponse. Il y en a trois par Avis, dont une recommandée. Elle ne devient une Réponse qu'une fois publiée par un Utilisateur.
_Éviter_ : brouillon, proposition IA
