/* ==========================================================================
   L'ENTRÉE DANS L'APPLICATION
   - splash  l'ouverture : la caméra descend sur Abidjan pendant que les lignes
             se tracent. Puis une visite en 4 étapes explique le service : un
             minicar fait un trajet de démonstration sur la carte.
   - role    le choix du profil
   - rules   les consignes : à valider à l'inscription, à relire dans Réglages
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const S = () => App.state;
  const R = App.config.rules;
  const DEG = Math.PI / 180;
  const inOut = t => t * t * (3 - 2 * t);                 // démarre et s'arrête en douceur

  /* Les 4 étapes de la visite */
  const STEPS = [
    { name: 'S’abonner', title: 'Tu t’abonnes à une ligne', text: 'Un point relais près de chez toi, ton université, un horaire fixe. Tu paies par Mobile Money : à la semaine, au mois ou au semestre.' },
    { name: 'Confirmer', title: 'Tu confirmes ta présence', text: 'Chaque jour, au plus tard ' + R.confirmBefore + ' min avant le départ. Le chauffeur sait qui attendre.' },
    { name: 'Point relais', title: 'Tu rejoins le point relais', text: 'Tu suis le minicar en direct sur la carte. Il arrive à l’heure et attend ' + R.waitMax + ' min, pas plus.' },
    { name: 'QR code', title: 'Tu montres ton QR code', text: 'Le chauffeur le scanne à la montée. Ensuite, direction le campus.' }
  ];

  /* ======================================================================
     L'OUVERTURE ET LA VISITE
     params.tour : ouvrir directement la visite (menu Démo)
     ====================================================================== */
  App.screen('splash', {
    cls: 'screen--map screen--welcome',
    render() {
      return '<div id="map"></div>' +
        '<div class="welcome" data-stage="brand">' +
        '<div class="welcome__brand">' +
        '<div class="welcome__mark">' + App.art.logo(52) + '</div>' +
        '<h1 class="welcome__name">' + esc(App.config.appName) + '</h1>' +
        '<p class="welcome__tag">' + esc(App.config.tagline) + '</p>' +
        '<div class="welcome__cta"><button class="btn" data-act="start">Commencer</button>' +
        '<button class="btn btn--text" data-go="auth.login">J’ai déjà un compte</button></div>' +
        '<p class="welcome__credit">Carte : © les contributeurs d’OpenStreetMap</p>' +
        '</div>' +
        '<button class="welcome__skip" data-act="skip">Passer</button>' +
        '<div class="welcome__tour glass">' +
        '<ol class="frise">' + STEPS.map(s => '<li><i></i><span>' + s.name + '</span></li>').join('') + '</ol>' +
        '<h2 class="h1" id="step-title"></h2><p class="lead" id="step-text"></p>' +
        '<div class="welcome__nav"><button class="navback" data-act="prev" aria-label="Étape précédente">' + icon('back', 22) + '</button>' +
        '<button class="btn btn--next" data-act="next"></button></div>' +
        '</div></div>';
    },

    mount(ctx) {
      const st = S(), root = ctx.$('.welcome');
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;      // la personne a demandé moins d'animations
      const lines = st.lines.filter(l => l.status === 'published' && l.route && l.route.length > 1);
      const line = lines.find(l => l.id === 'L1') || lines[0];                         // la ligne du trajet de démonstration
      const map = App.Map(ctx.$('#map'), { network: 'off', pois: false, bare: true });
      ctx.onLeave(map.destroy);
      const H = map.size()[1];
      let stage = 'brand', step = 0, stopVan = null;
      ctx.onLeave(() => { if (stopVan) stopVan(); });

      map.places(null, false);
      const relay = line ? L.relay(line.relayId) : null, univ = line ? L.univ(line.univId) : null;
      // La maison de l'exemple et le chemin à pied jusqu'au point relais
      const demo = App.data.demoHome, near = relay ? [relay.pos[0] + 190, relay.pos[1] + 160] : null;
      const home = relay && demo && demo.relayId === relay.id ? demo : { pos: near, walk: [near, relay ? relay.pos : near] };
      const target = relay ? relay.pos : [0, 0];
      map.prefetch([target]);

      /* ---------- 1. L'ouverture ---------- */
      const drawLines = reveal => lines.forEach((l, i) => ctx.timeout(() => {
        if (stage === 'tour' && l.id === line.id) return;                 // pendant la visite, cette ligne est tracée autrement
        map.route('o-' + l.id, l.route, 'line', L.lineColor(l));
        if (reveal) map.reveal('o-' + l.id, 1500);
      }, reveal ? 300 + i * 240 : 0));
      const close = { x: target[0], y: target[1], zoom: 1.05, pitch: 61 * DEG, bearing: -18 * DEG, ox: 0, oy: -H * .16 };

      function opening() {
        const all = [];
        lines.forEach(l => l.route.forEach(p => all.push(p)));
        if (calm || !map.is3d || !all.length) {            // pas d'animation : on arrive directement au bon endroit
          map.view(close); drawLines(false); root.classList.add('is-in');
          return;
        }
        // La ville vue de haut, tournée pour que les lignes tiennent dans la hauteur de l'écran
        map.view({ bearing: -70 * DEG, pitch: 28 * DEG });
        map.fit(all, { top: 70, bottom: H * .4, left: 28, right: 28 });
        drawLines(true);
        ctx.timeout(() => root.classList.add('is-in'), 600);
        ctx.timeout(() => { if (stage === 'brand') map.view(close, 4200, inOut); }, 2600);
        ctx.timeout(() => { if (stage === 'brand') map.orbit(.014); }, 6900);
      }

      /* Retour à l'ouverture depuis la visite */
      function showBrand() {
        stage = 'brand';
        root.dataset.stage = 'brand';
        if (stopVan) { stopVan(); stopVan = null; }
        map.unfollow().removeRoute('walk').removeRoute('approach').removeRoute('ride').removeMarker('me').removeMarker('car').line(null).places(null, false);
        drawLines(false);
        map.view(close, 1600, inOut);
        ctx.timeout(() => { if (stage === 'brand') map.orbit(.014); }, 1700);
      }

      // Le jour se lève pendant la descente (en thème clair seulement)
      const t0 = performance.now();
      let lit = calm || !!ctx.params.tour;
      ctx.interval(() => {
        if (lit) return;
        const t = (performance.now() - t0 - 700) / 5600;
        if (t >= 1 || document.documentElement.dataset.mode === 'dark') { lit = true; map.ambiance(); }
        else map.ambiance('dawn', 'day', inOut(Math.max(0, t)));
      }, 50);
      if (!lit && document.documentElement.dataset.mode !== 'dark') map.ambiance('dawn');

      /* ---------- 2. La visite ---------- */
      const cardH = () => ctx.$('.welcome__tour').offsetHeight + 24;
      const pad = () => ({ top: 150, bottom: cardH() + 20, left: 40, right: 56 });      // en haut : la place du bouton « Passer » et du nom du point relais
      const SCENES = [
        function subscribe() {               // la ligne entière, du point relais à l'université
          map.route('ride', line.route, '').reveal('ride', 1300);
          map.fit(line.route, pad(), true, { pitch: 46 * DEG, bearing: -18 * DEG, ms: 1700 });
        },
        function confirm() {                 // le quartier : la maison, le chemin à pied, le point relais
          const d = U.dist(home.pos, relay.pos);
          map.marker('me', 'me', home.pos).route('walk', home.walk, 'walk').reveal('walk', 1200);
          map.view({ x: (home.pos[0] + relay.pos[0]) / 2, y: (home.pos[1] + relay.pos[1]) / 2, zoom: U.clamp(250 / Math.max(d, 1), .85, 1.7),
            pitch: 58 * DEG, bearing: -18 * DEG, ox: 0, oy: -(cardH() - 70) / 2 }, 1700, inOut);
        },
        function pickup() {                  // le minicar rejoint le point relais
          map.marker('me', 'me', [relay.pos[0] + 7, relay.pos[1] + 6]).route('approach', line.approach, 'soft');
          map.marker('car', 'car', line.approach[0], { angle: U.pointAt(line.approach, 0).angle });
          map.follow('car', { pad: pad(), pitch: 58 * DEG, bearing: -18 * DEG });
          stopVan = map.animate('car', line.approach, 7500, { onDone() { map.removeRoute('approach'); } });
        },
        function ride() {                    // le trajet jusqu'au campus
          map.marker('car', 'car', relay.pos, { angle: U.pointAt(line.route, 0).angle });
          map.follow('car', { pad: pad(), pitch: 58 * DEG, bearing: -18 * DEG });
          stopVan = map.animate('car', line.route, 15000);
        }
      ];

      function showStep(i) {
        step = i;
        if (stopVan) { stopVan(); stopVan = null; }
        ctx.$$('.frise li').forEach((li, n) => { li.classList.toggle('is-done', n < i); li.classList.toggle('is-on', n === i); });
        ctx.$('#step-title').textContent = STEPS[i].title;
        ctx.$('#step-text').textContent = STEPS[i].text;
        ctx.$('[data-act="next"]').innerHTML = (i === STEPS.length - 1 ? 'Continuer' : 'Suivant') + icon('arrow', 20);
        // On repart d'une carte propre, puis chaque étape pose ce qu'elle montre
        map.unfollow().removeRoute('walk').removeRoute('approach').removeMarker('me').removeMarker('car');
        SCENES[i]();
      }

      function startTour() {
        stage = 'tour';
        root.dataset.stage = 'tour';
        root.classList.add('is-in');
        map.orbit(0).line(line.id).removeRoute('o-' + line.id);
        lines.forEach(l => { if (l.id !== line.id) map.route('o-' + l.id, l.route, 'line', L.lineColor(l)); });
        map.marker(relay.id, 'relay', relay.pos, { active: true, label: relay.name }).marker(univ.id, 'univ', univ.pos, { label: univ.short });
        showStep(0);
      }

      function finish() {
        st.seenIntro = true;
        App.store.save();
        App.go('role');
      }

      ctx.on('start', () => { if (st.seenIntro || !line) finish(); else startTour(); });
      ctx.on('skip', finish);
      ctx.on('next', () => { if (step < STEPS.length - 1) showStep(step + 1); else finish(); });
      ctx.on('prev', () => { if (step > 0) showStep(step - 1); else showBrand(); });

      if (ctx.params.tour && line) { drawLines(false); startTour(); } else opening();
    }
  });

  /* ======================================================================
     CHOIX DU PROFIL
     ====================================================================== */
  App.screen('role', {
    render() {
      const card = (role, ic, title, text) =>
        '<button class="rolecard" data-act="pick" data-role="' + role + '"><span class="rolecard__icon">' + icon(ic, 26) + '</span>' +
        '<span class="rolecard__text"><b>' + title + '</b><span>' + text + '</span></span>' +
        '<i class="rolecard__go">' + icon('arrow', 18) + '</i></button>';
      return '<div class="body" style="padding-top:22px"><div class="brandrow">' + App.art.logo(38) +
        '<span class="wordmark">' + esc(App.config.appName) + '</span></div>' +
        '<h1 class="h1">Qui es-tu ?</h1><p class="lead" style="margin:8px 0 22px">Choisis ton profil pour créer ton compte.</p>' +
        '<div class="stack">' +
        card('student', 'cap', 'Je suis étudiant', 'Je cherche un minicar pour aller en cours.') +
        card('employee', 'brief', 'Je suis employé', 'Je cherche un minicar pour aller au travail.') +
        card('driver', 'wheel', 'Je suis chauffeur', 'J’ai un minicar et je propose une ligne.') +
        '</div><button class="bizlink" data-go="biz.offer">' + icon('users', 22) + '<span class="grow"><b>Offre entreprise</b>' +
        '<span>Abonner plusieurs salariés en une fois</span></span>' + icon('chevron', 18) + '</button></div>' +
        '<div class="foot"><button class="btn btn--soft" data-go="auth.login">J’ai déjà un compte</button></div>';
    },
    mount(ctx) {
      // On lit les consignes de son profil avant de créer le compte
      ctx.on('pick', btn => {
        // L'employé a le même compte « passager » que l'étudiant : on retient seulement son type (kind)
        const who = btn.dataset.role;
        S().signup = who === 'employee' ? { role: 'student', kind: 'employee' } : { role: who };
        App.go('rules', { role: S().signup.role, first: 1 });
      });
    }
  });

  /* ======================================================================
     LES CONSIGNES
     Les chiffres viennent de js/config.js (rules) : on les change là-bas.
     params.role  : student | driver (sinon, le profil connecté)
     params.first : première lecture, pendant l'inscription → bouton « J'ai compris »
     ====================================================================== */
  const hours = min => (min % 60 ? min + ' min' : min / 60 + ' h');

  function rulesFor(role) {
    if (role === 'driver') return {
      lead: 'Quatre règles pour que tes passagers arrivent à l’heure.',
      rows: [
        [R.lateNotice + ' min', 'de retard', 'Préviens tes passagers dès ' + R.lateNotice + ' min de retard. À partir de ' + R.lateFlag + ' min, le trajet est noté « retard ».'],
        [R.waitMax + ' min', 'd’attente', 'Attends ' + R.waitMax + ' min au point relais, pas plus : les autres comptent sur l’heure d’arrivée.'],
        ['QR code', 'ou carte, à la montée', 'Scanne le code ou la carte de chaque passager. Seuls les abonnés et les tickets du jour montent.'],
        [hours(R.cancelNotice), 'avant le départ', 'Pour annuler un trajet, préviens au moins ' + hours(R.cancelNotice) + ' avant.']
      ],
      other: 'Et les passagers ?',
      otherRows: [['check', 'Ils confirment leur présence au plus tard ' + R.confirmBefore + ' min avant le départ.'],
        ['alert', 'Après ' + R.absencesWarning + ' absences sans prévenir, ils reçoivent un avertissement.']]
    };
    return {
      lead: 'Quatre règles pour que tout le monde arrive à l’heure.',
      rows: [
        [R.confirmBefore + ' min', 'avant le départ', 'Confirme ta présence ou signale ton absence. Après, la liste du chauffeur est fermée.'],
        [R.waitMax + ' min', 'd’attente', 'Le minicar attend ' + R.waitMax + ' min au point relais, puis il part. Arrive un peu en avance.'],
        ['QR code', 'ou carte, à la montée', 'Montre ton code ou ta carte au chauffeur : il valide ta place.'],
        [R.absencesWarning + ' absences', 'sans prévenir', 'Tu reçois un avertissement. Une absence signalée à temps ne compte pas.']
      ],
      other: 'Et le chauffeur ?',
      otherRows: [['clock', 'Il te prévient dès ' + R.lateNotice + ' min de retard.'],
        ['calendar', 'S’il annule un trajet, c’est au moins ' + hours(R.cancelNotice) + ' avant le départ.']]
    };
  }

  App.screen('rules', {
    render(ctx) {
      const first = !!ctx.params.first;
      const role = ctx.params.role || (S().role === 'driver' ? 'driver' : 'student');
      const r = rulesFor(role);
      return App.ui.head(first ? '' : 'Les consignes') +
        '<div class="body rules">' + (first ? '<h1 class="h1">Les consignes</h1>' : '') +
        '<p class="lead"' + (first ? ' style="margin-top:8px"' : '') + '>' + r.lead + '</p>' +
        '<ul class="rules__list">' + r.rows.map(x => '<li><p class="rules__fig"><b>' + x[0] + '</b><span>' + x[1] + '</span></p><p class="rules__text">' + x[2] + '</p></li>').join('') + '</ul>' +
        '<div class="rules__other"><h2 class="h3">' + r.other + '</h2>' +
        r.otherRows.map(x => '<p>' + icon(x[0], 18) + '<span>' + x[1] + '</span></p>').join('') + '</div>' +
        '</div>' +
        (first ? '<div class="foot"><button class="btn" data-act="ok">J’ai compris</button>' +
          '<p class="small muted center">Tu retrouves les consignes dans Réglages.</p></div>' : '');
    },
    mount(ctx) {
      ctx.on('ok', () => App.go('auth.phone'));
    }
  });
})();
