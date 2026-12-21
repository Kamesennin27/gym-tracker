# Gym Tracker

Une PWA perso pour suivre la musculation et le poids de corps sur iPhone. Elle fonctionne **hors connexion** et toutes les données restent sur le téléphone.

## Fonctionnalités (v0.5)

**Nouveautés v0.5**
- Séance : boutons − / + au pouce, **mode focus** (une série à la fois, chiffres géants), séries dégressives et rest-pause, remplacement intelligent (même muscle + ton historique), bibliothèque d'exercices, disques dessinés, confettis sur les records.
- Coach : **bilan de forme** avant la séance (charges ajustées), **cycles de 4 à 6 semaines** avec récupération planifiée, **niveaux de force** (Initié → Élite).
- Visuel : silhouette des muscles travaillés, calendrier d'activité sur 6 mois, **25 badges**, graphiques qu'on peut toucher pour lire les valeurs, choix de la période, écran de démarrage sombre.
- Corps : **mensurations** avec courbes et **photos de progression** avec comparaison avant / après par curseur.

**Mode d'emploi intégré** : bouton « ? » en haut, 12 rubriques (démarrage, objectifs, coach, RPE, records, progrès, amis, poids, conseils, données, FAQ) et liens d'aide contextuels dans l'app.

**Coach de charge**
- Objectif au choix : **Force** 🏋️, **Mixte** ⚡ ou **Hypertrophie** 💪. Il fixe les séries, les reps, le repos et le RPE cible, et peut adapter tous les programmes en un toucher.
- **Charge conseillée** à chaque exercice, pré-remplie dans les séries :
  - double progression : +1 rep jusqu'au haut de la fourchette, puis +2,5 kg (+5 kg si le RPE était bas) ;
  - recalcul depuis le 1RM estimé quand la fourchette change (changement d'objectif) ;
  - deload automatique à −10 % en cas de stagnation sur 3 séances.
- **RPE** après chaque série. S'il est trop haut ou trop bas, les séries suivantes sont réajustées (≈ 3 % par point).
- **Échauffement** selon l'objectif :
  - série d'approche seulement si le muscle est déjà chaud ;
  - lignes à cocher ;
  - disques par côté.
- **Tableau des charges** pour 1 à 15 reps (record réel, max théorique, charge au RPE cible).

**En séance**
- Série suivante surlignée avec défilement automatique, minuteur de repos et supersets.
- Records 🏆 en direct, notes par exercice, menu ⋯ (déplacer, remplacer, retirer).
- Écran maintenu allumé.

**Progrès**
- Vue d'ensemble :
  - mouvements clés avec 1RM actuel, évolution sur 30 jours et mini-courbe ;
  - volume et séances par semaine ;
  - **séries par muscle** comparées à la zone recommandée pour l'objectif ;
  - stagnations ;
  - records récents.
- Calendrier, détail des séances, fiche par exercice (courbes, records, historique).

**Amis** 🤝
- Profil avec pseudo et avatar.
- **Envoyer mes progrès** génère un code compact. Tu l'envoies par message, ton ami le colle dans son app.
- **Comparaison en duel** :
  - séances, volume et records ;
  - total Squat + Couché + Soulevé, en absolu et rapporté au poids de corps ;
  - courbes 1RM superposées ;
  - tableau des exercices en commun avec 👑.
- **Classements** 🥇 sur chaque exercice, en absolu ou relatif au poids de corps.
- Les courbes des amis apparaissent aussi sur tes fiches d'exercice.
- Aucun serveur : chacun garde ses données sur son téléphone.

**Poids de corps** : moyenne sur 7 jours, graphique, moyennes hebdomadaires.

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
| `js/core.js` | Utilitaires, données, historique |
| `js/coach.js` | Objectifs, charge conseillée, échauffement, RPE, muscles |
| `js/charts.js` | Graphiques SVG |
| `js/social.js` | Profil partageable, amis, comparaisons, classements |
| `js/library.js` | Bibliothèque d'exercices, niveaux de force, badges |
| `js/fx.js` | Disques dessinés, confettis, silhouette, calendrier, info-bulles |
| `js/body.js` | Mensurations et photos (IndexedDB) |
| `js/focus.js` | Mode focus |
| `js/guide.js` | Mode d'emploi intégré |
| `js/app.js` | Écrans, actions, démarrage |
| `sw.js` | Service worker (cache hors ligne) |
| `manifest.webmanifest` | Nom, icônes, mode plein écran |

**Mises à jour** : chaque version est précachée en entier dans son propre cache (`CACHE` dans `sw.js`) et vérifiée (le `core.js` reçu doit porter la même version). La nouvelle version attend que l'app soit fermée ou en arrière-plan ; l'ancienne reste en réserve. Si la nouvelle ne démarre pas en 8 secondes, l'app revient seule à la précédente. Si tu ajoutes ou renommes un fichier, ajoute-le à `ASSETS`, change `CACHE` et garde `VERSION` = `APP_VERSION` = version de `package.json`.

### Tests et contrôles

```bash
npm ci                 # installe Playwright (une seule fois)
node tools/check.mjs   # cohérence : syntaxe, scripts, thèmes, versions, cache, migrations, secrets
npm test               # coach, calculs, stockage, sauvegarde cloud, parcours de séance, service worker
npm run test:sql       # migrations sur un PostgreSQL local (variables PGHOST/PGPORT/PGUSER)
```

Les tests ouvrent la vraie app dans Chromium ; aucune requête ne part vers Supabase (tout est simulé). Les tests SQL créent une base jetable, appliquent toutes les migrations, puis testent chaque retour arrière de `supabase/rollbacks/`. GitHub Actions (« Contrôles ») lance tout à chaque push et pull request.

## Bon à savoir sur iOS

- Le bip de fin de repos ne sonne que si l'app est au premier plan et que le téléphone n'est pas en mode silencieux.
- Safari peut effacer les données d'un site inutilisé pendant plusieurs semaines. Une app installée sur l'écran d'accueil est mieux protégée, mais il vaut quand même mieux **exporter régulièrement**.

## Feuille de route

- L'alimentation est volontairement laissée aux applis spécialisées (Yazio, MyFitnessPal…).

## Synchro entre amis (optionnelle)

La synchro en temps réel utilise [Supabase](https://supabase.com) (offre gratuite) :

1. Créer un projet Supabase.
2. **Authentication → Sign In / Providers → Allow anonymous sign-ins** : activer.
3. **SQL Editor** : coller le contenu de `supabase.sql`, puis **Run**.
4. **Project Settings → API** : copier l'URL du projet et la clé `anon` `public` dans `js/config.js`.

La clé `anon` est publique par conception. La sécurité vient des règles RLS : chacun n'écrit que sa fiche, et ne lit celles des autres que s'il connaît leur code ami.
