# Gym Tracker

Une PWA perso pour suivre la musculation et le poids de corps sur iPhone. Elle fonctionne **hors connexion** et toutes les données restent sur le téléphone.

## Fonctionnalités (v0.1)

**Musculation**
- Programmes / séances (Push, Pull, Jambes… avec un modèle prêt à l'emploi), exercices avec séries × reps cible et temps de repos
- Séance en cours : poids et reps de chaque série sont pré-remplis avec la dernière fois, et un ✓ valide la série
- « Dernière fois » affiché sur chaque exercice
- Suggestion de progression : si toutes les reps cibles ont été faites la dernière fois, l'app propose +2,5 kg (incrément réglable)
- Minuteur de repos qui démarre automatiquement après chaque série validée (−15 / +15 / Passer, bip à la fin)
- L'écran reste allumé pendant la séance (désactivable)
- Historique des séances avec durée, nombre de séries et volume

**Poids de corps**
- Saisie rapide de la pesée du jour
- Moyenne sur 7 jours et écart avec les 7 jours précédents
- Graphique sur 90 jours (pesées + moyenne glissante)
- Moyennes hebdomadaires

**Sauvegarde** : export / import JSON depuis les Réglages.

## Installation sur iPhone

1. Pousser ce dossier sur GitHub, puis activer **Settings → Pages → Deploy from a branch → `main` / root**
2. Ouvrir `https://<pseudo>.github.io/gym-tracker/` dans **Safari**
3. Partager → **Sur l'écran d'accueil**

## Développement

Aucune dépendance et aucun build : HTML, CSS et JS natifs.

```bash
python3 -m http.server 8000
```

Ensuite, ouvrir http://localhost:8000.

| Fichier | Rôle |
|---|---|
| `index.html` | Squelette de la page et métadonnées iOS |
| `styles.css` | Styles (thème sombre, gros boutons) |
| `app.js` | Toute la logique : données, vues, actions |
| `sw.js` | Service worker (cache hors ligne) |
| `manifest.webmanifest` | Nom, icônes, mode plein écran |

**Mises à jour** : le service worker sert d'abord la version en cache, puis la met à jour en arrière-plan. Après un déploiement, il faut fermer puis rouvrir l'app (parfois deux fois) pour voir la nouvelle version. Si tu ajoutes ou renommes un fichier, ajoute-le à `ASSETS` dans `sw.js` et incrémente `CACHE`.

## Bon à savoir sur iOS

- Le bip de fin de repos ne sonne que si l'app est au premier plan et que le téléphone n'est pas en mode silencieux.
- Safari peut effacer les données d'un site inutilisé pendant plusieurs semaines. Une app installée sur l'écran d'accueil est mieux protégée, mais il vaut quand même mieux **exporter régulièrement**.

## Feuille de route

- [ ] Graphiques de progression par exercice, records perso, 1RM estimé
- [ ] Calendrier, échauffements, supersets
- [ ] Alimentation : objectifs calories / protéines, favoris, repas récurrents
- [ ] Scan de code-barres (Open Food Facts)
- [ ] Tableau de bord croisant force, poids de corps et apports
