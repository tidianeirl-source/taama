/* ==========================================================================
   CHAUFFEUR : ACCUEIL ET TOURNÉE
   - d.home        la carte avec le prochain départ et le bouton « Je pars »,
                   puis les étapes de la tournée (vers le point relais,
                   attente de 5 min, trajet, arrivée)
   - d.passengers  la liste des passagers de chaque départ
   - d.scan        le scan à la montée : QR code du téléphone, ou carte NFC / QR (simulé)
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const R = App.config.rules;    // les chiffres des consignes (attente, retard…)

  const APPROACH_MS = 14000;     // durées simulées de la tournée
  const RIDE_MS = 22000;
  const small = t => '<span class="small" style="font-weight:700;color:var(--ink-2)">' + t + '</span>';

  const myLine = () => L.driverLines(S().driver.id).find(l => l.status === 'published');
  const expected = (line, time) => L.passengers(line, time).filter(p => p.presence !== 'absent');

  /* Les tickets jour réservés pour demain : le chauffeur les voit dès la veille au soir */
  function tomorrow(line) {
    const n = [line.aller].concat(line.retours).reduce((sum, t) => sum + L.ticketsFor(line.id, t).length, 0);
    if (!n) return '';
    return ui.row({
      icon: 'ticket', tone: 'info', title: 'Demain : ' + n + ' place' + (n > 1 ? 's' : '') + ' en ticket jour',
      sub: L.ticketOpen() ? 'Réservations ouvertes jusqu’à ' + App.config.ticket.closeAt : 'Liste définitive : les réservations sont fermées',
      attrs: 'data-go="d.passengers" data-time="' + line.aller + '"'
    });
  }

  /* Points du trajet selon le sens */
  function plan(line, kind) {
    const relay = L.relay(line.relayId), univ = L.univ(line.univId);
    if (kind === 'aller') return { approach: line.approach, ride: line.route, pickup: relay, drop: univ };
    return { approach: U.tailPath(line.route, 1500), ride: line.route.slice().reverse(), pickup: univ, drop: relay };
  }

  function summary(line, time, boarded) {
    const all = L.passengers(line, time), exp = all.filter(p => p.presence !== 'absent');
    const conf = all.filter(p => p.presence === 'confirmed').length, abs = all.length - exp.length;
    const stack = exp.slice(0, 3).map(p => ui.avatar(p, 34)).join('') + (exp.length > 3 ? '<span class="avatar-more">+' + (exp.length - 3) + '</span>' : '');
    return '<button class="paxsum" data-go="d.passengers" data-time="' + time + '"><span class="avatar-stack">' + stack + '</span>' +
      '<span class="grow" style="min-width:0"><b>' + (boarded != null ? boarded + ' à bord sur ' + exp.length : exp.length + ' passager' + (exp.length > 1 ? 's' : '') + ' attendu' + (exp.length > 1 ? 's' : '')) + '</b>' +
      '<span class="small muted" style="display:block">' + conf + ' confirmé' + (conf > 1 ? 's' : '') + (abs ? ', ' + abs + ' absent' + (abs > 1 ? 's' : '') + ' signalé' + (abs > 1 ? 's' : '') : '') + '</span></span>' + icon('chevron', 18) + '</button>';
  }

  /* ======================================================================
     ACCUEIL ET TOURNÉE
     ====================================================================== */
  App.screen('d.home', {
    cls: 'screen--map has-tabs',
    live: true,
    render() {
      const dr = S().driver, line = myLine();
      const unread = S().notifs.driver.some(n => n.unread);
      const banner = ui.verifBanner();
      return '<div id="map"></div>' +
        '<div class="map-top"><button class="iconbtn" data-act="menu" aria-label="Menu">' + icon('menu') + '</button>' +
        (banner || (line ? '<span class="map-top__pill">' + icon('route', 18) + '<span>' + esc(L.lineName(line)) + '</span></span>' : '') + '<span class="map-top__spacer"></span>') +
        (dr.run.phase === 'idle' ? '<button class="iconbtn" data-go="notifs" aria-label="Notifications">' + icon('bell') + (unread ? '<i class="dot"></i>' : '') + '</button>'
          : '<button class="iconbtn iconbtn--danger" data-act="sos" aria-label="Urgence">' + icon('sos') + '</button>') + '</div>' +
        ui.sheetShell + ui.mapTabs('driver');
    },

    mount(ctx) {
      const dr = S().driver, run = dr.run, line = myLine();
      let sheet = null, stop = null, focus = [];
      const pad = () => ({ bottom: (sheet ? sheet.visible() : 300) + 20, left: 60, right: 84 });   // à droite : les commandes de la carte
      const moving = () => run.phase === 'toRelay' || run.phase === 'toUniv';
      const followCar = () => map.follow('car', { pad: pad() });
      const map = App.Map(ctx.$('#map'), { lineId: line ? line.id : null, network: !line, onLocate: () => { if (moving()) followCar(); else map.fit(focus, pad(), true); } });
      ctx.onLeave(map.destroy);
      sheet = ui.sheet(ctx.$('#sheet'));
      const set = html => { ctx.$('#sheet-content').innerHTML = html; sheet.update(); };
      const progress = pct => ui.liveProgress(ctx.$('#sheet'), pct);
      ctx.onLeave(() => { if (stop) stop(); });
      ctx.on('menu', () => ui.drawer());
      ctx.on('sos', () => ui.emergency());

      /* --- Pas encore de ligne publiée --- */
      if (!line) {
        const drafts = L.driverLines(dr.id).length;
        map.places(null, false);
        set(ui.sheetCard('<h2 class="h2">' + (drafts ? 'Ta ligne est prête' : 'Crée ta première ligne') + '</h2>' +
          '<p class="muted" style="margin-top:4px">' + (drafts ? (dr.verif === 'approved' ? 'Publie-la pour recevoir tes premiers abonnés.' : 'Elle sera publiée dès que ton compte est validé.')
            : 'Choisis un point relais, une destination, tes horaires et ton prix. Les passagers pourront s’abonner.') + '</p>', '',
          '<button class="btn" data-go="' + (drafts ? 'd.lines' : 'd.lineEdit') + '">' + (drafts ? 'Voir mes lignes' : 'Créer une ligne') + '</button>'));
        requestAnimationFrame(() => map.fit(focus, pad()));
        return;
      }

      if (run.phase !== 'idle' && !run.time) run.phase = 'idle';
      const dep = L.nextRun(line);
      const kind = run.phase === 'idle' ? dep.kind : run.kind, time = run.phase === 'idle' ? dep.time : run.time;
      const p = plan(line, kind);
      const leaveBy = U.fromMin(U.toMin(time) + R.waitMax);
      const arriveAt = U.fromMin(U.toMin(time) + line.minutes);
      const pickupName = p.pickup.short || p.pickup.name, dropName = p.drop.short || p.drop.name;
      const at0 = p.approach[0];
      focus = [at0, [at0[0] - 70, at0[1] - 45], [at0[0] + 70, at0[1] + 45]];          // le minicar à son point de départ, vu de près
      const live = (title, sub, eta, etaSub, pct, etaId) => ui.liveCard({
        line, title, sub, eta, etaSub, etaId, progress: pct,
        stops: [{ name: 'Départ', time: '' }, { name: pickupName, time }, { name: dropName, time: arriveAt }]
      });

      map.marker(p.pickup.id, p.pickup.short ? 'univ' : 'relay', p.pickup.pos, { active: true, label: pickupName });
      map.marker(p.drop.id, p.drop.short ? 'univ' : 'relay', p.drop.pos, { active: true, label: dropName });
      map.route('ride', p.ride, '');

      function show() {
        if (stop) stop();
        const phase = run.phase;

        if (phase === 'idle') {
          map.route('approach', p.approach, 'soft');
          map.marker('car', 'car', p.approach[0], { angle: U.pointAt(p.approach, 0).angle });
          set(ui.sheetCard(
            live(esc(p.drop.short ? p.drop.short + ', ' + p.drop.commune : p.drop.name), 'Prochain départ' + (dep.tomorrow ? ', demain' : '') + ' : ' + (kind === 'aller' ? 'aller' : 'retour'), time, 'dans ' + U.duration(Math.max(0, dep.inMin)), 0),
            summary(line, time) + tomorrow(line) + '<p class="small muted" style="margin-top:12px">Les confirmations ferment ' + R.confirmBefore + ' min avant le départ : après, ta liste de passagers ne change plus.</p>',
            '<button class="btn" data-act="start">Je pars</button>',
            'Préviens tes passagers dès ' + R.lateNotice + ' min de retard.'));
        }

        else if (phase === 'toRelay') {
          const from = U.clamp((Date.now() - run.t0) / APPROACH_MS, 0, 1), at = U.pointAt(p.approach, from);
          App.serveur.envoyerPosition(line, at);          // le passager voit le minicar au même endroit
          map.route('approach', p.approach, 'soft');
          map.marker('car', 'car', at.pos, { angle: at.angle });
          set(ui.sheetCard(
            live('Vers ' + (kind === 'aller' ? 'le point relais' : 'le point de retour'), 'Prochain arrêt : ' + esc(pickupName), '4 min', 'en route', from * 50, 'eta'),
            '<div class="rowx rowx--between" style="margin-bottom:12px">' + small('Rendez-vous à ' + esc(pickupName)) + ui.chip('Passagers prévenus', 'ok', 'bell') + '</div>' + summary(line, time),
            '', 'Sur place, attends ' + R.waitMax + ' min, pas plus.'));
          followCar();
          const eta = ctx.$('#eta');
          stop = map.animate('car', p.approach, APPROACH_MS, {
            from,
            onTick(f) { eta.textContent = Math.max(1, Math.ceil((1 - f) * 4)) + ' min'; progress(f * 50); },
            onDone() { Object.assign(run, { phase: 'atRelay', waitEnd: Date.now() + R.waitMax * 60000 }); App.store.save(); show(); }
          });
        }

        else if (phase === 'atRelay') {
          map.removeRoute('approach');
          map.marker('car', 'car', p.pickup.pos, { angle: U.pointAt(p.ride, 0).angle });
          const exp = expected(line, time), n = run.boarded.filter(id => exp.some(e => e.id === id)).length;
          const all = n >= exp.length;
          set(ui.sheetCard(
            live('Au point de rendez-vous', 'Départ au plus tard à ' + leaveBy, R.waitMax + ':00', 'd’attente', 50, 'wait'),
            '<div class="rowx rowx--between" style="margin-bottom:12px">' + small('Tu attends ' + R.waitMax + ' min au maximum') + (all ? ui.chip('Tout le monde est à bord', 'ok', 'check') : ui.chip('Embarquement', 'accent')) + '</div>' + summary(line, time, n),
            all ? '<button class="btn" data-act="leave">Démarrer le trajet</button>'
              : '<button class="btn" data-go="d.scan" data-anim="up">' + icon('qr', 20) + 'Scanner un QR code ou une carte</button><button class="btn btn--soft" data-act="leave">Partir maintenant</button>'));
          const wait = ctx.$('#wait');
          const tick = () => {
            const left = Math.max(0, Math.round((run.waitEnd - Date.now()) / 1000));
            wait.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
          };
          tick();
          ctx.interval(tick, 1000);
          map.fit([p.pickup.pos, p.ride[1], p.approach[p.approach.length - 2]], pad(), true);
        }

        else if (phase === 'toUniv') {
          const from = U.clamp((Date.now() - run.t0) / RIDE_MS, 0, 1), at = U.pointAt(p.ride, from);
          App.serveur.envoyerPosition(line, at);
          map.removeRoute('approach');
          map.marker('car', 'car', at.pos, { angle: at.angle });
          const n = run.boarded.length;
          set(ui.sheetCard(
            live('Trajet en cours', 'Prochain arrêt : ' + esc(dropName), arriveAt, 'arrivée', 50 + from * 50),
            '<div class="rowx rowx--between">' + small('Direction ' + esc(p.drop.name)) + ui.chip(n + ' à bord', 'accent', 'users') + '</div>' +
            '<p class="small muted" style="margin-top:10px">Les proches des passagers qui partagent leur trajet te suivent en direct.</p>'));
          followCar();
          stop = map.animate('car', p.ride, RIDE_MS, {
            from,
            onTick(f) { progress(50 + f * 50); map.route('done', U.slicePath(p.ride, f), 'done'); },
            onDone() { run.phase = 'done'; App.setClock(U.toMin(time) + line.minutes + 1); App.store.save(); show(); }
          });
        }

        else {   // tournée terminée
          map.route('done', p.ride, 'done');
          map.marker('car', 'car', p.ride[p.ride.length - 1], { angle: U.pointAt(p.ride, 1).angle });
          const n = run.boarded.length, missed = expected(line, time).length - n;
          set(ui.sheetCard('<div class="center"><span class="row__icon row__icon--ok pop" style="width:56px;height:56px;border-radius:50%;margin:0 auto 10px">' + icon('check', 28) + '</span>' +
            '<h2 class="h1">Tournée terminée</h2><p class="muted" style="margin-top:6px">' + n + ' passager' + (n > 1 ? 's' : '') + ' déposé' + (n > 1 ? 's' : '') + ' à ' + esc(dropName) + ' à ' + arriveAt + '.</p>' +
            '<div class="rowx" style="justify-content:center;margin-top:12px;flex-wrap:wrap">' + ui.chip('À l’heure', 'ok', 'clock') + (missed > 0 ? ui.chip(missed + ' absence' + (missed > 1 ? 's' : '') + ' non signalée' + (missed > 1 ? 's' : ''), 'warn') : '') + '</div></div>',
            '', '<button class="btn" data-act="finish">Terminer</button>'));
          map.fit([p.drop.pos, p.ride[p.ride.length - 2]], pad(), true);
        }
      }

      ctx.on('start', () => {
        Object.assign(run, { phase: 'toRelay', t0: Date.now(), kind, time, boarded: [] });
        App.store.save();
        ui.toast('Les passagers sont prévenus de ton départ', 'bell');
        ctx.refresh();
      });
      ctx.on('leave', () => {
        const exp = expected(line, time), n = run.boarded.filter(id => exp.some(e => e.id === id)).length;
        const go = () => { Object.assign(run, { phase: 'toUniv', t0: Date.now() }); App.store.save(); show(); };
        if (n >= exp.length) return go();
        ui.confirm({
          icon: 'clock', tone: 'warn', title: 'Partir sans ' + (exp.length - n) + ' passager' + (exp.length - n > 1 ? 's' : '') + ' ?',
          text: 'Après ' + R.waitMax + ' min d’attente, tu peux partir. Les passagers qui ne sont pas montés auront une absence non signalée.',
          yes: 'Partir maintenant', no: 'Attendre encore', onYes: go
        });
      });
      ctx.on('finish', () => {
        Object.assign(run, { phase: 'idle', time: null, boarded: [] });
        App.store.save();
        ctx.refresh();
      });

      App.demo.onTripSkip = () => show();
      ctx.onLeave(() => { App.demo.onTripSkip = null; });

      show();
      if (run.phase === 'idle') requestAnimationFrame(() => map.fit(focus, pad()));
    }
  });

  /* Sous la liste des abonnés : les tickets jour réservés pour le même départ, demain */
  function ticketsHtml(line, time) {
    const list = L.ticketsFor(line.id, time), free = L.ticketSeats(line, time), now = L.ticketsFor(line.id, time, 'today');
    const pax = p => '<div class="pax"><div class="rowx">' + ui.avatar(p, 46) + '<div class="grow"><b>' + esc(p.prenom + ' ' + p.nom) + '</b>' +
      '<span class="small muted" style="display:block">' + esc(L.who(p)) + '</span>' +
      (L.boardOf(p, line) ? '<span class="pax__stop">' + icon('pin', 15) + 'En route : ' + esc(L.boardOf(p, line).name) + '</span>' : '') + '</div>' + ui.chip('Ticket jour', 'accent', 'ticket') + '</div></div>';
    // Les tickets pris le jour même : ils montent aujourd'hui, avec les abonnés
    return (now.length ? '<h2 class="section-title">Tickets jour d’aujourd’hui</h2>' + now.map(pax).join('') : '') +
      '<h2 class="section-title">Tickets jour pour demain, ' + esc(App.config.ticket.day) + '</h2>' +
      (list.length ? list.map(pax).join('')
        : '<p class="small muted">Aucun ticket jour sur ce départ pour l’instant.</p>') +
      ui.note(L.ticketOpen() ? 'Les passagers peuvent encore réserver ou annuler jusqu’à ' + App.config.ticket.closeAt + '. Il reste ' + free + ' place' + (free > 1 ? 's' : '') + ' pour les tickets : les abonnés passent toujours en premier.'
        : 'Les réservations sont fermées depuis ' + App.config.ticket.closeAt + ' : cette liste est définitive pour demain.', '', 'clock').replace('class="note', 'style="margin-top:10px" class="note');
  }

  /* ======================================================================
     PASSAGERS D'UN DÉPART
     ====================================================================== */
  App.screen('d.passengers', {
    live: true,
    render(ctx) {
      const dr = S().driver, run = dr.run, line = myLine();
      if (!line) return ui.head('Passagers') + '<div class="body"><div class="empty">' + icon('users', 40) + '<b>Aucun passager pour l’instant</b><span>Publie une ligne pour recevoir tes premiers abonnés.</span></div></div>' +
        '<div class="foot"><button class="btn" data-go="d.lines">Voir mes lignes</button></div>';
      const times = [line.aller].concat(line.retours);
      const time = ctx.params.time || (run.phase !== 'idle' && run.time) || L.nextRun(line).time;
      const live = run.phase === 'atRelay' && run.time === time;
      const list = L.passengers(line, time);
      const exp = list.filter(p => p.presence !== 'absent').length;
      const max = App.config.rules.absencesWarning;

      return ui.head('Passagers') +
        '<div class="body"><div class="pills pills--scroll" id="times">' + times.map(t => '<button class="pill" data-act="time" data-t="' + t + '" aria-pressed="' + (t === time) + '">' + (t === line.aller ? 'Aller ' : 'Retour ') + t + '</button>').join('') + '</div>' +
        '<div class="rowx rowx--between" style="margin:16px 0 4px"><b style="font-size:17px">' + exp + ' attendu' + (exp > 1 ? 's' : '') + ' sur ' + list.length + ' abonné' + (list.length > 1 ? 's' : '') + '</b>' +
        '<span class="small muted">' + L.seatsLeft(line) + ' place' + (L.seatsLeft(line) > 1 ? 's' : '') + ' libre' + (L.seatsLeft(line) > 1 ? 's' : '') + '</span></div>' +
        list.map(p => {
          const on = run.boarded.includes(p.id) && (live || run.time === time);
          const warn = p.absences >= max;
          return '<div class="pax"><div class="rowx">' + ui.avatar(p, 46) + '<div class="grow"><b>' + esc(p.prenom + ' ' + p.nom) + '</b>' +
            '<span class="small muted" style="display:block">' + esc(L.who(p)) + '</span>' +
            (L.boardOf(p, line) ? '<span class="pax__stop">' + icon('pin', 15) + 'En route : ' + esc(L.boardOf(p, line).name) + '</span>' : '') + '</div>' + ui.presence(on ? 'boarded' : p.presence) + '</div>' +
            (warn ? '<div class="pax__warn">' + icon('alert', 18) + '<span class="grow">' + p.absences + ' absences non signalées ce mois</span>' +
              '<button class="btn btn--s btn--soft" data-act="release" data-id="' + p.id + '">Libérer la place</button></div>' : '') + '</div>';
        }).join('') + ticketsHtml(line, time) + '</div>' +
        (live ? '<div class="foot"><button class="btn" data-go="d.scan" data-anim="up">' + icon('qr', 20) + 'Scanner un QR code ou une carte</button></div>' : '');
    },
    mount(ctx) {
      ctx.on('time', btn => App.router.go('d.passengers', { time: btn.dataset.t }, { replace: true, anim: 'none' }));
      ctx.on('release', btn => {
        const p = L.student(btn.dataset.id);
        ui.confirm({
          icon: 'alert', tone: 'warn', title: 'Libérer la place de ' + p.prenom + ' ?',
          text: p.prenom + ' a eu ' + p.absences + ' absences non signalées ce mois-ci et a déjà reçu un avertissement. Sa place redevient disponible pour un autre passager.',
          yes: 'Libérer la place', danger: true,
          onYes() { S().released.push(p.id); App.store.save(); ui.toast('Place libérée'); ctx.refresh(); }
        });
      });
    }
  });

  /* ======================================================================
     SCAN À LA MONTÉE
     Deux façons de valider un passager : le QR code de son téléphone, ou sa
     carte physique (NFC sans contact, ou QR code imprimé). La carte sert
     surtout quand le téléphone du passager n'a plus de batterie.
     Le bouton « Essayer une carte refusée » montre les deux refus possibles :
     un abonnement expiré, puis une carte inconnue (passagers inventés).
     Pendant la lecture, on voit la carte physique du passager (dessinée par
     App.cards) : son recto qui s'approche en NFC, son verso avec le QR code
     dans le cadre en mode QR code.
     ====================================================================== */
  App.screen('d.scan', {
    cls: 'screen--scan',
    render(ctx) {
      const nfc = ctx.params.mode === 'nfc';
      return '<div class="scan__top"><button class="iconbtn iconbtn--flat" data-back aria-label="Fermer">' + icon('close', 24) + '</button><b>Valider un passager</b><span style="width:44px"></span></div>' +
        '<div class="scan__modes" role="tablist"><button role="tab" data-act="mode" data-m="qr" aria-selected="' + !nfc + '">' + icon('qr', 18) + 'QR code</button>' +
        '<button role="tab" data-act="mode" data-m="nfc" aria-selected="' + nfc + '">' + icon('nfc', 18) + 'Carte NFC</button></div>' +
        '<button class="scan__try" data-act="refuse">Essayer une carte refusée</button>' +
        (App.serveur.actif && myLine() && myLine().serverId ? (App.serveur.peutScanner() ? '<button class="scan__try" data-act="camera">Scanner avec la caméra</button>' : '') + '<button class="scan__try" data-act="type">Saisir le code du passager</button>' : '') +
        '<div class="scan__view">' + (nfc ? '<div class="scan__nfc"><i></i><i></i><i></i>' + icon('nfc', 54) + '<div class="scan__card" id="pcard"></div></div>' : '<div class="scan__frame"><div class="scan__card" id="pcard"></div><i class="scan__line"></i></div>') +
        '<p class="scan__hint" id="hint"></p></div>' +
        '<div class="scan__result" id="result"></div>';
    },
    mount(ctx) {
      const run = S().driver.run, line = myLine(), nfc = ctx.params.mode === 'nfc';
      if (!line) { ctx.timeout(() => App.back(), 0); return; }
      const time = run.time || L.nextRun(line).time;
      const queue = () => expected(line, time).filter(p => !run.boarded.includes(p.id));
      const target = nfc ? '.scan__nfc' : '.scan__frame';
      const waiting = nfc ? 'Approche la carte du passager du téléphone' : 'Vise le QR code du passager (téléphone ou carte)';
      ctx.on('mode', btn => App.router.go('d.scan', { mode: btn.dataset.m }, { replace: true, anim: 'none' }));

      let turn = 0, refusals = 0, shown = 0;            // turn : une lecture lancée annule la précédente
      /* La carte physique présentée au chauffeur. Sans passager (carte inconnue) : une carte vierge. */
      const MODELS = nfc ? ['nfc-soleil', 'nfc-nuit', 'nfc-clair'] : ['qr-soleil', 'qr-nuit', 'qr-clair'];
      function present(p) {
        const el = ctx.$('#pcard');
        el.classList.remove('is-in');
        el.innerHTML = p ? App.cards.svg(MODELS[shown++ % 3], nfc ? 'recto' : 'verso', App.cards.holder(p, 'student')) : '<span class="scan__blank"></span>';
        ctx.timeout(() => el.classList.add('is-in'), 150);
      }
      const buttons = () => { const left = queue().length; return '<div class="rowx" style="margin-top:16px"><button class="btn btn--soft" data-back>Terminer</button>' + (left ? '<button class="btn" data-act="next">Suivant (' + left + ')</button>' : '') + '</div>'; };

      /* Une carte refusée : le passager ne monte pas avec cette carte, et il n'est pas compté à bord */
      function refuse() {
        const my = ++turn, expired = refusals++ % 2 === 0, what = nfc ? 'Carte' : 'QR code';
        ctx.$('#result').classList.remove('is-open');
        ctx.$(target).classList.remove('is-found', 'is-refused');
        ctx.$('#hint').textContent = waiting;
        present(expired ? { id: 'x1', prenom: 'Koffi', nom: 'Assi', univ: 'ufhb' } : null);
        ctx.timeout(() => {
          if (my !== turn) return;
          ctx.$(target).classList.add('is-refused');
          ctx.$('#hint').textContent = what + (nfc ? ' refusée' : ' refusé');
          const who = { id: 'x1', prenom: 'Koffi', nom: 'Assi' };
          ctx.$('#result').innerHTML = (expired
            ? '<div class="rowx">' + ui.avatar(who, 56) + '<div class="grow" style="min-width:0"><b style="font-size:18px">Koffi Assi</b><span class="small muted" style="display:block">Abonnement terminé le 30 novembre</span></div>' + ui.chip('Abonnement expiré', 'danger', 'alert') + '</div>' +
              '<p class="small muted" style="margin-top:12px">Il ne monte pas avec cette carte. Il peut se réabonner ou prendre un ticket jour dans l’application.</p>'
            : '<div class="rowx"><span class="row__icon row__icon--danger" style="width:56px;height:56px;border-radius:50%;flex:none">' + icon('alert', 28) + '</span><div class="grow" style="min-width:0"><b style="font-size:18px">' + what + ' inconnu' + (nfc ? 'e' : '') + '</b><span class="small muted" style="display:block">Lié' + (nfc ? 'e' : '') + ' à aucun compte ' + esc(App.config.name || 'Taama') + '</span></div>' + ui.chip('Refusé', 'danger', 'alert') + '</div>' +
              '<p class="small muted" style="margin-top:12px">Ne fais pas monter ce passager avec cette carte. Demande-lui d’ouvrir son QR code dans l’application.</p>') + buttons();
          ctx.$('#result').classList.add('is-open');
        }, 1700);
      }
      ctx.on('refuse', refuse);

      /* Avec le vrai serveur : le code du passager (lu par la caméra ou tapé) est vérifié par le serveur, qui répond */
      function valider(code, fermer) {
        const my = ++turn;
        const show = (ok, who, title, sub, chip) => {
          if (my !== turn) return;
          fermer();
          ctx.$('#pcard').classList.remove('is-in');
          ctx.$(target).classList.remove('is-found', 'is-refused');
          ctx.$(target).classList.add(ok ? 'is-found' : 'is-refused');
          ctx.$('#hint').textContent = ok ? 'Code reconnu' : 'Code refusé';
          ctx.$('#result').innerHTML = '<div class="rowx">' + (who ? ui.avatar(who, 56) : '<span class="row__icon row__icon--danger" style="width:56px;height:56px;border-radius:50%;flex:none">' + icon('alert', 28) + '</span>') +
            '<div class="grow" style="min-width:0"><b style="font-size:18px">' + esc(title) + '</b><span class="small muted" style="display:block">' + esc(sub) + '</span></div>' + (chip ? ui.chip(chip, ok ? 'ok' : 'danger', ok ? 'check' : 'alert') : '') + '</div>' + buttons();
          ctx.$('#result').classList.add('is-open');
        };
        App.api.board(line, time, code).then(r => {
          const p = r.passager, known = L.passengers(line, time).concat(L.ticketsFor(line.id, time, 'today')).find(x => x.prenom === p.prenom && x.nom === p.nom);
          if (known && !run.boarded.includes(known.id)) { run.boarded.push(known.id); App.store.save(); }
          show(true, known || { id: 'srv', prenom: p.prenom || 'Passager', nom: p.nom || '' }, (p.prenom || 'Passager') + ' ' + (p.nom || ''), 'Départ de ' + time, r.titre === 'ticket' ? 'Ticket jour valide' : 'Abonnement valide');
        }).catch(e => show(false, null, e.message, 'Ce passager ne monte pas avec ce code.', ''));
      }

      /* La caméra : on regarde l'image 4 fois par seconde jusqu'à trouver un QR code Taama */
      ctx.on('camera', () => {
        const m = ui.modal('<div class="stack center"><h2 class="h2">Vise le QR code du passager</h2>' +
          '<video id="cam" playsinline autoplay muted style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:16px;background:#000"></video>' +
          '<p class="muted small" id="cam-state">Ouverture de la caméra…</p></div>');
        let flux = null, veille = null, fini = false;
        const arreter = () => { fini = true; clearInterval(veille); if (flux) flux.getTracks().forEach(t => t.stop()); };
        const fermer = () => { arreter(); m.close(); };
        ctx.onLeave(arreter);
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(s => {
          flux = s;
          if (fini || m.closed) return arreter();
          const video = m.$('#cam'), lecteur = new BarcodeDetector({ formats: ['qr_code'] });
          video.srcObject = s;
          m.$('#cam-state').textContent = 'Place le QR code dans l’image.';
          veille = setInterval(() => {
            if (m.closed) return arreter();
            if (video.readyState < 2) return;
            lecteur.detect(video).then(vus => {
              if (fini || !vus.length) return;
              const code = App.serveur.codeLu(vus[0].rawValue);
              if (!code) { m.$('#cam-state').textContent = 'Ce n’est pas un QR code Taama.'; return; }
              arreter();
              m.$('#cam-state').textContent = 'Code lu, vérification…';
              valider(code, fermer);
            }).catch(() => {});
          }, 250);
        }).catch(() => { fermer(); ui.toast('Caméra indisponible : tape le code du passager', 'alert'); });
      });

      ctx.on('type', () => {
        const m = ui.modal('<div class="stack"><h2 class="h2">Code du passager</h2><p class="muted small">Les 6 caractères affichés sous son QR code.</p>' +
          '<input class="input" id="board-input" autocomplete="off" autocapitalize="characters" maxlength="7" placeholder="ABC 234" style="text-align:center;font-size:22px;letter-spacing:4px">' +
          '<button class="btn" id="board-ok">Valider</button></div>');
        m.$('#board-input').focus();
        const send = () => {
          const code = m.$('#board-input').value.trim();
          if (code.replace(/[^a-z0-9]/gi, '').length < 6) return ui.toast('Le code a 6 caractères', 'alert');
          m.$('#board-ok').disabled = true;
          valider(code, () => m.close());
        };
        m.$('#board-ok').addEventListener('click', send);
        m.$('#board-input').addEventListener('keydown', ev => { if (ev.key === 'Enter') send(); });
      });

      function scan() {
        const next = queue()[0], my = ++turn;
        ctx.$('#result').classList.remove('is-open');
        ctx.$(target).classList.remove('is-found', 'is-refused');
        if (!next) {
          ctx.$('#pcard').classList.remove('is-in');
          ctx.$('#hint').textContent = '';
          ctx.$('#result').innerHTML = '<div class="center stack"><span class="row__icon row__icon--ok" style="width:56px;height:56px;border-radius:50%;margin:0 auto">' + icon('check', 28) + '</span>' +
            '<h2 class="h2">Tout le monde est à bord</h2><button class="btn" data-back>Retour à la tournée</button></div>';
          ctx.$('#result').classList.add('is-open');
          return;
        }
        ctx.$('#hint').textContent = waiting;
        present(next);
        ctx.timeout(() => {
          if (my !== turn) return;
          run.boarded.push(next.id);
          App.store.save();
          ctx.$(target).classList.add('is-found');
          ctx.$('#hint').textContent = nfc ? 'Carte reconnue' : 'QR code reconnu';
          const left = queue().length;
          ctx.$('#result').innerHTML = '<div class="rowx">' + ui.avatar(next, 56) + '<div class="grow" style="min-width:0"><b style="font-size:18px">' + esc(next.prenom + ' ' + next.nom) + '</b>' +
            '<span class="small muted" style="display:block">' + esc(L.who(next)) + '</span></div>' + ui.chip('Abonnement valide', 'ok', 'check') + '</div>' +
            '<div class="rowx" style="margin-top:16px"><button class="btn btn--soft" data-back>Terminer</button>' +
            (left ? '<button class="btn" data-act="next">Suivant (' + left + ')</button>' : '<button class="btn" data-back>Tout le monde est à bord</button>') + '</div>';
          ctx.$('#result').classList.add('is-open');
        }, 1700);
      }
      ctx.on('next', scan);
      scan();
    }
  });
})();
