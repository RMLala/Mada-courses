# MADA COURSES PRO

Application de gestion des courses, du budget et des stocks du foyer (Madagascar).

## Version 1.6.10 — licence AppForge V3

- Au premier lancement, choisir obligatoirement l'essai gratuit de 7 jours ou saisir un code de licence.
- L'application n'ouvre pas ses fonctions métier tant que l'activation n'est pas confirmée par le Worker AppForge.
- Après expiration, consultation seule des données existantes ; création, modification et suppression sont bloquées.
- Export JSON/CSV et récupération des données restent disponibles.
- La tolérance hors ligne reste de 48 heures après la dernière vérification serveur valide.

## Contenu

- `index.html` : application complète dans un seul fichier, fonctionne hors ligne.
- `manifest.json`, `sw.js`, `icon.svg` : fichiers PWA (installable en HTTPS).

## Données

Les données restent dans le navigateur de l'appareil. Faites une sauvegarde (.json) au moins tous les 2 jours depuis Réglages.

## Règle de stock

- Un achat validé dans une course fait entrer le stock.
- À chaque nouvelle course validée, les sorties sont calculées automatiquement à partir de la consommation observée sur les achats précédents du produit.
