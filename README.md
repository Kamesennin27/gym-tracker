# Gym Tracker

Une PWA perso pour suivre la musculation et le poids de corps sur iPhone. Elle fonctionne **hors connexion** et toutes les données restent sur le téléphone.

## Fonctionnalités (v0.2)

**Musculation**
- Programmes / séances (modèle Push / Pull / Jambes prêt à l'emploi) : séries × reps (nombre ou fourchette « 8-12 »), repos, supersets
- Séance en cours : charges et reps pré-remplies avec la dernière fois, un ✓ valide la série, l'app fait défiler jusqu'à la série suivante (surlignée)
- **Double progression** : quand toutes les séries atteignent le haut de la fourchette, l'app propose +2,5 kg (incrément réglable)
- **Records en direct** : 🏆 dès qu'une série bat ton meilleur 1RM estimé (Epley)
- **Échauffement** calculé automatiquement à partir de la charge de travail
- **Calculateur de disques** : disques à mettre de chaque côté (barre et disques réglables)
- **Supersets** : pas de repos entre les exercices enchaînés, le minuteur démarre après le dernier
- Notes par exercice (réglage machine, prise…), menu ⋯ pour déplacer, remplacer ou retirer un exercice en pleine séance
- Minuteur de repos automatique (−15 / +15 / Passer, bip à la fin), écran maintenu allumé
- Bilan de fin de séance : durée, volume vs la séance précédente, records battus
- Objectif de séances par semaine et série de semaines réussies 🔥
- Historique : calendrier mensuel, détail des séances, **fiche par exercice** (graphique du 1RM estimé, records, historique complet)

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

- [ ] Alimentation : objectifs calories / protéines, favoris, repas récurrents
- [ ] Scan de code-barres (Open Food Facts)
- [ ] Tableau de bord croisant force, poids de corps et apports
