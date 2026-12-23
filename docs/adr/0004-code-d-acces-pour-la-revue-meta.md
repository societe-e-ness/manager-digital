# Un code d'accès temporaire pour les testeurs de l'App Review Meta

Les testeurs de Meta doivent pouvoir se connecter au Manager Digital pour examiner les permissions demandées. Le SSO leur est fermé, car l'agence ne peut pas leur créer de compte auth.eness. Le lien magique ne leur sert à rien non plus : il part dans une boîte mail qu'ils ne lisent pas. Pendant la revue, une troisième entrée est donc ouverte : un code d'accès long et aléatoire qui ouvre une session au nom d'un seul Utilisateur client de démo. Cette entrée complète l'ADR 0001 sans le remplacer : le SSO reste le parcours principal et le lien magique le secours. L'ADR 0003 tient aussi : le code ne crée aucun Utilisateur, il n'ouvre qu'un Utilisateur que l'agence a invité.

On a écarté trois autres options. Une boîte mail partagée échoue en pratique : la première connexion depuis un autre pays déclenche une vérification que le testeur ne peut pas passer. Un système de mot de passe ferait construire un mécanisme complet pour un seul compte. Des comptes auth.eness pour les testeurs ne sont pas possibles.

## Conséquences

- L'entrée n'existe que si sa configuration est renseignée : l'empreinte du code et l'e-mail de l'Utilisateur de démo. Après la revue, on retire cette configuration et on désactive l'Utilisateur de démo, ce qui coupe aussi ses sessions ouvertes.
- Le code n'ouvre jamais un Utilisateur agence, pour qu'une erreur de configuration ne donne pas accès à tous les Clients.
- Les sessions ouvertes par ce code portent leur propre méthode de connexion, pour être repérables dans la base et dans les journaux.
- Détail de la mise en œuvre : [spec de l'accès de revue](../specs/acces-revue-meta.md).
