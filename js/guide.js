'use strict';

/* =========================================================
   Guide : mode d'emploi intégré.
   Les chiffres des objectifs viennent de GOALS (coach.js) pour rester à jour.
   ========================================================= */

/** Tous les paliers de série avec leur blason ; ton palier actuel est mis en avant. */
function streakGallery() {
  if (typeof STREAK_TIERS === 'undefined') return '';
  const N = myTotal(), cur = streakTier(N), nx = STREAK_TIERS.find(x => x.at > N);
  return `<div class="stk-gal">${STREAK_TIERS.map((t, i) => {
    const got = N >= t.at, me = cur && cur.i === i;
    return `<div class="stk-t t${i + 1}${got ? ' got' : ''}${me ? ' me' : ''}">${me ? '<span class="stk-me">Toi</span>' : ''}${streakImg({ ...t, i }, got ? '' : 'locked')}
      <b>${esc(t.name.replace(/^Blason (de la |du |de |d'|en )?/, '').replace(/^./, c => c.toUpperCase()))}</b><small>${t.at} séances</small><em>${esc(t.title)}</em></div>`;
  }).join('')}</div>
  <p class="muted" style="font-size:13px">Ton total : <b>${plural(N, 'jour')} de séance</b>${histBonus() ? ` (dont ${histBonus()} d'avant l'app)` : ''}.${nx ? ` Prochain blason : <b>${esc(nx.name)}</b> dans ${plural(nx.at - N, 'séance')}.` : ' Tu as tous les blasons !'}</p>`;
}

function guideSections() {
  const g = GOALS;
  const goalRows = Object.values(g).map(x => `
    <tr><td>${x.icon} <b>${x.label}</b></td><td>${x.main.sets}×${x.main.reps}</td><td>${x.compound.sets}×${x.compound.reps}</td><td>${x.isolation.sets}×${x.isolation.reps}</td><td>${fmt(x.rpe)}</td></tr>`).join('');

  return [
    ['start', '🚀 Démarrage rapide', `
      <ol>
        <li>Au premier lancement, l'app te guide en 5 étapes : pseudo et avatar, homme ou femme, poids et taille, <b>objectif</b> et séances par semaine, puis un <b>modèle de programme</b> (ou un programme créé par l'IA). Une courte visite te montre ensuite chaque onglet ; tu peux la revoir dans ⚙︎ → <i>Revoir la visite guidée</i>.</li>
        <li>À la salle, onglet <b>Séance</b> → touche le programme en vert (c'est le suivant logique).</li>
        <li>Pour chaque série : fais-la avec la charge proposée, corrige les reps si besoin, touche <b>✓</b>.</li>
        <li>Note la <b>difficulté (RPE)</b> qui s'affiche sous la série. Le minuteur de repos est déjà lancé.</li>
        <li>À la fin, touche <b>Terminer</b> : bilan, records, et la prochaine séance est préparée.</li>
      </ol>
      <p class="tip">💡 Le coach a besoin de <b>2 ou 3 séances par exercice</b> pour se calibrer. La 1re fois sur un exercice, il propose une charge de départ estimée (d'après un mouvement proche ou ton poids de corps) : ajuste-la sans hésiter si elle ne te va pas. S'il n'a aucun repère, choisis une charge « dure mais propre ».</p>`],

    ['goal', '🎯 Choisir son objectif', `
      <p>L'objectif règle les séries, les reps, les temps de repos et l'effort visé de chaque exercice.</p>
      <div class="g-table"><table>
        <tr><th></th><th>Principal</th><th>Poly.</th><th>Isolation</th><th>RPE</th></tr>${goalRows}
      </table></div>
      <ul>
        <li><b>Principal</b> = le premier grand mouvement de force de la séance : squat, développé couché, soulevé de terre ou développé militaire. Les exercices de dos (rowing, tirage, tractions) n'en font jamais partie : ils restent en volume pour bien prendre du muscle.</li>
        <li><b>Poly.</b> = polyarticulaires (plusieurs articulations : rowing, presse, tractions…).</li>
        <li><b>Isolation</b> = un seul muscle (curl, élévations, leg curl…).</li>
      </ul>
      <p><b>Lequel choisir ?</b> Débutant ou « je veux du muscle et de la force » → <b>Mixte</b>. Tu vises des records sur les gros mouvements → <b>Force</b>. Tu veux surtout du volume musculaire → <b>Hypertrophie</b>.</p>
      <p>Change d'objectif dans <i>Progrès</i> ou <i>Réglages</i> : l'app propose d'adapter tous tes programmes d'un coup.</p>`],

    ['accueil', '🏠 L\'accueil', `
      <ul>
        <li><b>La grande carte du haut</b> = ta séance du jour, à la couleur du programme : exercices, durée estimée, dernière fois, puis le gros bouton <b>Commencer</b>. Les jours de repos, le bouton devient « Lancer quand même ».</li>
        <li><b>Les pastilles</b> au-dessus : séances faites cette semaine sur ton objectif (touche-la pour Progrès), série de semaines 🔥, objectif, semaine du cycle, cardio.</li>
        <li><b>La bande des 7 jours</b> en bas de la carte : ✓ = séance faite, 🌙 = repos ; touche un jour pour le voir en détail.</li>
        <li><b>À la une</b>, juste en dessous : ton blason, le bilan de la semaine, les alertes (équilibre, sauvegarde, mesures) et les cartes de saison, en une rangée à faire glisser (les points indiquent où tu en es). Puis la <b>Récupération</b> avec tes muscles (« Détail par muscle » pour la liste), et le Coach IA.</li>
        <li><b>Autres séances</b> : fais glisser les cartes de couleur pour lancer un autre programme ou une <b>Séance libre</b>.</li>
      </ul>`],
    ['seance', '🏋️ Pendant la séance', `
      <ul>
        <li><b>Encadré vert 🎯</b> : la charge et les reps du jour, déjà pré-remplies dans les séries.</li>
        <li><b>Série surlignée en vert</b> = celle à faire. Après ✓, l'app défile toute seule vers la suivante.</li>
        <li><b>Gestes</b> : glisse une série vers la <b>droite pour la valider</b>, vers la <b>gauche pour la supprimer</b> (avec Annuler).</li>
        <li><b>Tableau de bord</b> en haut : anneau des séries faites, chrono qui défile, heure de fin estimée, volume soulevé (tractions, dips et pompes comptent ton poids de corps) et calories. Un trophée doré sur l'anneau compte les records du jour ; l'anneau devient doré quand tout est fait. L'exercice en cours est entouré, et ses pastilles montrent les séries faites (dorées pour un record).</li>
        <li><b>Saisie rapide</b> : la charge et les reps que tu tapes sur une série se recopient sur les séries suivantes. Si c'est la même chose, un seul appui sur ✓ suffit.</li>
        <li><b>Première fois sur un exercice</b> : le coach propose une charge de départ estimée d'après un mouvement proche que tu fais déjà (ou ton poids de corps). Ajuste après la 1re série si besoin.</li>
        <li><b>Reprise après une pause</b> : après 10 jours sans un exercice, la charge baisse de 10 % (10 à 17 jours), 15 % (18 à 27 jours) ou 20 % (4 semaines et plus), toujours d'au moins un cran. Si la reprise était facile (RPE 7 ou moins, ou 3 reps de plus que prévu), la séance suivante revient directement à ta charge d'avant.</li>
        <li><b>RPE bas</b> : si ta 1re série est notée au moins 1 point sous l'objectif (ex. RPE 6 pour un objectif à 8), les reps que tu gardais en réserve comptent pour décider de monter, moins 1 par prudence : RPE 6 = 4 reps en réserve, le coach en compte 3. Une petite charge où tu fais facilement 12 reps ne reste donc pas bloquée.</li>
        <li><b>Ordre des exercices</b> : un muscle ne donne pas la même chose frais ou déjà entamé (triceps après les développés pectoraux ≠ triceps après les épaules ou en début de séance). Le coach compte ce que le muscle a déjà fait avant dans la séance (3 niveaux : frais, un peu fatigué, bien travaillé) et compare ta charge aux séances faites dans les mêmes conditions. Sans historique comparable, il ajuste d'environ 5 % par niveau d'écart. Une séance plus faible après les pecs ne compte donc pas comme une stagnation. Dans la fiche de l'exercice, la courbe se sépare alors en une ligne par contexte (frais, un peu fatigué, bien travaillé), et les % de progression comparent des séances faites dans les mêmes conditions.</li>
        <li><b>Haltères</b> : les charges vont de 1 en 1 kg sous 10 kg, puis de 2 en 2 kg. Barres et machines suivent ton incrément (Réglages).</li>
        <li><b>Abandonner</b> une séance : bouton ✕ à côté de « Terminer ». Le bouton 🎯 à côté ouvre le mode focus.</li>
        <li><b>Exercices en durée</b> (gainage, planche, chaise…) : la série se compte en secondes, avec un lest optionnel. Touche <b>▶ Chrono</b> : 3 s de décompte, un bip à l'objectif, puis ■ Stop enregistre le temps tenu.</li>
        <li><b>Cardio</b> (tapis, vélo, rameur, course, natation…) : on note du temps au lieu de reps et de kilos. Minutes, distance et calories (facultatives), puis l'<b>intensité</b> après chaque bloc : Récup, Facile (tu parles sans problème), Modérée (phrases courtes), Intense (quelques mots) ou Max (fractionné). Tu peux faire plusieurs blocs (ex. 10 min facile puis 5 min intense). Course, stepper, fractionné, boxe, zumba, natation, sports de raquette… sont reconnus tout seuls ; « Autre activité cardio… » dans l'onglet Cardio crée n'importe quelle activité en minutes. Si un exercice s'affiche quand même en reps et kilos, touche ⋯ → Mesure → <b>Cardio</b> (en séance), ou modifie-le dans le programme → « Mesure » → Cardio. Ajoute-le via « + Ajouter un exercice » → Cardio. Les minutes de la semaine s'affichent sur l'accueil.</li>
        <li><b>Changer l'ordre</b> : ⋯ → ↕ Réorganiser, puis fais glisser la poignée ≡ (ou utilise les flèches). Même bouton dans l'éditeur de programme.</li>
        <li><b>Échauffement</b> : proposé sur le premier exercice de chaque muscle, barre, haltères (charge par haltère) ou machine.</li>
        <li><b>Retour haptique</b> : une vibration courte à chaque série, une salve pour un record, une double pour la fin du repos.</li>
        <li><b>Historique express</b> : touche le nom d'un exercice pour voir ta courbe et tes 5 dernières séances.</li>
        <li><b>Bilan de fin de séance</b> : un anneau compare ton volume à la dernière fois (au-delà de 100 %, un arc doré repart du haut), avec la durée, les séries, les calories et les records. Puis tes records en cartes dorées, chaque exercice avec sa progression et sa courbe, la silhouette des muscles travaillés (touche un muscle pour le détail), les séries par muscle de la semaine face à ta zone idéale, et ce que le coach te proposera la prochaine fois.</li>
        <li><b>Boutons − / +</b> sous la série à faire : ±${fmt(state.settings.increment || 2.5)} kg ou ±1 rep sans ouvrir le clavier. Les séries suivantes identiques suivent automatiquement.</li>
        <li><b>🎯 Mode focus</b> : une seule série à l'écran, chiffres géants et gros boutons. Parfait téléphone posé sur le banc. L'app passe toute seule à la série et à l'exercice suivants.</li>
        <li><b>Toucher un champ</b> sélectionne la valeur : tape directement la nouvelle.</li>
        <li><b>Minuteur circulaire</b> : il démarre après chaque ✓ et affiche l'exercice qui vient puis la série à faire en gros (« Série 2/4 · 80 kg × 8 »). L'anneau passe à l'orange dans les 10 dernières secondes, puis au rouge dans les 5 dernières. Il bipe à la fin si l'app est à l'écran et que le téléphone n'est pas en silencieux.</li>
        <li><b>La dernière fois, série par série</b> : sous chaque série, ce que tu as fait au même rang la dernière fois. Sur la série à faire, l'objectif face à elle (« objectif +1 rep », « à égaler ») ; une fois validée, l'écart réel : <b>+1 rep</b>, <b>+2,5 kg</b>, <b>= pareil</b>… Exercice terminé : le total (« +2 reps vs la dernière fois »). Pendant une semaine allégée (deload, reprise), les écarts restent neutres.</li>
        <li><b>Encadré du coach</b> : une phrase courte pour l'objectif du jour. Touche-la (ou le ?) pour le détail complet.</li>
        <li><b>Exercices terminés</b> : ils se replient en une ligne pour limiter le défilement. Touche-les pour les rouvrir (ajouter une série, une dégressive…).</li>
        <li><b>🔥 Échauffement</b> : affiché d'office sur le premier gros exercice de chaque muscle. Coche les lignes au fur et à mesure.</li>
        <li><b>⇄ Superset</b> : pas de repos entre les deux exercices liés ; le repos part après le dernier.</li>
        <li><b>Menu ⋯</b> : déplacer, <b>remplacer</b> (l'app propose les exercices du même muscle avec ton historique), noter un réglage 📝, <b>mesure</b> (Reps + kg, Durée ou Cardio en minutes), superset, progression, retirer.</li>
        <li><b>↘ Dégressive</b> (menu ⋯) : série ajoutée à −20 %, sans repos. <b>⏸ Rest-pause</b> : 20 s de pause puis max de reps. Pour finir un muscle en fin d'exercice.</li>
        <li><b>+ Ajouter un exercice</b> : choisis un muscle, puis un exercice de la bibliothèque ou de ton historique.</li>
        <li><b>+ Série / − Série</b> pour ajuster le nombre de séries à la volée.</li>
        <li><b>Muscles du jour</b> : le personnage se colore à chaque série validée, avec séries faites / prévues par muscle (une série compte pour moitié sur les muscles secondaires). Au-delà de ~11 séries par muscle dans une séance, les gains plafonnent : le chiffre passe en orange.</li>
        <li><b>Gênes</b> : si tu as signalé une gêne, les exercices concernés sont allégés (−20 %) ; pour une douleur, l'app propose des remplaçants qui épargnent la zone.</li>
        <li><b>👻 Fantôme</b> : à la fin, le bilan te compare à la même séance faite il y a environ un mois. En option (⚙︎), la course s'affiche en direct pendant la séance.</li>
      </ul>
      <p class="tip">💡 L'écran reste allumé pendant la séance et tout est sauvegardé en continu : tu peux quitter l'app et revenir, rien n'est perdu.</p>`],

    ['coach', '🧠 Comprendre le coach', `
      <p>Le coach applique la <b>double progression</b> : à charge égale, tu ajoutes des reps jusqu'au haut de la fourchette, puis tu montes la charge et tu repars du bas.</p>
      <p><b>Un objectif par série.</b> Près de l'échec, on perd normalement 1 à 2 reps d'une série à l'autre : le coach apprend <i>ta</i> baisse habituelle et fixe un objectif réaliste pour chaque série (ex. 9, puis 8, puis 7). La montée de charge se juge sur la 1re série.</p>
      <p><b>Si tu vas à l'échec</b> (RPE 10 noté, ou reps qui chutent d'une série à l'autre), chaque séance est déjà au maximum : l'objectif suit ta tendance (médiane de tes 5 dernières séances) au lieu de réclamer +1 rep à chaque fois. Une rep de plus = bonus. Si tu t'arrêtes avant l'échec, c'est +1 rep sur la 1re série, sauf si elle était déjà dure (RPE au-dessus de l'objectif). Si tu fais pile l'objectif, le coach comprend que tu l'as suivi : +1 rep la fois suivante.</p>
      <p><b>Sauts de charge.</b> Avec des petits haltères, +2 kg peut faire +12 % : le coach attend alors assez de reps avant de monter, accepte 1 ou 2 reps sous la fourchette juste après le saut et te laisse 2 séances pour t'adapter. Si une charge est vraiment trop lourde, il la recalcule tout de suite. Les séries allégées (ex. 60×9 puis 50×10) progressent chacune de leur côté.</p>
      <p><b>Séries ignorées dans les calculs.</b> Les dégressives et rest-pause (des bonus, pas des séries de travail), les séries à 0 rep et les fautes de frappe évidentes (ex. 220 kg au lieu de 22 : une série plus de 1,6 fois au-dessus de ton niveau habituel) ne faussent pas la progression.</p>
      <p><b>Comment ces règles ont été choisies.</b> Simulation d'un an d'entraînement pour 11 profils (débutant à avancé, à l'échec ou non, RPE noté ou non, barre, haltères, isolation) avec des valeurs tirées des études : variation de forme d'un jour à l'autre, baisse des reps entre séries, erreur d'estimation du RPE, récupération plus longue après l'échec. Les réglages retenus donnent la meilleure progression en force et en muscle, et restent les meilleurs quand on change les hypothèses.</p>
      <p class="ex-box">Exemple, fourchette 6-8 :<br>80 kg × 6/6/6 → 80 × 7/7/6 → 80 × 8/8/8 → <b>82,5 kg × 6</b> → …</p>
      <ul>
        <li><span class="tag up">↑ Progression</span> haut de fourchette atteint sur la 1re série (en tendance si tu vas à l'échec) → +1 cran, 2 si toutes tes séries étaient notées au moins 1,5 point sous l'objectif. Avec des petits haltères (gros saut en %), le coach attend quelques reps de plus avant de monter.</li>
        <li><span class="tag keep">= Consolider</span> même charge : +1 rep sur la 1re série, ou ton niveau actuel si tu vas à l'échec.</li>
        <li><span class="tag deload">↓ Deload</span> il te manque une rep au bas de fourchette, 3 séances de suite à la même charge, sans record → −10 % pour récupérer, puis tu repars plus fort. Même étiquette pour une reprise après une pause.</li>
        <li><span class="tag calc">⚙︎ Calculé</span> la fourchette a changé (nouvel objectif), ou la charge est nettement trop lourde (2 reps ou plus sous la fourchette) ou trop légère (3 reps ou plus au-dessus) → charge recalculée depuis ton 1RM estimé, au maximum ±25 % d'un coup. Juste après une montée, le coach te laisse 2 séances pour t'adapter avant de juger.</li>
        <li><span class="tag new">★ Nouveau</span> premier passage sur l'exercice : charge de départ estimée d'après un mouvement proche ou ton poids de corps (sinon choisis-la), le coach calibrera ensuite.</li>
      </ul>
      <p>Le coach <b>propose</b>, tu décides : si la charge te paraît trop lourde ou trop légère, modifie-la simplement dans la série.</p>
      <p>L'incrément (2,5 kg par défaut) se règle dans ⚙︎. Mets 1 ou 2 kg si ta salle a des petits disques ou des haltères de 2 en 2.</p>`],

    ['volume', '🎚️ Volume et fréquence', `
      <p>Le <b>volume</b> (nombre de séries) se règle à part de l'objectif, dans Programmes ou ⚙︎ :</p>
      <ul>
        <li><b>🎯 Faible</b> : 2-3 séries par exercice, poussées très près de l'échec (RPE cible +1). Zone : 6 à 12 séries par muscle et par semaine. Idéal si tu t'entraînes souvent ou si tu progresses mieux avec moins de séries.</li>
        <li><b>⚖️ Modéré</b> : le volume standard de l'objectif.</li>
        <li><b>📈 Élevé</b> : plus de séries, un peu plus loin de l'échec, si tu récupères très bien.</li>
      </ul>
      <p><b>Le coach tient compte de ta fréquence.</b> Avec « Adapter séries / reps / repos », il compte combien de fois par semaine chaque muscle est travaillé (d'après tes programmes et ton objectif de séances), puis répartit les séries :</p>
      <p class="ex-box">Volume faible, zone 6-12 → ~9 séries / semaine visées.<br>Pecs 2×/sem avec 3 exercices → 2 séries chacun (12 / semaine).<br>Épaules 1×/sem avec 2 exercices → 3 séries chacun (6 / semaine).</p>
      <p>La carte <b>Volume prévu par semaine</b> (onglet Programmes) montre la fréquence et le total de séries de chaque muscle par rapport à la zone visée.</p>
      <p class="tip">💡 Moins de séries ne veut pas dire moins d'efforts : chaque série doit compter. Note ton RPE honnêtement, le coach ajuste les charges.</p>`],

    ['planning', '🔁 Cycle et planning', `
      <p>En haut de <b>Programmes</b> : la séance du jour (bouton « ▶ Commencer ») et tes 7 prochains jours. Chaque séance a sa couleur, partout dans l'app. Chaque carte de séance montre ses exercices, le nombre de séries, la durée estimée et le prochain jour prévu ; ▶ la lance, « Modifier » ouvre l'éditeur où chaque exercice est replié (touche-le pour le modifier).</p>
      <p>Touche <b>Mon cycle</b> pour l'ouvrir, puis écris ton cycle jour par jour : tes séances <b>et tes jours de repos</b> (bouton « + 😴 Repos »).</p>
      <p class="ex-box">Pec/triceps → Dos/biceps → 😴 → Épaules/bras → Jambes → 😴 → on recommence</p>
      <p><b>📋 Mon ordre</b> (par défaut) : l'app suit ton cycle à la lettre, un jour = une étape.</p>
      <p>Ton cycle ne colle pas à ton objectif de séances par semaine ? Un bouton « Placer les repos » apparaît et répartit les jours de repos pour toi.</p>
      <p><b>📅 Rappels</b> : « Ajouter mes séances au Calendrier » crée les 4 prochaines semaines dans le Calendrier de l'iPhone, avec une alerte 30 min avant. Refais-le si tu changes ton cycle.</p>
      <ul>
        <li><b>Séance ratée</b> : elle glisse au lendemain et toute la suite se décale. Un repos prévu passe normalement.</li>
        <li><b>Séance faite dans un autre ordre</b> : l'app repart de l'étape qui suit celle que tu as faite.</li>
        <li><b>Recaler</b> : si l'app n'est pas à la bonne étape, touche <b>▶</b> sur l'étape du jour.</li>
        <li><b>Calendrier</b> (Progrès → Séances) : touche un jour pour ajouter un repos imprévu ou faire une séance un jour de repos.</li>
        <li><b>Revoir une ancienne séance</b> (Progrès → Séances) : touche une séance de l'historique puis « Résumé » pour retrouver son bilan complet (durée, séries, tonnage, comparaison exercice par exercice, records, fantôme battu ou non).</li>
      </ul>
      <p><b>📅 Jours fixes</b> (option) : pour ceux qui préfèrent des jours bien à eux. Choisis la séance de chaque jour de la semaine (lundi Push, mercredi Pull, vendredi Jambes…). Une séance ratée ne se décale pas : tu reprends au prochain jour prévu. Le calendrier permet quand même d'ajouter une séance un jour libre (ce sera celle du prochain jour prévu) ou un repos imprévu.</p>
      <p><b>🧠 Automatique</b> (option) : l'app choisit chaque jour selon ton ordre <i>et</i> la récupération de tes muscles, et place les repos elle-même.</p>
      <p>Dans tous les modes, la <b>carte Récupération</b> de l'accueil t'informe de l'état de chaque muscle.</p>`],

    ['forme', '🔋 Bilan de forme et cycles', `
      <p><b>Bilan de forme</b> : avant chaque séance, 3 touches (sommeil, énergie, courbatures).</p>
      <ul>
        <li>Forme basse → charges −5 %. Très basse → −10 %. Mieux vaut une bonne séance un peu plus légère qu'une séance ratée.</li>
        <li>Grosse forme → le coach t'encourage à tenter une rep de plus.</li>
        <li>Désactivable dans ⚙︎.</li>
      </ul>
      <p><b>Cycles de progression</b> (Progrès → Vue → Objectif) : choisis 4, 5 ou 6 semaines.</p>
      <ul>
        <li>Les premières semaines, l'effort visé monte progressivement (RPE −1 → +0,5 par rapport à ton objectif).</li>
        <li>La dernière semaine est une <b>récupération</b> : charges −10 %, ~40 % de séries en moins, loin de l'échec.</li>
        <li>Puis le cycle recommence, avec des charges plus hautes. C'est la façon la plus sûre de progresser longtemps sans se cramer.</li>
      </ul>`],

    ['rpe', '📊 Le RPE (difficulté ressentie)', `
      <p>Après chaque série, note combien de reps tu aurais encore pu faire <b>proprement</b> :</p>
      <div class="g-table"><table>
        <tr><th>RPE</th><th>Signification</th></tr>
        <tr><td><b>10</b></td><td>Échec, plus une seule rep possible</td></tr>
        <tr><td><b>9</b></td><td>Encore 1 rep en réserve</td></tr>
        <tr><td><b>8</b></td><td>Encore 2 reps</td></tr>
        <tr><td><b>7</b></td><td>Encore 3 reps</td></tr>
        <tr><td><b>6</b></td><td>Facile, environ 4 reps en réserve</td></tr>
        <tr><td><b>≤5</b></td><td>Très facile, 5 reps ou plus en réserve</td></tr>
      </table></div>
      <p><b>Ce que ça change :</b> si ton RPE est à 1 point ou plus de la cible, les séries suivantes sont réajustées (≈ 3 % par point). Exemple : RPE 10 à 67,5 kg → la suite passe à 62,5 kg. Exception : si tu vas volontairement à l'échec (RPE 10 sur la plupart de tes séries récentes), un RPE 10 est normal et la charge n'est pas baissée. Le RPE sert aussi à mieux estimer ton 1RM.</p>
      <p><b>⏫ Rattrapage :</b> si c'est trop facile, l'app saute vite vers ta vraie charge. Pendant la séance : <b>+10 %</b> après un RPE 6, <b>+20 %</b> après « ≤5 », jusqu'à ce que tu notes 7 ou plus. À la séance suivante, la charge est recalculée sur ton 1RM estimé (au maximum +15 % sur les polyarticulaires, +20 % en isolation, ou directement ta charge d'avant si tu reviens d'une pause ou d'une séance allégée). Même chose sans RPE si tu fais 3 reps ou plus au-dessus de ta fourchette.</p>
      <p class="tip">💡 Sois honnête : sous-estimer le RPE fait monter les charges trop vite. Tu peux désactiver la question dans ⚙︎ si tu ne veux pas l'utiliser.</p>`],

    ['records', '🏆 1RM estimé et records', `
      <p>Le <b>1RM estimé</b> est la charge maximale que tu pourrais soulever une seule fois, calculée à partir de tes séries (formule d'Epley) : 80 kg × 8 ≈ 101 kg. Il permet de comparer des séries différentes (100 × 3 contre 85 × 8).</p>
      <ul>
        <li><b>🏆 Record</b> : affiché en direct quand une série bat ton meilleur 1RM estimé sur cet exercice.</li>
        <li><b>1RM actuel</b> = meilleur des 3 dernières séances (ton niveau du moment). <b>Record</b> = meilleur de tous les temps.</li>
        <li><b>Tableau des charges</b> (fiche exercice) : pour 1 à 15 reps, ton record réel, ton max théorique et la charge à prendre pour finir au RPE cible. Pratique pour changer de fourchette.</li>
      </ul>
      <p class="tip">💡 L'estimation est fiable jusqu'à ~10-12 reps. Au-delà, elle sert surtout à suivre la tendance.</p>`],

    ['levels', '🏅 Niveaux de force et badges', `
      <p><b>Niveaux</b> (Progrès → Vue) : ton 1RM estimé est comparé à ton poids de corps, sur plus de 40 exercices : les grands mouvements (squat, couché, soulevé, militaire, rowing) avec des repères classiques, et l'isolation, les poulies et les machines avec des repères plus approximatifs. Ça te situe : Initié → Débutant → Novice → Intermédiaire → Avancé → Élite → <b>Légende</b> → <b>Mythique</b> (niveau records). Les machines ont des paliers du haut plus durs, car leurs leviers permettent de charger plus lourd. Un nom inconnu sans « barre » ni « haltères » (ex. « Convergente ») est comparé à la machine équivalente ; règle le matériel exact dans la fiche de l'exercice (« Fait à »).</p>
      <ul>
        <li><b>Unilatéral</b> (« 1 bras », « unilatéral », « une jambe »…) : le double de ta charge est comparé au repère à deux bras. Pour les haltères, c'est la charge d'un haltère.</li>
        <li><b>Exercice inconnu</b> : l'app prend le repère le plus proche du même muscle et l'indique (« ≈ repère : … »).</li>
        <li><b>Machine, Smith, guidé, poulie</b> : les exercices faits à la machine ou à la poulie ont leurs propres repères (développé, squat, rowing, élévations latérales, curl, extension triceps, dips, écarté…). Si le nom ne le dit pas, choisis le matériel sur la fiche de l'exercice : <i>Fait à : Barre · Haltères · Poulie · Machine</i>.</li>
        <li><b>Non concernés</b> : dips, tractions et autres exercices au poids du corps (la charge notée n'est que le lest), et les exercices « Défi … ».</li>
        <li>Les standards hommes ou femmes suivent ton choix dans ⚙︎ → Profil. Il faut avoir noté ton poids.</li>
      </ul>
      <p class="tip">💡 Repère : Intermédiaire au couché = ton poids de corps, au squat = 1,5×, au soulevé = 1,75× (standards hommes).</p>
      <p><b>Badges</b> (Progrès → Badges) : ${BADGES.length} trophées à débloquer, comme la régularité, les records, les tonnes soulevées ou le Club des 100 au couché.</p>
`],
    ['progres', '📈 L\'onglet Progrès', `
      <ul>
        <li><b>En haut</b> : tes 30 derniers jours (séances, tonnes, records, séances de suite), l'évolution du volume par rapport au mois d'avant et ta meilleure progression.</li>
        <li><b>Mouvements clés</b> : tes exercices les plus fréquents en tuiles, avec ton max estimé sur 1 rép., l'évolution sur 30 jours et une mini-courbe. Touche une tuile pour la fiche complète.</li>
        <li><b>Records</b> : tes records des 30 derniers jours en cartes dorées à faire défiler.</li>
        <li><b>Exercices</b> : cherche un exercice par son nom ou filtre par muscle. La fiche d'un exercice montre ton max en grand, la prochaine séance conseillée, la courbe, puis l'historique (5 dernières séances, record en doré). Le tableau des charges par nombre de reps est replié : touche-le pour l'ouvrir.</li>
        <li><b>Prévu par le coach / réalisé</b> (fiche exercice) : sur tes 12 dernières séances, l'objectif de 1re série du coach comparé à ce que tu as fait, en max estimé (une demi-rep de marge). Tu vois combien d'objectifs tu tiens et si ton max monte : de quoi juger sur quelques semaines si le coach te fait progresser. Le signe ≈ marque un objectif reconstitué pour les séances faites avant cette fonction.</li>
        <li><b>Prochains caps</b> : un anneau par exercice montre où tu en es vers le prochain palier rond, avec la date estimée.</li>
        <li><b>Séances</b> : tes stats (7 et 30 jours, durée moyenne, records), la régularité, le calendrier et tes séances rangées par mois, avec une couleur par type de séance.</li>
        <li><b>Badges</b> : l'anneau montre ta collection, ton dernier badge et le prochain à viser.</li>
        <li><b>Régularité</b> : calendrier des 6 derniers mois, une case par jour, plus c'est vert plus le volume est gros.</li>
        <li><b>Sommaire</b> en haut de la Vue : un bouton par section (Mouvements, Records, Caps, Équilibre, Niveaux…). Il reste collé en haut pendant que tu fais défiler et montre où tu en es.</li>
        <li><b>Graphiques</b> : touche une courbe pour lire la valeur exacte, choisis la période (1M, 3M, 6M, 1A, Tout). Sur la fiche d'un exercice, ta courbe est seule par défaut : « Comparer avec mes amis » ajoute les leurs.</li>
        <li><b>Volume par semaine</b> (tonnes soulevées) et <b>séances par semaine</b> : la régularité est le premier moteur de progrès.</li>
        <li><b>Silhouette</b> : chaque muscle est coloré selon tes séries des 7 derniers jours (gris = rien, vert = dans la zone, jaune = beaucoup). Touche un muscle pour le détail.</li>
        <li><b>Séries par muscle</b> (7 derniers jours glissants, pour ne pas repartir de zéro chaque lundi) : la zone verte est le volume hebdomadaire recommandé pour ton objectif. En dessous = sous-entraîné, au-dessus ⚠ = risque de mal récupérer.</li>
        <li><b>Stagnations</b> : exercices sans record depuis 3 séances. Si beaucoup bloquent en même temps, fais une semaine de deload.</li>
        <li><b>Séances</b> : calendrier du mois et détail de chaque séance (20 à la fois, « Voir plus » pour les anciennes). <b>Exercices</b> : la liste avec une fiche par exercice.</li>
        <li><b>Prochains caps</b> : au rythme de tes 4 derniers mois, la date estimée du prochain palier (« 100 kg vers le 22 février ») et du niveau suivant. C'est un cap, pas une promesse : les gains ralentissent avec le temps.</li>
        <li><b>Équilibre musculaire</b> (4 semaines) : pousser / tirer, quadriceps / ischios, pecs / dos, biceps / triceps, avec un conseil si ça dérive, et les muscles oubliés. Un gros écart déclenche une alerte sur l'accueil.</li>
        <li><b>🎯 Objectifs datés</b> : « 100 kg au couché avant juin ». Crée-les dans Progrès → Vue ou depuis la fiche d'un exercice. L'app calcule le <b>rythme à tenir</b> (kg de 1RM estimé par semaine), le compare à ton rythme réel (en avance, dans les temps, en retard), propose la <b>charge à viser cette semaine</b> et prévient si l'objectif est trop ambitieux (plus de ~1,5 % par semaine). Atteint = flash et confettis.</li>
        <li><b>Bilan de l'année</b> : une story animée (séances, tonnage, profil, exercice favori, records, duel avec tes amis). Carte sur l'accueil en décembre et janvier, bouton en bas de Progrès → Vue toute l'année.</li>
      </ul>
      <p class="tip">💡 Le muscle et le type (poly / isolation) sont devinés à partir du nom. Corrige-les dans <i>Programmes → Modifier</i> si besoin.</p>`],

    ['amis', '🤝 Amis, défis et concours', `
      <p><b>🔄 Synchro</b> : Amis → <b>Activer la synchro</b>, puis envoie ton <b>code ami</b>. Ton pote l'entre dans « Ajouter un ami par son code ». Ensuite tout se met à jour seul (bouton <b>Actualiser</b> pour forcer). Seul un résumé est partagé : jamais tes photos ni tes mensurations.</p>
      <p><b>🏆 Défi de la semaine</b> : un programme fixe, le même pour tout le monde, qui tourne chaque lundi : pompes, tractions, couché à 70 % du poids de corps (45 % pour les femmes), dips, squat à 80 % (60 %), burpees. <b>Une série au maximum, le plus de reps gagne.</b> « Faire le défi » ajoute à ta séance un exercice dédié (« Défi pompes »…) avec ta charge déjà calculée. La carte annonce aussi le défi de la semaine suivante.</p>
      <p><b>Concours</b> : « Lancer un concours » sur l'exercice de ton choix, pendant 1 semaine à 1 mois : plus lourde charge, plus fort pour son poids, max de reps en une série, plus grosse progression ou plus gros volume. Tes amis le voient automatiquement ; seules les séances faites après le lancement comptent.</p>
      <p><b>🤝 Défi d'équipe</b> : chaque semaine, toi et tes amis additionnez votre volume (charge × reps de toutes vos séances). La cible est votre moyenne des 4 dernières semaines + 10 %. La barre montre la part de chacun ; ceux qui n'ont encore rien soulevé sont regroupés sur une ligne. Les semaines réussies d'affilée s'enchaînent en série.</p>
      <p><b>Cardio & calories</b> : note la durée, et si tu veux la distance et l'intensité. Les calories sont estimées toutes seules si tu ne les notes pas (selon l'activité, l'intensité, ton poids et la durée ; marquées « ≈ »), et ta muscu compte aussi (≈ 4,5 MET sur le temps de séance hors cardio). Avec la distance, l'app calcule ton allure (min/km), ta vitesse (vélo, rameur) ou ton allure /100 m (natation). Tu retrouves les calories partout : résumé de séance (avec tes records de cardio : plus loin, plus long, meilleure allure), historique, pastille de la semaine sur l'accueil, fil d'activité et comparaison avec tes amis. Progrès → Vue → <b>Cardio & calories</b> : la semaine, les minutes ou calories sur 8 semaines, ta répartition d'intensité et tes activités ; touche une activité pour sa fiche (temps, distance, records, courbe d'allure, historique).</p>
      <p><b>Ton style</b> : dans Amis → Mon profil, sous ta photo, deux boutons. <b>Bannière</b> : choisis une des 8 illustrations (Lune de sang, Nuit de sakura, Nébuleuse, Éruption, Grande vague…). Elle s'affiche en haut de ta carte chez tes amis, et sur ta moitié de l'écran quand ils se comparent à toi. 8 autres se gagnent en t'entraînant : Cité néon (50 séances), Sanctuaire de l'aube (25 séances avant 8 h), Château écarlate (25 après 21 h), Galaxie spirale (25 records), Raz-de-marée (600 min de cardio), Terres de feu (objectif de la semaine tenu 8 semaines de suite), Aurore polaire (250 tonnes) et Olympe (150 séances) : dans le choix des bannières, la partie « À gagner » montre ta progression. <b>Cadre</b> : ouvre ta collection pour choisir le cadre autour de ta photo. En plus des cadres de fête, il y a 23 <b>cadres d'exploits</b> illustrés et animés, gagnés en t'entraînant : Lierre des débuts (1re séance), Améthyste (10 séances), Circuit cyber (25), Sakura (25 heures d'entraînement), Jardin en fleurs (50 séances), Rose et épines (75), Couronne royale (100), Ailes de légende (250), Ailes de l'aube puis Archange (10 puis 40 séances commencées avant 8 h), Lune pourpre puis Ronces d'améthyste (10 puis 40 après 21 h), Cosmos puis Orbite céleste (10 puis 40 records), Dragon de feu puis Dragon écarlate (objectif de la semaine tenu 4 puis 12 semaines de suite), Cœur de glace puis Givre éternel (300 puis 900 min de cardio), Crâne et chaînes puis Démon de la fonte (100 puis 500 tonnes), Maître du temps (100 heures d'entraînement), Chaîne de fer puis Chaîne quantique (1 puis 3 pactes à deux tenus). Ceux qui ne sont pas encore gagnés s'affichent en gris avec ta progression. Tes amis voient ta bannière et ton cadre dès qu'ils ont la dernière version de l'app.</p>
      <p><b>En séance maintenant</b> : quand un ami s'entraîne (synchro activée), sa photo apparaît en haut de l'onglet Amis, comme une story. L'anneau autour se remplit au fil de ses séries, et dessous tu vois sa séance et depuis combien de temps il s'entraîne. Appuie sur la bulle pour voir l'exercice en cours, ses séries faites et l'encourager avec une réaction (elle s'accroche à sa séance). Il les reçoit en direct pendant sa séance, avec l'animation, même si tu en envoies plusieurs (une de chaque, dans les 20 secondes). Tout est à la couleur de ton thème, et une pastille « … en séance » s'affiche aussi sur l'accueil. L'info se met à jour à chaque série (au plus une fois par minute) et disparaît à la fin de la séance, ou après 25 min sans nouvelles.</p>
      <p><b>👊 Réactions</b> : sous la séance d'un ami (dans « Activité » ou sur sa fiche), touche « ＋ Réagir » puis choisis parmi 8 réactions illustrées : 👊 Check, 🔥 En feu, 💪 Costaud, 👏 Bravo, 💯 Parfait, 🚀 Fusée, 🏆 Champion ou 🐉 Monstre. Chacune a sa couleur, son animation et son son (coup de poing qui fait trembler la carte, flammes, muscle qui gonfle, confettis, tampon « 100 », fusée qui décolle, trophée sous les projecteurs, dragon qui crache du feu). Retouche une réaction pour la retirer. Les têtes de ceux qui ont réagi s'affichent dessous, avec leur photo de profil et la réaction choisie. <b>Touche une tête</b> pour ouvrir sa fiche : même si ce n'est pas encore ton ami (un ami d'un ami), tu vois ses stats, ses séances et ses courbes face aux tiennes, avec un bouton « Ajouter en ami ». Quand tu ouvres l'onglet Amis avec des réactions pas encore vues, elles arrivent avec leurs effets. Les réactions reçues apparaissent dans « Réactions à tes séances », sur tes séances dans Progrès → Séances, et une pastille rouge s'affiche sur l'onglet Amis tant que tu ne les as pas vues. Nécessite la synchro.</p>
      <p><b>💬 Commentaires</b> : sous chaque séance (la tienne ou celle d'un ami), touche « Commenter » : une discussion s'ouvre. Écris ton message (280 caractères au plus) ou choisis une réponse rapide (🔥 Énorme séance, 💪 Costaud…), puis touche la flèche. « Répondre » sous un message y répond directement : les réponses se rangent sous lui. Les deux derniers messages s'affichent sous la séance, avec « Voir les N commentaires ». La carte <b>Discussions</b>, en haut d'Amis, rassemble les conversations sur tes séances et celles où tu as écrit, avec une pastille pour les messages pas encore lus (aussi sur l'onglet Amis). Sur tes séances (Progrès → Séances), le nombre de commentaires s'affiche aussi. Tu peux supprimer tes messages, et n'importe quel message sur <b>tes</b> séances (ses réponses partent avec). Seuls toi et tes amis voient les discussions ; elles restent 30 jours.</p>
      <p><b>Historique des défis</b> : tes records sur chaque défi, le vainqueur de chaque semaine et les concours terminés. Le palmarès compte les victoires sur 3 mois.</p>
      <ul>
        <li><b>Planning de la semaine</b> : les 7 prochains jours de chacun (séances faites, prévues, repos). Les jours où vous vous entraînez tous sont mis en avant pour y aller ensemble. Les séances faites et prévues passent en premier ; les amis dont le planning est inconnu tiennent sur une seule ligne.</li>
        <li><b>Classements</b> : pour chaque exercice que vous faites à plusieurs, qui soulève le plus lourd (max estimé sur 1 répétition, calculé depuis vos meilleures séries ; le % = progression sur 3 mois). <i>Absolu</i> (kg) ou <i>Relatif</i> : niveau de force selon le poids de corps et le sexe, avec la charge réelle affichée.</li>
        <li><b>Fiche d'un ami</b> (touche son nom) : comparaison exercice par exercice, et <b>ses programmes</b> que tu peux copier en une touche.</li>
        <li><b>Profil</b> : pseudo, avatar illustré (touche ton avatar), homme ou femme. Ton blason (total de jours de séance) s'affiche sur ta carte chez tes amis.</li>
        <li><b>Sans synchro</b> : « Envoyer mes progrès » génère un message à coller dans « Ajouter un ami avec un message ».</li>
      </ul>
      <p class="tip">💡 « Actif » en vert sur la carte d'un ami : il s'est entraîné ces 2 derniers jours. En haut, dans ta team, les actifs ont un halo vert qui respire doucement derrière leur photo.</p>
      <p class="tip">💡 L'étiquette « app pas à jour » à côté d'un ami signifie qu'il doit mettre son app à jour pour profiter des nouveautés.</p>
`],
    ['pacte', '🔗 Pacte à deux', `
      <p>Un contrat entre toi et un pote, pour vous pousser l'un l'autre. Il faut la synchro et un ami relié par son code.</p>
      <ul>
        <li><b>Proposer</b> : Amis → « Sceller un pacte » (ou depuis la fiche d'un ami). Choisis la durée (4, 6 ou 8 semaines), <b>ton</b> nombre de séances par semaine (l'app te montre ta moyenne), et si tu veux un objectif bonus (un record ou un poids). Maintiens le bouton pour signer.</li>
        <li><b>Accepter</b> : la proposition s'affiche sur l'accueil et dans Amis. Ton ami fixe son rythme, toi le tien : chacun s'engage sur ce qu'il peut tenir. Signé avant jeudi, le pacte commence cette semaine ; sinon le lundi suivant.</li>
        <li><b>La flamme</b> : une semaine compte quand <b>vous tenez tous les deux</b> votre nombre de séances (lundi → dimanche, muscu ou cardio). Chaque semaine tenue d'affilée fait grandir la flamme : Braise, Étincelle, Flamme, Brasier, Fournaise, Volcan, Soleil, Supernova.</li>
        <li><b>Le bouclier</b> : il sauve une semaine ratée, une seule fois par pacte. La semaine ratée suivante éteint la flamme : vous repartez de zéro, mais le pacte continue.</li>
        <li><b>La carte du pacte</b> (accueil et Amis) : vos deux photos avec l'anneau de la semaine, la chaîne et la flamme, les jours d'entraînement de chacun (toi en haut, ton ami en bas), et une phrase du type « Lucas a fait sa séance aujourd'hui. À toi ! ». Elle passe au rouge quand il ne reste plus assez de jours.</li>
        <li><b>Relancer</b> : sur la page du pacte, « Relancer » envoie un 👊 à ton ami (une fois par jour). Il le voit sur sa carte, et reçoit une notification s'il les a activées.</li>
        <li><b>Fin</b> : si la flamme ne s'est jamais éteinte, le pacte est <b>tenu</b> et tu gagnes le cadre exclusif « Chaîne de fer ». Le bouton « Remettre ça » relance un pacte avec le même ami.</li>
        <li><b>Abandonner</b> : en bas de la page du pacte. La flamme s'éteint pour vous deux et ton ami le voit.</li>
      </ul>
      <p class="tip">💡 Un seul pacte à la fois. Vise un rythme que tu tiens même les semaines chargées : la régularité à deux compte plus qu'une semaine record.</p>`],
    ['notifs', '🔔 Notifications (sans spam)', `
      <p>L'app peut te prévenir quand ça compte : un pote réagit à ta séance, ton binôme te relance, quelqu'un t'ajoute. Elles s'activent dans <i>Réglages → Notifications</i> (ou depuis la carte dans Amis).</p>
      <ul>
        <li><b>Sur iPhone</b> : il faut l'app installée sur l'écran d'accueil (Safari → Partager → « Sur l'écran d'accueil ») et iOS 16.4 ou plus. Il faut aussi la synchro entre amis.</li>
        <li><b>Tu choisis lesquelles</b> : réactions à tes séances, commentaires et réponses (sur tes séances, et quand quelqu'un te répond), pacte à deux (relances, signature, et le samedi ou le dimanche s'il te manque des séances pour tenir la semaine, seulement si c'est encore jouable), nouveaux amis, rappel les jours de séance prévue (à partir de l'heure que tu choisis, seulement si tu ne t'es pas encore entraîné), un ami arrive à la salle (une fois par jour au plus). Les deux derniers sont coupés au départ.</li>
        <li><b>Anti-spam</b> : jamais plus de 3 notifications par jour, au moins 45 minutes entre deux, et tout ce qui arrive en même temps est regroupé dans une seule (« Lucas et Mehdi ont réagi à ta séance »). Les réactions attendent 10 minutes pour être regroupées. Seule exception : les <b>commentaires et réponses</b> arrivent toujours, sans limite par jour (mais jamais la nuit), pour pouvoir discuter.</li>
        <li><b>La nuit</b> (22 h – 8 h) : rien. Les nouvelles de tes amis attendent 8 h ; « à la salle » et les rappels, devenus inutiles, sont abandonnés.</li>
        <li><b>App ouverte</b> : pas de notification pour ce que tu vois déjà. La pastille sur l'icône s'efface à l'ouverture.</li>
        <li><b>Toucher une notification</b> ouvre directement le bon écran : le pacte, Amis ou ta séance.</li>
        <li><b>Notif d'essai</b> : le bouton dans Réglages en envoie une (3 par jour au plus). Verrouille l'iPhone pour la voir arriver dans la minute.</li>
        <li><b>Vie privée</b> : la notification contient seulement un prénom, un emoji, un nom de séance et, pour un commentaire, son texte, comme dans l'app. Aucune photo, aucun poids.</li>
      </ul>
      <p class="tip">💡 Tu ne reçois rien ? Vérifie Réglages de l'iPhone → Notifications → Gym Tracker, et que le mode Concentration ne les bloque pas.</p>`],
    ['corps', '🧍 Corps : poids, mensurations, photos', `
      <p><b>Poids</b></p>
      <ul>
        <li>Le champ est pré-rempli avec ta dernière pesée : ajuste avec <b>−</b> / <b>+</b> (100 g par appui) puis « Enregistrer ». Touche la date pour noter un autre jour.</li>
        <li>Pèse-toi <b>le matin, à jeun, après les toilettes</b>, idéalement tous les jours ou presque.</li>
        <li>Regarde la <b>moyenne sur 7 jours</b>, pas la pesée du jour : l'eau et le sel font varier le poids de ±1 kg.</li>
        <li>Repères : prise de masse ≈ <b>+0,25 à 0,5 %</b> du poids par semaine ; sèche ≈ <b>−0,5 à 1 %</b>.</li>
      </ul>
      <p><b>Objectif de poids</b> : fixe un poids cible (et une date si tu veux). L'app affiche ta progression sur la moyenne 7 jours, ton rythme réel (tendance des 4 dernières semaines) comparé au rythme conseillé (prise ≈ +0,25 à 0,5 %/sem, sèche ≈ −0,5 à 1 %/sem), et la date d'arrivée estimée (« pas à ce rythme » si ton poids ne bouge presque pas ou part dans l'autre sens). Le graphique montre l'objectif (jaune) et la tendance (bleu).</p>
      <p><b>Mensurations</b> : bras, épaules, poitrine, taille, hanches, cuisse, mollet, cou. Touche « Prendre mes mensurations » en haut : une fiche s'ouvre (date modifiable, ta dernière valeur en gris), puis te montre ce qui a changé. Chaque mesure a sa tuile avec sa mini-courbe et l'écart depuis le début ; touche une tuile pour voir sa courbe. Mesure toutes les 2 à 4 semaines, à froid, au même endroit. La taille qui reste stable pendant que les bras grossissent, c'est une prise de masse propre.</p>
      <p><b>Composition corporelle</b> (Mensurations) : renseigne ta taille une fois, puis note ton tour de cou et ton tour de taille au nombril (et les hanches pour les femmes) avec une pesée proche. L'app estime ton <b>% de masse grasse</b> (méthode US Navy, ±3-4 %), ta <b>masse maigre</b> et ton <b>FFMI</b> (indice de muscle : ~18-20 moyen, 22-23 très musclé, ~25 limite naturelle chez les hommes), et le bilan de ta prise de masse (« +2 kg dont 1,6 kg de masse maigre »).</p>
      <p><b>Photos</b> : touche la case Face, Profil ou Dos de la « Séance photo » pour la prendre (refaire une pose le même jour remplace l'ancienne). Même lumière, même endroit, même heure. Touche 2 photos pour les comparer avec le curseur avant / après. Le miroir ment moins que la balance 😉</p>`],

    ['sante', '🍎 Importer le poids depuis Santé', `
      <p>Apple ne laisse pas les web-apps lire l'app Santé. On passe donc par un <b>raccourci iOS</b>, à créer une seule fois (2 minutes) :</p>
      <ol>
        <li>Ouvre l'app <b>Raccourcis</b> → <b>+</b> → nomme-le <b>Poids → Gym</b>.</li>
        <li>Ajoute l'action <b>Rechercher des échantillons de santé</b> : type <b>Poids</b>, filtre <b>Date de début</b> « est dans les derniers » <b>30 jours</b>, aucune limite.</li>
        <li>Ajoute <b>Répéter avec chaque élément</b>. À l'intérieur, ajoute <b>Texte</b> contenant : la variable <i>Date de début</i> (touche-la → <b>Format de date : Personnalisé</b> → <code>yyyy-MM-dd</code>), puis <code>=</code>, puis la variable <i>Élément répété</i> (touche-la → <b>Valeur</b>).</li>
        <li>Après la boucle, ajoute <b>Combiner le texte</b> (résultats de la répétition, séparateur <b>Personnalisé</b> : <code>;</code>), puis <b>Copier dans le presse-papiers</b>.</li>
        <li>Lance le raccourci (la 1ʳᵉ fois, autorise l'accès à Santé), ouvre Gym Tracker → <b>Corps</b> → <b>🍎 Importer depuis Santé</b> → <b>Coller</b>.</li>
      </ol>
      <p class="ex-box">Le texte copié ressemble à : 2026-11-30=78,6;2026-12-01=78,4</p>
      <ul>
        <li>Les pesées existantes à la même date sont mises à jour ; plusieurs pesées le même jour sont moyennées.</li>
        <li>Astuce : ajoute le raccourci à l'écran d'accueil ou dans le widget Raccourcis pour le lancer en un geste. Tu peux aussi l'automatiser (onglet Automatisation → chaque matin).</li>
      </ul>`],

    ['serie', '🏅 Blasons et série', `
      <p>Les <b>blasons</b> comptent ton <b>nombre total de jours de séance</b> (deux séances le même jour comptent pour un). Ce total ne baisse jamais : une pause, une blessure ou des vacances ne te font rien perdre.</p>
      ${streakGallery()}
      <p><b>Tu t'entraînais avant l'app ?</b> À l'installation (ou à la première ouverture après la mise à jour), l'app te demande depuis combien de temps tu t'entraînes et à combien de séances par semaine. Ces séances comptent <b>pour moitié</b>, car elles ne sont pas enregistrées : 3 ans à 4,5 séances par semaine ≈ 700 séances, soit 352 ajoutées. Sois honnête : ce choix est <b>définitif</b> (il reste affiché dans Réglages mais ne se modifie plus).</p>
      <p>La <b>série</b> 🔥 compte à part tes jours de séance d'affilée. Elle retombe à zéro s'il se passe plus de <b>14 jours</b> sans séance ; l'app te prévient dès 10 jours.</p>
      <p>Chaque nouveau blason a son animation à la fin de la séance qui le débloque. Ton blason est visible par tes amis.</p>
`],
    ['genes', '🛟 Gênes, douleurs et équilibre', `
      <p>Sur la carte Récupération (accueil), touche <b>Signaler une gêne ou une douleur</b>, puis le muscle (ou touche-le sur le personnage).</p>
      <ul>
        <li><b>Gêne légère</b> : les exercices qui sollicitent la zone passent à −20 %, RPE 7 maximum.</li>
        <li><b>Douleur</b> : l'app conseille de sauter l'exercice si c'est le muscle visé, sinon elle propose des remplaçants qui épargnent la zone. L'épaule compte aussi sur les développés, le bas du dos sur le squat et le soulevé.</li>
        <li>Touche <b>C'est passé</b> quand ça va mieux. Après 10 jours, consulte un professionnel de santé.</li>
      </ul>
`],
    ['ia', '🤖 Coach IA', `
      <ul>
        <li>Bouton en haut à droite : pose tes questions. Le coach voit un résumé de tes séances, records, volume, récupération, gênes, équilibre, composition et même ta séance en cours. Jamais tes photos.</li>
        <li><b>Programme sur mesure</b> : Programmes → « Créer un programme avec l'IA ». Décris ce que tu veux, regarde l'aperçu, puis importe-le (en remplaçant ton cycle ou en ajoutant les séances).</li>
        <li>30 questions par jour, gratuites. Sans réseau, une analyse locale répond aux questions rapides.</li>
      </ul>
`],
    ['perso', '✨ Programmes partagés, thèmes, démo', `
      <ul>
        <li><b>Partager un programme</b> : bouton « Envoyer » sur un programme pour l'envoyer par message ; ton pote le colle dans Programmes → « Importer un programme reçu ». Tes amis synchronisés voient aussi tes programmes sur ta fiche (désactivable dans ⚙︎).</li>
        <li><b>Retour en arrière</b> : après un changement de volume ou d'objectif qui recalcule tes programmes, un bandeau dans Programmes permet de revenir aux anciens réglages.</li>
        <li><b>Apparence</b> (⚙︎) : <b>Sombre</b>, <b>Clair</b> (plus lisible dans une salle très éclairée) ou <b>Auto</b> (suit l'iPhone). Se combine avec chaque couleur.</li>
        <li><b>Animations</b> : si « Réduire les animations » est activé sur l'iPhone (Réglages → Accessibilité → Mouvement), l'app les coupe aussi et affiche directement les résultats.</li>
        <li><b>Thèmes</b> (⚙︎ → Couleur de l'app) : vert, rouge sang, bleu glace, or, violet, Noël (disponible du 15 novembre au 29 décembre ; neige désactivable, compte à rebours jusqu'au 25 décembre sur la carte du jour, nœud de cadeau, guirlandes électriques avec 9 programmes de lumière qui s'enchaînent (chenillard, clignotant, vague, scintillement, arc-en-ciel, pulsation, flashs, lumière fixe, remplissage), lumières floues et paillettes dorées dans le ciel, cartes givrées au liseré doré, bouton sucre d'orge qui défile, boules de Noël variées qui se balancent sur la carte du jour, ciel étoilé avec lune et étoiles filantes, flocons en cristaux, stalactites de glace, village enneigé en bas des pages (église, chalets, grand sapin décoré (guirlande lumineuse qui scintille, ruban de velours, perles dorées, rubans en cascade, boules variées, clochettes, pommes de pin givrées, nœuds, petit cardinal, étoile et cadeaux au pied), bonhomme de neige, réverbères), chaque page habillée : chaussettes de Noël à la couleur de tes programmes (Programmes), couronne de l'Avent dont les bougies s'allument chaque dimanche de l'Avent (Progrès), boule à neige (Corps), brin de gui (Amis), traîneau du père Noël et ses rennes qui passe une fois devant l'écran (touche-le !) puis vole au loin dans le ciel, derrière les cartes, séances de la semaine emballées en paquets et boules suspendues aux autres séances). Le réglage « Neige, guirlandes animées et traîneau » coupe toutes les animations et Kawaii. <b>Fêtes</b> (tous les thèmes) : le calendrier marque chaque jour de fête avec son dessin et sa couleur : jour de l'an (feu d'artifice), Épiphanie (galette), Chandeleur (crêpes), Saint-Valentin (cœur et flèche), Mardi gras (masque), 1er avril (poisson), Pâques et lundi de Pâques (œuf), 1er mai (muguet), 8 mai et 11 novembre (drapeau et bleuet), Ascension (nuage et soleil), Pentecôte (colombe), fête des mères (bouquet), fête des pères (cravate), fête de la musique (notes), 14 juillet (feux d'artifice tricolores), 15 août (soleil), Halloween (citrouille), Toussaint (chrysanthème), Noël (petit sapin) et réveillon (coupes de champagne). Les dates mobiles (Pâques, Ascension, Pentecôte, fêtes des mères et des pères) sont calculées chaque année. Si une séance est prévue ce jour-là, son nom reste affiché. Le jour J, une pastille apparaît sur la carte du jour. Le soir du 31 décembre, le 1er janvier et le 14 juillet à partir de 21 h, un feu d'artifice éclate à l'ouverture de l'app. Au Nouvel An : l'arc de Triomphe illuminé et deux bouteilles de champagne attendent minuit, l'année qui s'achève brille en haut de l'écran, une horloge égrène le compte à rebours 5, 4, 3, 2, 1 ; à minuit les cloches sonnent, l'ancienne année se transforme en la nouvelle, les bouchons sautent dans une gerbe de mousse, les coupes trinquent, les confettis pleuvent, les bulles montent et l'arc s'habille de lumières colorées. Ensuite une vingtaine de bombes différentes (pivoines, chrysanthèmes, saules et kamuros dorés, queues de cheval, stroboscopes, Saturne, bouquets qui se redivisent, araignées, poissons, dahlias, pistils, brocarts, œufs de dragon qui crépitent, comètes, changements de couleur, tourbillons, pluie scintillante, diadèmes, smiley), des chandelles romaines et un grand final avec gerbes tirées du sol, mur scintillant, rideau d'or et coups de canon. Les bombes s'ouvrent et retombent lentement, comme les vraies, avec un halo lumineux et un nuage de fumée. Le 14 juillet : la Patrouille de France passe avec ses fumées bleu-blanc-rouge, puis deux avions dessinent un cœur rouge qu'un troisième transperce d'une flèche blanche ; la tour Eiffel illuminée scintille avec son phare et tire des chandelles romaines ; « 14 JUILLET » s'écrit en tricolore, un drapeau d'étincelles flotte dans le ciel, des cocardes et des bombes bleu-blanc-rouge éclatent, et pour le final la tour s'illumine en tricolore, lance sa cascade, et un rideau d'étincelles tombe du ciel. Le tout avec le son (avions, sifflets, détonations, crépitements ; coupé avec le réglage « Sons de record du thème ») (une fois par jour, touche-le pour l'arrêter ; en mode démo, des boutons dans Réglages le lancent à la demande), et la carte du jour affiche le compte à rebours du Nouvel An. Le thème Kawaii a aussi sa version magique : guirlandes de cœurs pastel avec les mêmes 9 programmes de lumière, ciel de rêve avec nuages et étoiles, montgolfière cœur qui traverse l'écran (touche-la !), mobiles suspendus (cœurs, lunes, bonbons, fraises, étoiles, sucettes), bonbons à la couleur de tes programmes, cupcake dans Progrès, glaçage sur les en-têtes et village bonbon en bas des pages (château en sucre, arc-en-ciel, sucettes, champignons). Le thème Kawaii a sa mascotte, <b>Mochi</b>, un chat lilas au bandeau rose : sur l'accueil elle soulève son haltère, boit son shaker après ta séance, fait la fête les jours de record ou s'endort si tu ne t'es pas entraîné depuis 3 jours. Elle tient aussi le trophée de tes records. Chaque thème a son <b>effet de record</b> : flocons et cloches en Noël, cœurs et petits « pop » en Kawaii, pièces en Or, flammes en Rouge… (son désactivable, bouton « Essayer »). Pour l'icône et l'écran de démarrage assortis, réinstalle l'app depuis le lien du thème affiché, après avoir sauvegardé.. <b>Nouvel An</b> (du 30 décembre au 15 janvier) : or champagne sur bleu nuit, ciel de minuit avec petits feux d'artifice au loin, fanions dorés, boule à facettes et étoiles suspendues, ballons de l'année qui s'envolent (touche-les !), ville illuminée avec son horloge à l'heure réelle et coupes qui trinquent, paillettes et confettis ; sur l'accueil, un compte à rebours jusqu'à minuit (grand feu d'artifice à 0 h si l'app est ouverte), puis une carte « Bonne année » ; quand tu termines une séance, une bouteille de champagne fait sauter son bouchon dans une gerbe de mousse ; <b>Toussaint</b> (du 1er au 14 novembre, s'enchaîne tout seul après Halloween) : un thème doux et chaleureux. Ciel du soir indigo et prune avec une lueur ambrée à l'horizon, fin croissant de lune, étoiles, brume et petites lumières qui montent doucement ; feuilles d'automne qui tombent en virevoltant (une feuille de la guirlande du haut se détache parfois) ; en bas, colline au crépuscule, chapelle aux fenêtres chaudes, arbre doré, tombes fleuries de chrysanthèmes et rangée de lumignons. Sur l'accueil, « Allumer une bougie » (une par jour) : chaque bougie que tu allumes brille aussi en bas de l'écran, la 1re débloque un objet (lumignon pour ta carte du jour ou couronne de chrysanthèmes autour de ta photo, visible par tes amis) et la 7e débloque l'autre. Si tu allumes les 14 bougies, c'est <b>la grande veillée</b> : des dizaines de lanternes de papier montent dans le ciel et tu reçois la lanterne de la veillée (bouton « Revoir la grande veillée » ensuite). <b>Fêtes du calendrier</b> : chaque date du calendrier a son thème, qui s'active tout seul quelques jours avant — galette des rois (4 → 15 janvier, rois mages et étoile), Chandeleur (29 janvier → 3 février, crêperie bretonne et phare), Saint-Valentin (8 → 15 février, toits de Paris et ballons cœurs), Mardi gras (la semaine du carnaval, char et confettis), poisson d'avril (30 mars → 1er avril, un poisson en papier se colle en haut de l'écran), Pâques (la semaine de Pâques, cloches volantes, œufs cachés), 1er mai (sous-bois de muguet), 8 mai et 11 novembre (bleuets et monument, thème sobre), Ascension et Pentecôte (cerfs-volants, moulin), fête des mères, fête des pères, fête de la musique (scène et projecteurs), 14 juillet (feu d'artifice et tour Eiffel) et 15 août (plage au coucher du soleil). Chacun a ses couleurs, son ciel, sa guirlande, sa scène en bas des pages et une carte sur l'accueil avec un geste par jour (couper la galette, faire sauter la crêpe, décocher une flèche…) : le premier débloque un cadre de profil décoré dans le thème de la fête, que tes amis voient : galette dorée et sa couronne, bord de crêpe qui fume, cœurs qui battent et flèche de Cupidon, losanges d'Arlequin et plumes, poissons qui tournent autour de ta photo, nid et œufs peints, couronne de muguet, bleuets et lauriers, nuages et cerf-volant, couronne de fleurs, médaille dorée, anneau néon et égaliseur qui danse, cocarde et feux d'artifice, soleil couchant et vagues. En Noël, Nouvel An et Toussaint aussi : col de fourrure du bonnet, boule à neige où tombe la neige, guirlande de sapin aux ampoules qui clignotent, lauriers dorés, lumignons qui vacillent, lanternes qui flottent. Certaines fêtes donnent aussi un compagnon : à Pâques, le poussin au 2e œuf (il picore, bat des ailes, pépie, retourne dans sa coquille et pique du nez) et le lapin au 3e (il sautille, grignote une carotte, se lave les oreilles, fait des bonds de joie et la sieste en boule) ; au 1er avril, le poisson rouge dans son bocal au 2e jour (longueurs, bulles, saut hors de l'eau, bisous à la vitre, cache-cache derrière son algue) ; au 1er mai, le hérisson au 3e jour (il se roule en boule, trouve une pomme qui reste plantée sur ses piquants, fouine, hérisse ses piquants, fait dodo) ; au 15 août, le petit crabe au 3e jour (il marche de côté, claque des pinces, s'enfouit dans le sable, fait des bulles, danse et regarde partout avec ses yeux sur tiges). Si deux fêtes se chevauchent, la plus proche l'emporte. <b>Ma collection</b> (Réglages → Inventaire) : ta progression, tes 2 emplacements (compagnon et cadre de profil), des filtres (obtenus, à trouver, nouveaux) et tous les objets rangés par fête, la plus proche en premier, avec « en ce moment » ou « dans 12 jours ». Touche un objet pour voir sa fiche : l'objet en situation, la date où tu l'as obtenu, le porter ou le ranger, faire venir ton compagnon ; pour un objet mystère, la fiche dit comment et quand l'obtenir. Au record, pluie de feuilles et cloches douces. <b>Halloween</b> (tout le mois d'octobre) : nuit violette et lune de sang, nuages qui passent devant, chauves-souris dessinées aux ailes qui battent, yeux rouges qui s'ouvrent dans le noir, éclairs, spectres qui apparaissent, une coupure de courant au lancement de l'app ; sang qui coule sous la barre du haut ; toiles, araignée qui descend, crâne aux yeux rouges, lanterne et citrouille sculptée sur la carte du jour ; sorcière et son chat sur un balai (touche-la !) ; maison hantée (une silhouette passe à la fenêtre), main de squelette qui sort de terre, chouette et yeux dans les buissons en bas des pages ; sur l'accueil, « Halloween dans N nuits » qui grésille, et « Un bonbon ou un sort ? » (pluie de bonbons, ou l'un des 5 sorts tirés au hasard : malédiction où les ténèbres se referment avant une nuée de chauves-souris, toiles qui jaillissent des coins avec une araignée géante, potion de bave verte qui coule de l'écran, procession de fantômes dont le dernier fonce sur toi, citrouille maudite qui surgit en ricanant). Et quelques frissons de plus : la toile tremble quand l'araignée la quitte, une main ensanglantée se plaque parfois derrière une carte avant de s'effacer, les citrouilles s'embrasent à chaque série validée, un spectre traverse l'écran en riant quand tu bats un record, la brume se déchire quand tu fais défiler la page, la chouette suit le défilement des yeux, et le soir du 31 octobre une lune pâle se lève depuis le bas de l'écran, monte jusqu'en haut en grossissant et en virant au rouge sang, puis reste dans le ciel avec une nuée de chauves-souris. En Noël : le matin du 25 décembre, le père Noël laisse une pile de 5 paquets sous la carte du jour, avec la trace de ses bottes (ouvre-les un par un : chaque objet de Noël qui te manque est dans l'un d'eux, les autres contiennent un petit mot), et si l'app reste ouverte sans que tu la touches, du givre se forme sur les bords de l'écran puis fond dès que tu la touches. <b>Inventaire</b> (Réglages) : des objets de décoration uniques se débloquent pendant les fêtes et se portent quand tu veux, quel que soit le thème. Un objet par emplacement : un compagnon (il passe sur la barre du bas toutes les 25 à 45 secondes, parfois en courant, et s'arrête faire quelque chose de différent à chaque fois : le renne broute une touffe d'herbe puis relève la tête en mâchant, fait des bonds de joie pattes raides, renifle le sol en avançant à petits pas, s'ébroue (tête, corps puis queue, en faisant tinter ses clochettes) ou se couche en pliant d'abord les pattes avant, somnole et se relève par l'arrière ; le chaton noir s'assoit, fait la sieste roulé en boule les yeux fermés (touche-le pour le réveiller) puis s'étire en bâillant, s'étire pattes avant tendues puis une patte arrière, fait sa toilette en léchant sa patte et en se frottant la tête, ou guette un papillon, s'aplatit en remuant les fesses, bondit… et le rate ; touche-les ! En démo, le bouton « 🐾 Compagnon » le fait venir tout de suite) et un cadre de profil que tes amis voient autour de ta photo (couronne de houx, bonnet du père Noël, boule à neige, cadre d'Halloween, cadre doré, couronne de la nouvelle année, chrysanthèmes, lumignon, lanterne, et un cadre par fête du calendrier). Les paquets du 25 décembre contiennent tous les objets de Noël, « Un bonbon ou un sort ? » le soir du 31 octobre donne ceux d'Halloween, les bougies de la Toussaint ceux de la Toussaint, et le 1er janvier ceux du Nouvel An. En démo, des boutons dans Réglages déclenchent ces surprises à la demande (pleine lune du 31, cadeau du 25, 1er janvier, givre, bouchon, spectre du record, main sanglante, un sort — chaque appui montre le suivant —, bougies de la Toussaint, fêtes du calendrier, compagnon, et « Tout débloquer » pour avoir tous les objets d'un coup ; un second appui remet la collection à zéro). Au début de chaque saison (1er octobre, 15 novembre, 30 décembre), l'app passe toute seule sur le thème de saison, quelle que soit ta couleur ; à la fin, elle te rend ta couleur d'avant. Tu peux toujours en rechoisir une autre. En démo, tous les thèmes de saison restent disponibles.</li>
        <li><b>Mode démo</b> (⚙︎) : un an de fausses données pour tout explorer. Tes vraies données ne sont pas touchées et tu les retrouves en quittant la démo.</li>
      </ul>
`],
    ['cycle', '📅 Cycle menstruel', `
      <p>Pour les profils « Femme » : active <b>Suivi du cycle menstruel</b> dans ⚙︎ → Profil. Une carte apparaît sur l'accueil.</p>
      <ul>
        <li>Touche <b>Mes règles ont commencé</b> le premier jour (ou ajoute des dates passées via <i>Gérer</i>). La durée moyenne de ton cycle est calculée sur tes derniers cycles.</li>
        <li>La carte affiche le jour du cycle, la phase (règles, folliculaire, ovulation, lutéale), la date estimée des prochaines règles et un conseil d'entraînement.</li>
        <li><b>Tes tendances</b> : après 3 cycles et assez de séances, l'app compare tes performances selon la phase. Les effets varient beaucoup d'une femme à l'autre.</li>
        <li><b>Contraception hormonale</b> : l'app suit seulement les règles, sans phases.</li>
        <li><b>Confidentialité</b> : ces données restent sur ton téléphone, ne sont jamais partagées avec tes amis, et ne vont au Coach IA que si tu l'autorises.</li>
      </ul>`],

    ['tips', '🔥 Progresser au maximum', `
      <ul>
        <li><b>La régularité avant tout</b> : fixe ton objectif de séances par semaine (⚙︎) et garde ta série de semaines 🔥.</li>
        <li><b>Technique d'abord</b> : une rep compte si elle est propre et en amplitude complète. Le coach ne peut pas voir ta technique.</li>
        <li><b>Assez d'intensité</b> : finis la plupart des séries à 1-3 reps de l'échec (RPE 7 à 9).</li>
        <li><b>Assez de volume</b> : reste dans la zone verte des séries par muscle.</li>
        <li><b>Récupération</b> : 7 à 9 h de sommeil ; protéines ≈ <b>1,6 à 2,2 g par kg</b> de poids de corps par jour.</li>
        <li><b>Respecte les temps de repos</b>, surtout en force : 3-4 min sur les gros mouvements.</li>
        <li><b>Accepte les deloads</b> : une semaine plus légère toutes les 6 à 10 semaines, ou quand tout stagne.</li>
        <li><b>Note tes réglages</b> (📝 dans le menu ⋯) : cran du banc, prise, siège… pour reproduire les mêmes conditions.</li>
      </ul>`],

    ['data', '💾 Données, mises à jour, sauvegarde', `
      <ul>
        <li><b>☁️ Sauvegarde cloud</b> (⚙︎) : une fois activée, toutes tes données (y compris taille, avatar, gênes, concours, série) sont sauvegardées automatiquement après chaque séance et quand tu quittes l'app. Garde ta <b>clé de récupération</b> (capture d'écran) : sur un nouveau téléphone, « Restaurer depuis le cloud » avec cette clé remet tout en place. Les photos ne sont pas incluses.</li>
        <li><b>Deux téléphones, une sauvegarde</b> : si un autre téléphone a sauvegardé entre-temps, rien n'est écrasé. La sauvegarde se met en pause et l'app te demande laquelle garder (celle du cloud ou celle de ce téléphone). Les deux restent gardées, et ⚙︎ → Sauvegarde cloud → Options → <b>Versions sauvegardées</b> permet de revenir à la version d'avant.</li>
        <li><b>Nouveau téléphone : garder son code ami</b> : après « Restaurer depuis le cloud », l'app te propose de <b>récupérer ton identité sociale</b> (ton code ami, tes commentaires, réactions et amis). Rien ne se fait sans ta confirmation, et un simple import de fichier ne le fait jamais. Si ton ancien téléphone voit son code partir alors que ce n'était pas toi, Amis → Synchro lui permet de le <b>reprendre pendant 7 jours</b>. Synchro → Options → <b>Renouveler le secret de transfert</b> rend inutilisables les anciennes sauvegardes pour cela.</li>
        <li><b>Espace de stockage</b> (⚙︎) : la place prise par tes données sur le téléphone. Si le stockage est plein, une alerte reste affichée tant que ce n'est pas réglé : exporte tes données, rien n'est effacé tout seul.</li>
        <li>Sans sauvegarde cloud, tout est stocké <b>uniquement sur ton téléphone</b>, sans compte. L'app marche hors connexion.</li>
        <li><b>Sauvegarde</b> : ⚙︎ → <b>Exporter mes données</b> de temps en temps (dans Fichiers ou iCloud Drive). <b>Importer</b> restaure une sauvegarde.</li>
        <li><b>Mise à jour</b> : elle se télécharge en entier en arrière-plan, puis s'installe d'un bloc au lancement suivant (ou en touchant « Nouvelle version prête »). Jamais pendant une séance. Si une nouvelle version n'arrive pas à démarrer, l'app revient toute seule à la précédente. La version s'affiche en bas des Réglages.</li>
        <li>📸 <b>Les photos ne sont pas dans l'export</b> (trop lourdes). Pour les sauvegarder, ouvre-en une et touche <b>Partager</b> → Enregistrer l'image.</li>
        <li>⚠️ <b>Ne supprime pas l'icône</b> pour réinstaller : sur iPhone, ça efface les données. Exporte d'abord si tu dois le faire.</li>
      </ul>`],

    ['faq', '❓ Questions fréquentes', `
      <p><b>La charge proposée est trop lourde.</b><br>Mets la charge réelle dans la série et note un RPE honnête : le coach s'ajuste dès la série suivante et la fois d'après.</p>
      <p><b>Ma machine est prise.</b><br>Menu ⋯ → <i>Remplacer</i>. L'historique de l'exercice de remplacement est repris.</p>
      <p><b>Je ne vois pas les nouvelles séances d'un ami.</b><br>Dès que vous avez tous les deux la synchro activée, l'app relie l'ami toute seule, même s'il a été ajouté avec un message ou s'il a changé de téléphone (« relié automatiquement »). Si sa carte affiche encore « non relié », ouvre sa fiche → <i>Entrer son code ami</i> (il le trouve dans Amis → Mon profil). Si ça ne bouge toujours pas, c'est souvent son téléphone qui n'envoie plus sa fiche (après une restauration ou un nouveau téléphone) : qu'il mette l'app à jour (fermer puis rouvrir) et ouvre l'onglet Amis. L'app répare la synchro toute seule et lui donne un nouveau code ami, que tu récupères automatiquement.</p>
      <p><b>Mon cardio s'affiche en reps et kilos.</b><br>Menu ⋯ → <i>Mesure</i> → <b>Cardio</b> : il passe en minutes (et km, kcal, intensité), et l'app s'en souvient pour les prochaines fois. Pour éviter ça, ajoute-le depuis l'onglet <b>Cardio</b> de « + Ajouter un exercice », ou avec « Autre activité cardio… ».</p>
      <p><b>Exercice au poids du corps (tractions, dips) ?</b><br>Laisse 0 kg : le coach fait progresser les reps. Au-delà du haut de la fourchette, ajoute du lest et note-le en kg.</p>
      <p><b>Haltères : quel poids noter ?</b><br>Le poids d'<b>un</b> haltère, toujours de la même façon pour garder des comparaisons justes.</p>
      <p><b>Le bip ne sonne pas.</b><br>Désactive le mode silencieux. iOS ne permet pas à une web-app de sonner quand elle est en arrière-plan : garde l'app à l'écran.</p>
      <p><b>Je ne vois pas la nouvelle version.</b><br>Ferme complètement l'app et rouvre-la, deux fois si besoin, avec du réseau.</p>`],
  ];
}

function viewGuide() {
  const open = ui.guideOpen;
  return `<div class="card guide-intro art-card">${art('logo-v', 'soft')}
      <b>Mode d'emploi</b>
      <p class="muted" style="margin:4px 0 0">Tout ce qu'il faut savoir pour tirer le maximum de l'app. Touche une rubrique pour l'ouvrir.</p>
    </div>
    ${guideSections().map(([id, title, body]) => `
      <details class="card guide" id="g-${id}" ${open === id ? 'open' : ''}>
        <summary>${title.split(' ')[0]}<span class="g-t">${title.slice(title.indexOf(' ') + 1)}</span></summary>
        <div class="guide-body">${body}</div>
      </details>`).join('')}
    <p class="muted" style="text-align:center">Gym Tracker v${APP_VERSION}</p>`;
}

/** Petit lien « ? » vers une rubrique du guide. */
const helpLink = (section, label = '?') => `<button class="help" data-action="help" data-s="${section}" aria-label="Aide">${label}</button>`;

VIEWS.guide = viewGuide;
Object.assign(actions, {
  help(d) {
    ui.prevTab = ui.tab !== 'guide' ? ui.tab : ui.prevTab;
    ui.tab = 'guide'; ui.guideOpen = d.s || null;
    render();
    if (d.s) requestAnimationFrame(() => document.getElementById('g-' + d.s)?.scrollIntoView({ block: 'start' }));
    else window.scrollTo(0, 0);
  },
});
