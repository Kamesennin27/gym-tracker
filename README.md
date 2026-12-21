# Gym Tracker

Une PWA perso pour suivre la musculation et le poids de corps sur iPhone. Elle fonctionne **hors connexion** et toutes les données restent sur le téléphone.

## Fonctionnalités

Le détail complet est dans le **mode d'emploi intégré** (bouton « ? » en haut de l'app) et dans « Quoi de neuf » (`WN_LOG` dans `js/cardio.js`). En bref :

- **Séance** : charges pré-remplies par le coach, RPE, minuteur de repos, supersets, mode focus, échauffement, records en direct, bilan de fin de séance.
- **Coach automatique** (`js/coach.js`) : double progression, ajustement au RPE, allègement après une pause, estimations de départ, pré-fatigue, détection de stagnation. Couvert par `tests/unit/coach.test.mjs`.
- **Coach IA** (optionnel) : questions et création de programmes via la fonction Supabase `coach` (Groq), avec quota.
- **Progrès, corps, poids** : courbes, 1RM, volume par muscle, mensurations, photos (stockées **uniquement** sur le téléphone, IndexedDB).
- **Amis** : synchro des progrès par code ami, réactions, commentaires, pacte à deux, défis, notifications.
- **Données** : tout est sur le téléphone (`localStorage`), export/import JSON, sauvegarde cloud versionnée par clé de récupération.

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

Les tests ouvrent la vraie app dans Chromium ; aucune requête ne part vers Supabase (tout est simulé ou local).

```bash
tests/integration/get-postgrest.sh   # télécharge PostgREST 12.2 (empreinte vérifiée)
npm run test:int                     # la vraie app ↔ vrai PostgREST ↔ PostgreSQL local avec toutes les migrations
```

Les tests d'intégration créent une base jetable avec les droits par défaut de Supabase et vérifient les règles RLS réelles, deux téléphones en concurrence, la coupure réseau, l'ancienne version de l'app et le transfert d'identité. L'authentification anonyme y est imitée (jetons signés localement, vérifiés par PostgREST). Les tests SQL créent une base jetable, appliquent toutes les migrations, puis testent chaque retour arrière de `supabase/rollbacks/`. GitHub Actions (« Contrôles ») lance tout à chaque push et pull request.

## Bon à savoir sur iOS

- Le bip de fin de repos ne sonne que si l'app est au premier plan et que le téléphone n'est pas en mode silencieux.
- Safari peut effacer les données d'un site inutilisé pendant plusieurs semaines. Une app installée sur l'écran d'accueil est mieux protégée, mais il vaut quand même mieux **exporter régulièrement**.

## Feuille de route

- L'alimentation est volontairement laissée aux applis spécialisées (Yazio, MyFitnessPal…).

## Supabase (synchro, sauvegarde cloud, coach IA, notifications)

Tout est optionnel : sans Supabase, l'app fonctionne entièrement hors ligne.

1. Créer un projet Supabase.
2. **Authentication → Sign In / Providers → Allow anonymous sign-ins** : activer. Dans **Authentication → Rate Limits**, garder une limite basse d'inscriptions anonymes par adresse IP (une personne n'en a besoin qu'une fois par téléphone).
3. **SQL Editor** : exécuter **dans l'ordre** chaque fichier de `supabase/migrations/` qui n'a pas encore été appliqué. Chaque migration a son retour arrière dans `supabase/rollbacks/` quand elle modifie l'existant. Ne jamais recoller un ancien script : `supabase.sql` à la racine est obsolète et ne contient plus rien.
4. **Edge Functions** :
   - `coach` (Verify JWT **activé**), secret `GROQ_API_KEY` ;
   - `push` (Verify JWT **désactivé** : elle est appelée par la base, protégée par un jeton vérifié en SQL).
5. **Project Settings → API** : URL du projet et clé publiable (`sb_publishable_…`) dans `js/config.js`. Jamais de clé secrète ni `service_role` dans l'app.

La clé publiable est publique par conception. La sécurité vient des règles RLS et des fonctions SQL : chacun n'écrit que sa fiche, ne lit celles des autres que s'il connaît leur code ami, et les sauvegardes ne sont accessibles qu'avec la clé de récupération (le serveur n'en stocke que l'empreinte SHA-256).

## Sauvegarde et récupération

- **Export** (Réglages → Données) : fichier JSON de toutes les données sauf les photos et les jetons de connexion.
- **Sauvegarde cloud** : automatique, versionnée. Si deux téléphones écrivent en même temps, rien n'est écrasé : la sauvegarde se met en pause et l'utilisateur choisit la version à garder. La version précédente reste toujours restaurable (Réglages → Sauvegarde cloud → Versions sauvegardées).
- **Nouveau téléphone** : Réglages → Sauvegarde cloud → Restaurer, avec la clé de récupération (16 caractères).
- **Données locales illisibles** : une copie brute est gardée sous `gymtracker:v1:corrompu:<date>` et l'app propose de restaurer la sauvegarde.
- **Nouveau téléphone, garder son code ami** : après la restauration cloud, l'app PROPOSE de récupérer l'identité sociale (code ami, commentaires, réactions, ajouts d'amis). Un secret de 256 bits voyage dans la sauvegarde cloud (jamais dans l'export) ; le serveur n'en garde que l'empreinte (`profile_claims`). 5 tentatives par heure et par compte, 10 échecs par heure bloquent le code 1 h ; après un transfert, 7 jours pendant lesquels seul l'ancien propriétaire peut reprendre son code et le nouveau ne peut pas changer le secret ; à la fin de ce délai, le nouveau téléphone renouvelle automatiquement le secret, ce qui révoque définitivement l'ancien téléphone. Rien n'est jamais supprimé ; chaque transfert est journalisé (`identity_transfers`). Annuler un transfert à la main : réaffecter `owner` dans `profiles`, `follows`, `reactions`, `comments` d'après ce journal.
- **Stockage plein** : alerte persistante (exporter, espace, réessayer) ; Réglages → Espace de stockage montre la place prise et les copies de secours (effacées seulement à la demande).
- **Retour arrière d'une migration** : exécuter le fichier correspondant de `supabase/rollbacks/` (lire son en-tête : ce qui est perdu y est indiqué).
