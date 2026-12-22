/* ==========================================================================
   LE MENU « DÉMO » (caché)
   Il sert pendant la présentation : changer de compte, sauter à n'importe
   quel écran, déclencher un scénario (rappel, retard, compte validé…).
   On l'ouvre avec la touche D, le petit point en bas à droite de la page,
   ou 3 appuis rapides en haut à gauche du téléphone.
   Ce fichier n'existera pas dans la vraie application.
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const R = App.config.rules;
  let modal = null;

  /* Tous les écrans, rangés par compte : [nom de l'écran, libellé, paramètres] */
  const SCREENS = {
    'Première ouverture': [
      ['splash', 'Ouverture sur la carte'], ['splash', 'Visite en 4 étapes', { tour: 1 }], ['role', 'Choix du profil'],
      ['rules', 'Consignes du passager', { role: 'student', first: 1 }], ['rules', 'Consignes du chauffeur', { role: 'driver', first: 1 }], ['auth.phone', 'Numéro de téléphone'],
      ['auth.otp', 'Code SMS', { phone: '07 08 09 10 11' }], ['auth.email', 'E-mail et mot de passe'], ['auth.login', 'Connexion'],
      ['auth.forgot', 'Mot de passe oublié'], ['auth.reset', 'Changer le mot de passe'],
      ['biz.offer', 'Offre entreprise'], ['biz.dash', 'Tableau de bord entreprise']
    ],
    student: [
      ['s.home', 'Accueil et carte'], ['s.lines', 'Chercher une ligne'], ['s.line', 'Détail d’une ligne', { id: 'L2' }], ['s.subscribe', 'Choisir un abonnement', { id: 'L2' }],
      ['s.track', 'Suivi du minicar'], ['s.qr', 'Mon QR code'], ['s.driver', 'Profil du chauffeur', { id: 'd1' }], ['chat', 'Messagerie'], ['call', 'Appel via l’application'],
      ['s.sub', 'Mon abonnement'], ['s.schedule', 'Emploi du temps'], ['s.trips', 'Mes trajets'], ['s.trip', 'Détail d’un trajet', { id: 't4' }],
      ['s.rate', 'Noter un trajet', { id: 't5' }], ['s.report', 'Signaler un problème', { id: 't4' }], ['s.wallet', 'Portefeuille'],
      ['s.ticket', 'Prendre un ticket jour', { id: 'L2' }], ['s.tickets', 'Mes tickets jour'], ['card', 'Ma carte'],
      ['notifs', 'Notifications'], ['settings', 'Réglages'], ['help', 'Aide et règles']
    ],
    driver: [
      ['d.home', 'Accueil et tournée'], ['d.passengers', 'Passagers du départ'], ['d.scan', 'Scanner un QR code'], ['d.scan', 'Lire une carte NFC', { mode: 'nfc' }], ['card', 'Ma carte'], ['d.lines', 'Mes lignes'],
      ['d.lineEdit', 'Créer une ligne'], ['d.revenue', 'Recettes du mois'], ['d.calendar', 'Calendrier des tournées'],
      ['notifs', 'Notifications'], ['settings', 'Réglages'], ['help', 'Aide et règles']
    ],
    admin: [
      ['a.home', 'Tableau de bord'], ['a.accounts', 'Comptes à valider'], ['a.account', 'Dossier d’un chauffeur', { id: 'd5', role: 'driver' }],
      ['a.reports', 'Signalements'], ['a.report', 'Détail d’un signalement', { id: 's1' }]
    ]
  };
  const ROLE_LABEL = { student: 'Passager (étudiante ou employé)', driver: 'Chauffeur (Ibrahim)', admin: 'Administrateur' };

  /* Ouvre un écran en passant d'abord sur le bon compte */
  function jump(group, name, params) {
    close();
    if (group === 'Première ouverture') {
      if (name.indexOf('auth.') === 0 && !S().signup) S().signup = { role: 'student' };
      App.go(name, params || {}, { root: true });
      return;
    }
    if (S().role !== group) {
      S().role = group;
      if (group !== 'admin' && S()[group].isNew && S()[group].verif !== 'approved' && name.indexOf(group.charAt(0) + '.') === 0) {
        // Le compte qu'on vient de créer n'a pas encore d'abonnement ni de ligne : on reprend le compte d'exemple
        if (group === 'student') App.store.usePassenger(L.isEmployee(S().student) ? 'employee' : 'student');
        else S().driver = App.store.demoDriver();
      }
      App.store.save();
    }
    const home = App.homeScreen(group);
    App.go(home, {}, { root: true, anim: 'none' });
    if (name !== home) setTimeout(() => App.go(name, params || {}), 380);
  }

  /* S'assure qu'on est sur le compte étudiant d'exemple avant de jouer un scénario */
  function asStudent() {
    if (S().role !== 'student' || !S().student.sub) {
      if (!S().student.sub) App.store.usePassenger(L.isEmployee(S().student) ? 'employee' : 'student');
      S().role = 'student';
      App.store.save();
    }
    return S().student;
  }
  const showHome = () => App.go('s.home', {}, { root: true, anim: 'none' });

  /* ---------- Les scénarios ---------- */
  const SCENARIOS = {
    r30() {
      const st = asStudent(), line = L.line(st.sub.lineId), dep = U.toMin(line.aller);
      st.presence.aller = 'default'; st.trip = { phase: 'idle', t0: 0, lateMin: 0 };
      App.setClock(dep - R.reminders[0]);
      showHome();
      setTimeout(() => App.notify('student', { icon: 'bell', tone: 'info', title: 'Départ dans ' + R.reminders[0] + ' min', body: 'Minicar de ' + line.aller + ' à ' + L.relay(line.relayId).name + '. Tu es à ' + st.walkMin + ' min à pied : pars avant ' + U.fromMin(dep - st.walkMin - 2) + '.' }), 500);
    },
    r10() {
      const st = asStudent(), line = L.line(st.sub.lineId), dep = U.toMin(line.aller);
      st.trip = { phase: 'idle', t0: 0, lateMin: 0 };
      App.setClock(dep - R.reminders[1]);
      showHome();
      setTimeout(() => App.notify('student', { icon: 'walk', tone: 'warn', title: 'Départ dans ' + R.reminders[1] + ' min', body: 'Il te faut ' + st.walkMin + ' min à pied jusqu’au point relais. Pars maintenant.', go: 's.track' }), 500);
    },
    late(min) {
      const st = asStudent(), line = L.line(st.sub.lineId);
      st.trip = { phase: 'idle', t0: 0, lateMin: min };
      App.setClock(U.toMin(line.aller) - 12);
      showHome();
      const flagged = min >= R.lateFlag;
      setTimeout(() => App.notify('student', {
        icon: 'clock', tone: 'warn', title: 'Ton minicar a ' + min + ' min de retard',
        body: 'Nouveau départ prévu à ' + U.fromMin(U.toMin(line.aller) + min) + '.' + (flagged ? ' Ce trajet est noté « retard » et compte dans la note du chauffeur.' : ' Tous les passagers sont prévenus.'), go: 's.track'
      }), 500);
    },
    absences() {
      const st = asStudent();
      st.absences = R.absencesWarning;
      App.store.save();
      showHome();
      setTimeout(() => {
        App.go('s.sub');
        App.notify('student', { icon: 'alert', tone: 'warn', title: 'Avertissement : ' + R.absencesWarning + ' absences non signalées', body: 'Ton chauffeur peut maintenant libérer ta place. Préviens au moins ' + R.confirmBefore + ' min avant chaque départ.', go: 's.sub' });
      }, 420);
    },
    cancelled() {
      const st = asStudent(), line = L.line(st.sub.lineId), d = L.driver(line.driverId);
      showHome();
      setTimeout(() => App.notify('student', { icon: 'calendar', tone: 'info', title: 'Tournée annulée demain', body: d.prenom + ' a prévenu plus d’1 h avant. 1 jour sera déduit de ton prochain abonnement.', go: 's.wallet' }), 500);
    },
    verify(outcome) {
      const role = S().role;
      if (role !== 'student' && role !== 'driver') return ui.toast('Ouvre d’abord un compte passager ou chauffeur', 'info');
      const acc = S()[role];
      if (acc.verif !== 'pending') { acc.verif = 'pending'; acc.resent = false; }
      App.go('kyc.pending', {}, { root: true, anim: 'none' });
      setTimeout(() => App.api.finishVerification(role, outcome), 900);
    },
    fillDocs() {
      const role = S().role;
      if (role !== 'student' && role !== 'driver') return ui.toast('Ouvre d’abord un compte passager ou chauffeur', 'info');
      const acc = S()[role];
      acc.docs = acc.docs || {};
      L.docs(role, acc).forEach(d => { acc.docs[d.id] = true; });
      App.store.save();
      App.go('kyc', { step: 'last' }, { root: true, anim: 'none' });
    },
    /* Montre l'écran verrouillé avec le suivi en direct */
    lock() {
      asStudent();
      const at = App.router.current ? App.router.current.name : '';
      if (at !== 's.home' && at !== 's.track') showHome();
      setTimeout(() => App.live.lock(), 300);
    },
    /* Avance le trajet en cours d'une étape, sans attendre l'animation */
    skip() {
      const role = S().role;
      if (role === 'student') {
        const st = asStudent(), trip = st.trip;
        if (!App.demo.onTripSkip) { App.go('s.track'); return; }
        if (trip.phase === 'arrived') Object.assign(trip, { phase: 'onboard', t0: Date.now() });
        else if (trip.phase === 'approach' || trip.phase === 'onboard') trip.t0 = 1;          // l'animation saute directement à la fin
        else return ui.toast('Ce trajet est terminé', 'info');
        App.store.save();
        App.demo.onTripSkip();
      } else if (role === 'driver') {
        const run = S().driver.run;
        if (!App.demo.onTripSkip) { App.go('d.home', {}, { root: true, anim: 'none' }); return; }
        if (run.phase === 'idle') return ui.toast('Appuie d’abord sur « Je pars »', 'info');
        if (run.phase === 'atRelay') {
          const line = L.driverLines(S().driver.id)[0];
          run.boarded = L.passengers(line, run.time).filter(p => p.presence !== 'absent').map(p => p.id);
          Object.assign(run, { phase: 'toUniv', t0: Date.now() });
        } else if (run.phase === 'toRelay' || run.phase === 'toUniv') run.t0 = 1;
        else return ui.toast('Cette tournée est terminée', 'info');
        App.store.save();
        App.demo.onTripSkip();
      } else ui.toast('Ouvre d’abord un compte passager ou chauffeur', 'info');
    }
  };

  /* ---------- Le contenu du menu ---------- */
  function html() {
    const role = S().role;
    const emp = L.isEmployee(S().student);
    const on = id => id === 'employee' ? role === 'student' && emp : id === 'student' ? role === 'student' && !emp : role === id;
    const acct = (id, ic, title, sub) => '<button class="demo__acct' + (on(id) ? ' is-on' : '') + '" data-act="account" data-id="' + id + '">' + icon(ic) + '<b>' + title + '</b><span>' + sub + '</span></button>';
    const sc = (id, ic, title, arg) => '<button class="demo__sc" data-act="scenario" data-id="' + id + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '>' + icon(ic, 18) + '<span>' + title + '</span></button>';
    const clocks = ['05:52', '06:20', '08:30', '11:20', '15:45', '17:20', '20:10'];      // 20:10 : les tickets jour sont fermés
    const now = U.fromMin(S().clock);

    return '<div class="rowx rowx--between"><h2 class="h2">Menu Démo</h2><button class="iconbtn iconbtn--soft" data-close aria-label="Fermer">' + icon('close') + '</button></div>' +
      '<p class="small muted" style="margin-top:2px">Pour la présentation. Ce menu n’existe pas dans la vraie application.</p>' +

      '<h3 class="section-title">Changer de compte</h3><div class="demo__accts">' +
      acct('student', 'cap', 'Étudiante', 'Aya, abonnée') + acct('employee', 'brief', 'Employé', 'Adama, abonné') + acct('driver', 'wheel', 'Chauffeur', 'Ibrahim, 1 ligne') +
      acct('admin', 'shieldCheck', 'Admin', 'Validation') + acct('first', 'play', 'Début', '1re ouverture') + '</div>' +

      '<h3 class="section-title">Jouer un scénario</h3><div class="demo__scs">' +
      sc('r30', 'bell', 'Rappel 30 min avant') + sc('r10', 'walk', 'Rappel 10 min avant') +
      sc('late', 'clock', 'Retard de 12 min', 12) + sc('late', 'alert', 'Retard de 25 min', 25) +
      sc('absences', 'flag', '3 absences') + sc('cancelled', 'calendar', 'Tournée annulée') +
      sc('skip', 'play', 'Étape suivante du trajet') + sc('lock', 'lock', 'Écran verrouillé') + sc('fillDocs', 'doc', 'Remplir les documents') +
      sc('verify', 'shieldCheck', 'Compte validé', 'approved') + sc('verify', 'refresh', 'Document à renvoyer', 'rejected') + '</div>' +

      '<h3 class="section-title">Heure simulée</h3><div class="pills">' +
      clocks.map(c => '<button class="pill" data-act="clock" data-t="' + c + '" aria-pressed="' + (c === now) + '">' + c + '</button>').join('') + '</div>' +

      '<h3 class="section-title">Réglages</h3>' +
      ui.row({ icon: 'moon', title: 'Mode sombre', right: ui.switch('dark', S().theme === 'dark', 'Mode sombre') }) +
      ui.row({ icon: 'shieldCheck', title: 'Résultat de la vérification', sub: 'Après l’envoi des documents', right: '<div class="tabs" style="width:176px"><button data-act="outcome" data-v="approved" aria-selected="' + (S().demoOutcome === 'approved') + '">Validé</button><button data-act="outcome" data-v="rejected" aria-selected="' + (S().demoOutcome === 'rejected') + '">À renvoyer</button></div>' }) +

      '<h3 class="section-title">Aller à un écran</h3>' +
      Object.keys(SCREENS).map(g => '<details class="faq"' + (g === role ? ' open' : '') + '><summary><span class="grow">' + (ROLE_LABEL[g] || g) + '</span><span class="small muted">' + SCREENS[g].length + ' écrans</span>' + icon('chevron', 18) + '</summary><div class="demo__screens">' +
        SCREENS[g].map((s, i) => '<button data-act="screen" data-g="' + esc(g) + '" data-i="' + i + '">' + s[1] + '</button>').join('') + '</div></details>').join('') +

      '<div class="stack stack--s" style="margin-top:20px"><button class="btn btn--dark" data-act="pitch">' + icon('doc', 20) + 'Présentation du projet</button>' +
      '<button class="btn btn--soft" data-act="cards">' + icon('card', 20) + 'Cartes NFC et QR code</button>' +
      '<button class="btn btn--soft" data-act="scantest">' + icon('nfc', 20) + 'Tester la lecture des cartes</button>' +
      '<button class="btn btn--soft" data-act="reset">' + icon('refresh', 20) + 'Remettre la maquette à zéro</button></div>';
  }

  function open() {
    if (modal && !modal.closed) return;
    ui.closeAll();
    modal = ui.modal(html(), {
      cls: 'modal--demo',
      actions: {
        account(btn) {
          const id = btn.dataset.id;
          close();
          if (id === 'first') { S().role = null; S().seenIntro = false; App.store.save(); App.go('splash', {}, { root: true }); }
          else if (id === 'admin') App.login('admin');
          else App.useDemoAccount(id);
        },
        scenario(btn) {
          const fn = SCENARIOS[btn.dataset.id], arg = btn.dataset.arg;
          close();
          fn(arg && !isNaN(arg) ? Number(arg) : arg);
        },
        clock(btn, m) {
          App.setClock(btn.dataset.t);
          m.$$('[data-act="clock"]').forEach(b => b.setAttribute('aria-pressed', b === btn));
          App.router.refreshLive();
        },
        dark(btn) {
          const on = S().theme !== 'dark';
          App.setTheme(on ? 'dark' : 'light');
          btn.setAttribute('aria-checked', on ? 'true' : 'false');
        },
        outcome(btn, m) {
          S().demoOutcome = btn.dataset.v;
          App.store.save();
          m.$$('[data-act="outcome"]').forEach(b => b.setAttribute('aria-selected', b === btn));
        },
        screen(btn) {
          const s = SCREENS[btn.dataset.g][Number(btn.dataset.i)];
          jump(btn.dataset.g, s[0], s[2]);
        },
        pitch() { close(); App.pitch.open(); },
        cards() { close(); App.cardsPage.open(); },
        // Ouvre le scan du chauffeur sur l'onglet « Carte NFC » : carte acceptée, puis « Essayer une carte refusée »
        scantest() { App.demo.scanTest(); },
        reset() {
          close();
          App.store.reset();
          App.applyTheme();
          App.statusbar();
          App.go('splash', {}, { root: true });
          ui.toast('Maquette remise à zéro');
        }
      }
    });
  }

  function close() { if (modal) modal.close(); modal = null; }

  App.demo = {
    open, close,
    /* Ouvre le scan du chauffeur sur l'onglet « Carte NFC », depuis n'importe quel compte */
    scanTest() { ui.closeAll(); jump('driver', 'd.scan', { mode: 'nfc' }); },
    toggle() { if (modal && !modal.closed) close(); else open(); },
    onTripSkip: null       // rempli par l'écran de suivi : redessine le trajet après un saut d'étape
  };
})();
