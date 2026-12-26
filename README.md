# aventicum-watchtower

App de suivi d'Aventicum Quest : https://watchtower.aventicumquest.ch

- `index.html` : l'app (Accueil, Ventes, Parties, Système, Assistant), sans dépendance ni étape de construction
- `OneSignalSDKWorker.js` : notifications et ouverture hors réseau
- `widget.js` : widget iPhone pour Scriptable
- `scripts/` et `data/` : résumé du matin, diagnostic, posts et veille, écrits par GitHub Actions

Les données viennent du Worker Cloudflare `aventicum-quest-api`, avec un code d'accès vérifié par le serveur.

**Ce dépôt est public.** Ne jamais y mettre de clé, d'email client, de code de jeu ni de chiffre de vente,
y compris dans `data/`. Les scripts de `scripts/` ne lisent que l'état public du serveur.
