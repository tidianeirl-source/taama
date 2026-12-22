/* ==========================================================================
   ÉTUDIANT : ACCUEIL ET TRAJET EN DIRECT
   - s.home   la carte avec le panneau « Prochain départ »
   - s.track  le suivi du minicar (approche, embarquement, trajet, arrivée)
   - s.qr     le QR code personnel
   - s.driver la fiche du chauffeur
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  const APPROACH_MS = App.config.sim.approach;   // durée (simulée) de l'arrivée du minicar au point relais
  const RIDE_MS = App.config.sim.ride;           // durée (simulée) du trajet jusqu'à l'université

  const sheetShell = ui.sheetShell;
  const small = t => '<span class="small" style="font-weight:700;color:var(--ink-2)">' + t + '</span>';

  function inTime(min) {
    if (min <= 0) return 'maintenant';
    return 'dans ' + U.duration(min);
  }

  /* Points du trajet selon le sens : aller (relais → université) ou retour */
  function plan(line, kind, st) {
    const relay = L.relay(line.relayId), univ = L.univ(line.univId);
    const back = line.route.slice().reverse();
    const b = L.board(line);
    if (b) {
      /* Je monte en route : le minicar part du point relais et arrive à mon arrêt (approach), puis je roule jusqu'à
         la destination (ride). Au retour, il me dépose à ce même arrêt.
         startOff : minutes entre le départ du minicar et ma montée ; rideMin : la durée de mon trajet. */
      const stop = { id: 'stop', name: b.name, pos: b.pos, stop: true }, rideMin = Math.max(3, line.minutes - b.offset);
      if (kind === 'aller') return { approach: U.tailPath(U.slicePath(line.route, b.at), 2500), ride: U.slicePath(back, 1 - b.at).reverse(), pickup: stop, drop: univ, me: [b.pos[0] + 12, b.pos[1] + 14], walk: null, startOff: b.offset, rideMin };
      return { approach: U.tailPath(line.route, 1500), ride: U.slicePath(back, 1 - b.at), pickup: univ, drop: stop, me: [univ.pos[0] + 14, univ.pos[1] + 16], walk: null, startOff: 0, rideMin };
    }
    if (kind === 'aller') return { approach: line.approach, ride: line.route, pickup: relay, drop: univ, me: st.home, walk: L.walkTo(relay).path, startOff: 0, rideMin: line.minutes };
    return { approach: U.tailPath(line.route, 1500), ride: back, pickup: univ, drop: relay, me: [univ.pos[0] + 14, univ.pos[1] + 16], walk: null, startOff: 0, rideMin: line.minutes };
  }

  /* Les trois étapes de la frise : le minicar, le point de montée, l'arrivée */
  function stops(p, time, minutes, where) {
    return [{ name: 'Minicar', time: where }, { name: p.pickup.short || p.pickup.name, time: time }, { name: p.drop.short || p.drop.name, time: U.fromMin(U.toMin(time) + minutes) }];
  }

  /* ======================================================================
     ACCUEIL
     ====================================================================== */
  App.screen('s.home', {
    cls: 'screen--map has-tabs',
    live: true,
    render() {
      const st = S().student;
      const unread = S().notifs.student.some(n => n.unread);
      const banner = ui.verifBanner();
      return '<div id="map"></div>' +
        '<div class="map-top"><button class="iconbtn" data-act="menu" aria-label="Menu">' + icon('menu') + '</button>' +
        (banner || '<span class="map-top__pill">' + icon('pin', 18) + '<span>' + esc(st.quartier) + '</span></span><span class="map-top__spacer"></span>') +
        '<button class="iconbtn" data-go="notifs" aria-label="Notifications">' + icon('bell') + (unread ? '<i class="dot"></i>' : '') + '</button></div>' +
        sheetShell + ui.mapTabs('student');
    },

    mount(ctx) {
      const st = S().student;
      const line = st.sub ? L.line(st.sub.lineId) : null;
      let sheet = null, focus;
      const recenter = anim => map.fit(focus, { bottom: (sheet ? sheet.visible() : 300) + 24, left: 74, right: 84 }, anim);
      const map = App.Map(ctx.$('#map'), {
        lineId: line ? line.id : null,
        network: !line,                       // sans abonnement : on montre toutes les lignes en couleur
        onLocate: () => recenter(true),
        onPick(what) {                        // toucher un minicar ou un point relais sur la carte
          if (what.type === 'car' && what.line) { if (line && what.line.id === line.id) sheet.expand(); else App.go('s.line', { id: what.line.id }); }
          else if (what.type === 'relay') App.go('s.lines');
        }
      });
      ctx.onLeave(map.destroy);
      sheet = ui.sheet(ctx.$('#sheet'));

      /* --- La carte --- */
      map.places(line ? line.relayId : null, !line);
      map.marker('me', 'me', st.home);
      if (line) {
        const p = plan(line, 'aller', st);
        map.route('line', line.route, 'line');
        map.marker('car', 'car', line.approach[0], { angle: U.pointAt(line.approach, 0).angle });
        if (p.walk) {
          map.route('walk', p.walk, 'walk');
          focus = p.walk.concat([p.pickup.pos]);      // la maison, le chemin à pied, le point relais : on reste près du sol, en relief
        } else {                                      // je monte en route : on montre mon arrêt
          map.marker('stop', 'relay', p.pickup.pos, { active: true, label: p.pickup.name });
          focus = [p.pickup.pos, [p.pickup.pos[0] - 160, p.pickup.pos[1] - 90], [p.pickup.pos[0] + 150, p.pickup.pos[1] + 80]];
        }
      } else {
        focus = [st.home, [st.home[0] - 120, st.home[1] - 60], [st.home[0] + 100, st.home[1] + 50]];   // le quartier autour de la maison
      }

      /* --- Le panneau --- */
      function paint() {
        ctx.$('#sheet-content').innerHTML = line ? departureHtml() : searchHtml();
        sheet.update();
      }

      function searchHtml() {
        const near = App.data.relays.map(r => ({ r, w: L.walkTo(r) })).sort((a, b) => a.w.km - b.w.km).slice(0, 3);     // les 3 points relais les plus proches
        const n = S().lines.filter(l => l.status === 'published').length;
        return ui.sheetCard(
          '<h2 class="h2">Trouve ta ligne</h2><p class="muted" style="margin-top:2px">' + n + ' lignes roulent en ce moment. Touche un minicar pour voir sa ligne.</p>',
          small(near.length + ' points relais près de ' + esc(st.quartier)) +
          near.map(({ r, w }) => {
            const k = S().lines.filter(l => l.relayId === r.id && l.status === 'published').length;
            return ui.row({ icon: 'pin', title: esc(r.name), sub: esc(r.repere) + ', ' + w.text, right: k ? k + ' ligne' + (k > 1 ? 's' : '') : 'Bientôt', attrs: 'data-go="s.lines"' });
          }).join(''),
          (L.myTicket() ? '<button class="btn" data-go="s.tickets">' + icon('ticket', 20) + (L.myTicket().day === 'today' ? 'Mon ticket jour d’aujourd’hui' : 'Mon ticket jour de demain') + '</button><button class="btn btn--soft" data-go="s.lines">Voir les lignes près de moi</button>'
            : '<button class="btn" data-go="s.lines">Voir les lignes près de moi</button>'));
      }

      function departureHtml() {
        const dep = L.nextDeparture();
        const kind = dep.kind, presence = st.presence[kind];
        const driver = L.driver(line.driverId);
        const expected = presence === 'confirmed' || (presence === 'default' && kind === 'aller');
        const late = st.trip.lateMin;
        const p = plan(line, kind, st);
        const R = App.config.rules;

        const chip = presence === 'confirmed' ? ui.chip('Présence confirmée', 'ok', 'check')
          : presence === 'absent' ? ui.chip('Absence signalée', 'danger')
            : kind === 'aller' ? ui.chip('Présent par défaut') : ui.chip('À confirmer', 'warn');

        let cta;
        if (presence === 'absent') {
          cta = ui.note('Ton chauffeur est prévenu : il ne t’attendra pas pour ce départ.', '', 'info') +
            (dep.canConfirm ? '<button class="btn btn--soft" data-act="confirm">Finalement, je viens</button>' : '');
        } else if (presence === 'confirmed' || !dep.canConfirm) {
          cta = (expected ? '<button class="btn" data-go="s.track">' + icon('route', 20) + 'Suivre mon minicar</button>'
            : ui.note('La confirmation est fermée ' + R.confirmBefore + ' min avant le départ. Tu peux prendre le ramassage suivant.', 'warn', 'clock')) +
            (dep.canConfirm ? '<button class="btn btn--text" data-act="absent">Finalement, je ne viens pas</button>' : '');
        } else {
          cta = '<button class="btn" data-act="confirm">Je serai là</button>' +
            '<button class="btn btn--text" data-act="absent">Je ne viens pas ' + (dep.tomorrow ? 'demain' : 'aujourd’hui') + '</button>';
        }

        // L'autre départ de la journée (le retour proposé par l'emploi du temps)
        const day = st.schedule.lun;
        const ret = day.on ? L.proposeReturn(line, day.end) : null;
        const other = kind === 'aller' && ret
          ? ui.row({ icon: 'swap', title: 'Retour à ' + ret, sub: 'Proposé car tu finis à ' + day.end.replace(':', ' h '), right: ui.chip('À confirmer', 'warn'), attrs: 'data-go="s.schedule"', chevron: false }) : '';

        const now = App.live.status();          // un trajet est déjà en cours : le résumé le suit en direct
        if (now) cta = '<button class="btn" data-go="s.track">' + icon('route', 20) + 'Suivre mon minicar</button>';
        const sum = now ? ui.liveCard({ line, title: esc(now.title), sub: 'Prochain arrêt : ' + esc(now.next), eta: esc(now.eta), etaId: 'eta', etaSub: 'en direct', stops: now.stops, progress: now.progress }) : ui.liveCard({
          line, title: esc(p.drop.short ? p.drop.short + ', ' + p.drop.commune : p.drop.name), sub: 'Prochain arrêt : ' + esc(p.pickup.short || p.pickup.name),
          eta: U.fromMin(U.toMin(dep.time) + (late || 0) + p.startOff), etaSub: (dep.tomorrow ? 'demain' : U.duration(Math.max(0, dep.inMin + (late || 0) + p.startOff))),
          stops: stops(p, U.fromMin(U.toMin(dep.time) + (late || 0) + p.startOff), p.rideMin, 'au dépôt'), progress: 0
        });

        // La consigne du moment : la règle qui compte maintenant (toutes les consignes : écran « rules »)
        const here = now && (st.trip.phase === 'arrived' || now.eta === 'Là');
        const rule = now ? (here ? 'Montre ton QR code au chauffeur pour monter.'
            : st.trip.phase === 'approach' ? 'Sois ' + (p.pickup.stop ? 'à ton arrêt' : 'au point relais') + ' avant le minicar : il attend ' + R.waitMax + ' min, pas plus.' : '')
          : presence === 'absent' ? 'Une absence signalée à temps ne compte pas.'
            : dep.canConfirm && presence !== 'confirmed' ? 'Confirme ta présence avant ' + dep.deadline + '.'
              : expected ? 'Le minicar attend ' + R.waitMax + ' min ' + (p.pickup.stop ? 'à ton arrêt' : 'au point relais') + ', puis il part.' : '';

        const more = '<div class="rowx rowx--between">' + small('Prochain départ' + (dep.tomorrow ? ', demain' : '') + (kind === 'retour' ? ', retour' : '')) + chip + '</div>' +
          (late >= App.config.rules.lateNotice ? ui.note('<strong>Ton minicar a ' + late + ' min de retard.</strong> Nouveau départ prévu à ' + U.fromMin(U.toMin(dep.time) + late) + '.', 'warn', 'clock').replace('class="note', 'style="margin-top:12px" class="note') : '') +
          '<p class="small muted" style="margin-top:10px">' + (kind === 'aller' ? (p.pickup.stop ? 'Tu montes en route, à l’arrêt ' + esc(p.pickup.name) + '.' : 'Le point relais est à ' + st.walkMin + ' min à pied de chez toi.') : 'Le minicar t’attend devant l’entrée principale.' + (p.drop.stop ? ' Il te dépose à l’arrêt ' + esc(p.drop.name) + '.' : '')) + '</p>' +
          '<div style="margin-top:14px">' + ui.driverCard(driver, 'data-go="s.driver" data-id="' + driver.id + '"') + '</div>' +
          '<div class="quick">' +
          '<button data-go="s.qr">' + icon('qr') + '<span>QR code</span></button>' +
          '<button data-go="s.schedule">' + icon('calendar') + '<span>Emploi du temps</span></button>' +
          '<button data-go="chat">' + icon('chat') + '<span>Message</span></button>' +
          '<button data-act="lock">' + icon('lock') + '<span>Écran verrouillé</span></button></div>' +
          other +
          (st.share ? '' : '<button class="banner" data-act="share" style="margin-top:14px"><span class="grow"><b>Partage ton trajet avec un proche</b>' +
            '<span class="banner__text">Il suit ton minicar en direct sur la carte.</span><span class="banner__cta">Configurer</span></span>' + App.art.illus('securite') + '</button>');
        return ui.sheetCard(sum, more, cta, rule);
      }

      /* --- Les actions --- */
      ctx.on('menu', () => ui.drawer());
      ctx.on('lock', () => App.live.lock());
      ctx.on('share', () => App.ui.shareTrip(paint));
      ctx.on('confirm', () => {
        const dep = L.nextDeparture();
        App.api.setPresence(L.line(st.sub.lineId), dep.time, 'confirmé').then(() => {          // avec le vrai serveur : le chauffeur la voit
          st.presence[dep.kind] = 'confirmed';
          App.store.save();
          ui.toast('Présence confirmée pour ' + dep.time);
          paint();
        }).catch(e => ui.toast(e.message, 'alert'));
      });
      ctx.on('absent', () => {
        const dep = L.nextDeparture();
        ui.confirm({
          title: 'Signaler ton absence ?', icon: 'calendar',
          text: 'Ton chauffeur est prévenu pour le départ de ' + dep.time + '. Une absence signalée à temps ne compte pas dans tes ' + App.config.rules.absencesWarning + ' absences du mois.',
          yes: 'Je ne viens pas', no: 'Annuler',
          onYes() {
            App.api.setPresence(L.line(st.sub.lineId), dep.time, 'absent').then(() => { st.presence[dep.kind] = 'absent'; App.store.save(); ui.toast('Absence signalée'); paint(); })
              .catch(e => ui.toast(e.message, 'alert'));
          }
        });
      });

      /* Un trajet est en cours (on est revenu du suivi) : le minicar continue d'avancer ici aussi.
         « step » change quand le trajet change d'étape : on relance alors le minicar au bon endroit. */
      let stopCar = null, step = null, title = null;
      function sync() {
        const now = App.live.status(), trip = st.trip;
        const newStep = now ? trip.phase + trip.t0 : '', newTitle = now ? now.title : '';
        if (newTitle !== title) { title = newTitle; paint(); }
        if (newStep !== step) {
          step = newStep;
          if (stopCar) stopCar();
          stopCar = null;
          if (now) {
            const p = plan(line, trip.kind, st), sim = App.config.sim;
            const done = ms => U.clamp((Date.now() - trip.t0) / ms, 0, 1);
            if (trip.phase === 'approach') stopCar = map.animate('car', p.approach, sim.approach, { from: done(sim.approach) });
            else if (trip.phase === 'onboard') stopCar = map.animate('car', p.ride, sim.ride, { from: done(sim.ride) });
            else map.marker('car', 'car', p.pickup.pos, { angle: U.pointAt(p.ride, 0).angle });
          } else if (line) {
            map.marker('car', 'car', line.approach[0], { angle: U.pointAt(line.approach, 0).angle });   // de retour au dépôt
          }
        }
        if (!now) return;
        const eta = ctx.$('#eta');
        if (eta) eta.textContent = now.eta;
        ui.liveProgress(ctx.$('#sheet'), now.progress);
      }
      ctx.interval(sync, 400);
      ctx.onLeave(() => { if (stopCar) stopCar(); });

      sync();
      requestAnimationFrame(() => recenter(false));
    }
  });

  /* ======================================================================
     SUIVI DU MINICAR
     ====================================================================== */
  App.screen('s.track', {
    cls: 'screen--map',
    render() {
      return '<div id="map"></div>' +
        '<div class="map-top"><button class="iconbtn" data-back aria-label="Retour">' + icon('back', 24) + '</button><span class="map-top__spacer"></span>' +
        '<button class="iconbtn" data-act="share" aria-label="Partager mon trajet">' + icon('share') + '</button>' +
        '<button class="iconbtn iconbtn--danger" data-act="sos" aria-label="Urgence">' + icon('sos') + '</button></div>' + sheetShell;
    },

    mount(ctx) {
      const st = S().student;
      if (!st.sub) { ctx.timeout(() => App.go('s.home', {}, { root: true }), 0); return; }
      const line = L.line(st.sub.lineId), driver = L.driver(line.driverId);
      const trip = st.trip;
      if (trip.phase === 'idle' || trip.phase === 'done' || !trip.time) {   // nouveau trajet
        const dep = L.nextDeparture();
        Object.assign(trip, { phase: 'approach', t0: Date.now(), kind: dep.kind, time: dep.time });
        App.store.save();
      }
      const p = plan(line, trip.kind, st);
      const late = trip.lateMin || 0;
      const depMin = U.toMin(trip.time) + late + p.startOff;       // l'heure où je monte (plus tard que le départ si je monte en route)
      const arriveAt = U.fromMin(depMin + p.rideMin);
      const pickupName = p.pickup.short || p.pickup.name, dropName = p.drop.short || p.drop.name;

      let sheet = null;
      const pad = () => ({ bottom: (sheet ? sheet.visible() : 300) + 20 });
      const followCar = () => map.follow('car', { pad: pad() });
      const map = App.Map(ctx.$('#map'), { lineId: line.id, onLocate: () => { if (trip.phase === 'approach' || trip.phase === 'onboard') followCar(); else run(); } });
      ctx.onLeave(map.destroy);
      sheet = ui.sheet(ctx.$('#sheet'));
      map.marker(p.pickup.id, p.pickup.pos.length && p.pickup.short ? 'univ' : 'relay', p.pickup.pos, { active: true, label: pickupName });
      map.marker(p.drop.id, p.drop.short ? 'univ' : 'relay', p.drop.pos, { active: true, label: dropName });
      map.route('ride', p.ride, '');
      let stop = null;
      ctx.onLeave(() => { if (stop) stop(); });

      const set = html => { ctx.$('#sheet-content').innerHTML = html; sheet.update(); };
      const progress = pct => ui.liveProgress(ctx.$('#sheet'), pct);
      const contact = '<div class="rowx" style="margin-top:14px"><div class="grow" style="min-width:0">' + ui.driverCard(driver, 'data-go="s.driver" data-id="' + driver.id + '"', { compact: true }) + '</div>' +
        '<button class="iconbtn iconbtn--soft" data-go="chat" aria-label="Envoyer un message">' + icon('chat') + '</button>' +
        '<button class="iconbtn iconbtn--soft" data-go="call" aria-label="Appeler via l’application">' + icon('phone') + '</button></div>';
      const lateNote = late >= App.config.rules.lateNotice
        ? ui.note('<strong>' + late + ' min de retard.</strong> ' + (late >= App.config.rules.lateFlag ? 'Ce trajet sera noté « retard » et comptera dans la note du chauffeur.' : 'Ton chauffeur a prévenu tous les passagers.'), 'warn', 'clock').replace('class="note', 'style="margin-top:12px" class="note') : '';
      const shareChip = () => st.share ? '<div style="margin-top:12px">' + ui.chip('Trajet partagé avec ' + st.contact.name, 'info', 'share') + '</div>' : '';
      const lockBtn = '<button class="btn btn--soft" data-act="lock" style="margin-top:14px">' + icon('lock', 20) + 'Suivre sur l’écran verrouillé</button>';
      const next = '<div style="margin-top:16px">' + small('Arrêts suivants') + '<div style="margin-top:8px">' + ui.itin(line, trip.time) + '</div></div>';
      const live = (title, sub, eta, etaSub, pct, where) => ui.liveCard({ line, title, sub, eta, etaSub, etaId: 'eta', stops: stops(p, U.fromMin(depMin), p.rideMin, where), progress: pct });

      function run() {
        if (stop) stop();
        const phase = trip.phase;

        if (phase === 'approach') {
          const from = U.clamp((Date.now() - trip.t0) / APPROACH_MS, 0, 1), at = App.serveur.positionRecue(line) || U.pointAt(p.approach, from);          // la position du chauffeur si le serveur l'envoie, sinon la simulation
          if (p.walk) map.route('walk', p.walk, 'walk');
          map.marker('me', 'me', p.me);
          map.route('approach', p.approach, 'soft');
          map.marker('car', 'car', at.pos, { angle: at.angle });
          set(ui.sheetCard(
            live('Ton minicar arrive', 'Prochain arrêt : ' + esc(pickupName), '6 min', 'à ' + U.fromMin(depMin - 2), from * 50, 'en route'),
            '<div class="rowx rowx--between">' + small('Rendez-vous à ' + esc(pickupName)) + ui.chip('En route', 'accent') + '</div>' + lateNote + contact + shareChip() +
            (p.walk ? '<p class="small muted" style="margin-top:12px">Tu es à ' + st.walkMin + ' min à pied du point relais.</p>' : '') + lockBtn + next,
            '<button class="btn" data-go="s.qr">' + icon('qr', 20) + 'Préparer mon QR code</button>'));
          followCar();
          const eta = ctx.$('#eta');
          stop = map.animate('car', p.approach, APPROACH_MS, {
            from,
            onTick(f) { eta.textContent = Math.max(1, Math.ceil((1 - f) * 6)) + ' min'; progress(f * 50); },
            onDone() {
              trip.phase = 'arrived'; App.store.save();
              ui.push({ icon: 'bus', title: 'Ton minicar est arrivé', body: 'Il attend à ' + pickupName + ' jusqu’à ' + U.fromMin(depMin + App.config.rules.waitMax) + '.' });
              run();
            }
          });
        }

        else if (phase === 'arrived') {
          map.removeRoute('approach');
          map.marker('me', 'me', p.me);
          map.marker('car', 'car', p.pickup.pos, { angle: U.pointAt(p.ride, 0).angle });
          set(ui.sheetCard(
            live('Ton minicar est là', 'Monte et montre ton QR code', U.fromMin(depMin + App.config.rules.waitMax), 'au plus tard', 50, 'arrivé'),
            '<div class="rowx rowx--between">' + small('Au point de rendez-vous') + ui.chip(p.pickup.stop ? 'À ton arrêt' : 'Au point relais', 'ok', 'check') + '</div>' +
            '<p class="muted" style="margin-top:10px">Le chauffeur attend au maximum ' + App.config.rules.waitMax + ' minutes.</p>' + contact + lockBtn,
            '<button class="btn" data-act="board">' + icon('qr', 20) + 'Montrer mon QR code</button>'));
          map.fit([p.me, p.pickup.pos, p.ride[1]], pad(), true);
        }

        else if (phase === 'onboard') {
          const from = U.clamp((Date.now() - trip.t0) / RIDE_MS, 0, 1), at = App.serveur.positionRecue(line) || U.pointAt(p.ride, from);
          map.removeRoute('approach').removeRoute('walk').removeMarker('me');
          map.marker('car', 'car', at.pos, { angle: at.angle });
          set(ui.sheetCard(
            live('En route vers ' + esc(dropName), 'Prochain arrêt : ' + esc(dropName), arriveAt, 'arrivée', 50 + from * 50, 'tu es à bord'),
            '<div class="rowx rowx--between">' + small('Direction ' + esc(p.drop.name)) + ui.chip('À bord', 'accent', 'check') + '</div>' + lateNote + contact + shareChip() + lockBtn,
            '<button class="btn btn--soft" data-act="share">' + icon('share', 20) + (st.share ? 'Partage du trajet activé' : 'Partager mon trajet avec un proche') + '</button>'));
          followCar();
          stop = map.animate('car', p.ride, RIDE_MS, {
            from,
            onTick(f) { progress(50 + f * 50); map.route('done', U.slicePath(p.ride, f), 'done'); },
            onDone() {
              trip.phase = 'done';
              st.presence[trip.kind] = trip.kind === 'aller' ? 'default' : 'none';
              App.setClock(depMin + p.rideMin + 1);
              S().trips.unshift({ id: 'today-' + trip.kind, date: 'Aujourd’hui', dir: trip.kind === 'aller' ? 'Aller' : 'Retour', time: trip.time, arrive: arriveAt, status: late >= App.config.rules.lateFlag ? 'late' : 'ok', lateMin: late, stars: 0 });
              App.store.save();
              run();
            }
          });
        }

        else {   // arrivé
          map.removeRoute('approach').removeRoute('walk').removeMarker('me');
          map.route('done', p.ride, 'done');
          map.marker('car', 'car', p.ride[p.ride.length - 1], { angle: U.pointAt(p.ride, 1).angle });
          set(ui.sheetCard(
            '<div class="center" style="padding-top:2px"><span class="row__icon row__icon--ok pop" style="width:56px;height:56px;border-radius:50%;margin:0 auto 10px">' + icon('check', 28) + '</span>' +
            '<h2 class="h1">Tu es à destination</h2><p class="muted" style="margin-top:6px">' + esc(p.drop.name) + ', arrivée à ' + arriveAt + (late >= App.config.rules.lateFlag ? ' avec ' + late + ' min de retard' : '') + '.</p></div>',
            '', '<button class="btn" data-act="rate">Noter ce trajet</button><button class="btn btn--text" data-act="finish">Retour à l’accueil</button>'));
          map.fit([p.drop.pos, p.ride[p.ride.length - 2]], pad(), true);
        }
      }

      const finish = () => { Object.assign(trip, { phase: 'idle', time: null, lateMin: 0 }); App.store.save(); };

      ctx.on('share', () => App.ui.shareTrip(() => { if (trip.phase === 'onboard' || trip.phase === 'approach') run(); }));
      ctx.on('sos', () => App.ui.emergency());
      ctx.on('lock', () => App.live.lock());
      ctx.on('finish', () => { finish(); App.go('s.home', {}, { root: true }); });
      ctx.on('rate', () => { finish(); App.go('s.rate', { id: 'today-' + trip.kind }, { replace: true }); });
      ctx.on('board', () => {
        // Le chauffeur scanne le QR code (simulé : la validation arrive après 2 secondes)
        const m = ui.modal('<div class="center stack"><h2 class="h2">Montre ce code au chauffeur</h2><div class="qr" style="width:210px;margin:0 auto">' + App.art.qr(st.id) + '</div><p class="small" id="board-code"></p>' +
          '<p class="muted small" id="scan-state">' + '<span class="spinner" style="width:18px;height:18px;border-width:3px;display:inline-block;vertical-align:-4px;margin-right:8px"></span>En attente du scan…</p></div>');
        const stopCode = App.serveur.afficherCode(m.$('#board-code'));
        ctx.timeout(() => {
          stopCode();
          if (m.closed) return;
          m.set('<div class="center stack" style="padding:16px 0"><span class="row__icon row__icon--ok pop" style="width:72px;height:72px;border-radius:50%;margin:0 auto">' + icon('check', 36) + '</span>' +
            '<h2 class="h2">Embarquement validé</h2><p class="muted">Bon trajet, ' + esc(st.prenom) + '.</p></div>');
          ctx.timeout(() => { m.close(); trip.phase = 'onboard'; trip.t0 = Date.now(); App.store.save(); run(); }, 1300);
        }, 2200);
      });

      // Depuis le menu Démo : sauter une étape du trajet
      App.demo.onTripSkip = () => { run(); };
      ctx.onLeave(() => { App.demo.onTripSkip = null; });

      requestAnimationFrame(run);
    }
  });

  /* ======================================================================
     QR CODE PERSONNEL
     ====================================================================== */
  App.screen('s.qr', {
    render() {
      const st = S().student, tk = L.myTicket();
      // Sans abonnement mais avec un ticket jour : le même QR code sert à monter demain
      if (!st.sub && tk) return ui.head('Mon QR code') +
        '<div class="body center"><div class="card card--accent qrcard"><div class="qr">' + App.art.qr(st.id) + '</div><p class="small" id="qr-code" style="margin-top:10px"></p>' +
        '<div class="rowx" style="justify-content:center;margin-top:16px">' + ui.avatar(st, 42) + '<div style="text-align:left"><b style="font-size:17px;display:block">' + esc(st.prenom + ' ' + st.nom) + '</b>' +
        '<span class="small">Ticket jour, ' + esc(L.lineName(L.line(tk.lineId))) + '</span></div></div></div>' +
        '<p class="lead" style="margin-top:20px">Valable ' + (tk.day === 'today' ? 'aujourd’hui, ' + esc(App.config.ticket.today) : 'demain, ' + esc(App.config.ticket.day)) + ', pour ' + tk.times.join(' et ') + '.</p></div>';
      if (!st.sub) return ui.head('Mon QR code') + '<div class="body"><div class="empty">' + icon('qr', 40) + '<b>Pas encore de QR code</b>' +
        '<span>Il apparaît ici dès que tu es abonné à une ligne.</span></div></div><div class="foot"><button class="btn" data-go="s.lines">Trouver une ligne</button></div>';
      const line = L.line(st.sub.lineId);
      return ui.head('Mon QR code') +
        '<div class="body center"><div class="card card--accent qrcard"><div class="qr">' + App.art.qr(st.id) + '</div><p class="small" id="qr-code" style="margin-top:10px"></p>' +
        '<div class="rowx" style="justify-content:center;margin-top:16px">' + ui.avatar(st, 42) + '<div style="text-align:left"><b style="font-size:17px;display:block">' + esc(st.prenom + ' ' + st.nom) + '</b>' +
        '<span class="small">' + esc(L.lineName(line)) + '</span></div></div></div>' +
        '<p class="lead" style="margin-top:20px">Le chauffeur scanne ce code quand tu montes dans le minicar.</p>' +
        '<p class="small muted" style="margin-top:8px">Abonnement valable jusqu’au ' + esc(st.sub.until) + '. Ce code est personnel : ne le prête pas.</p></div>' +
        '<div class="foot"><button class="btn btn--soft" data-go="card">' + icon('card', 20) + 'Voir ma carte</button></div>';
    },
    mount(ctx) { ctx.onLeave(App.serveur.afficherCode(ctx.$('#qr-code'))); }          // avec le vrai serveur : le code de montée, renouvelé avant d'expirer
  });

  /* ======================================================================
     FICHE DU CHAUFFEUR
     ====================================================================== */
  App.screen('s.driver', {
    render(ctx) {
      const d = L.driver(ctx.params.id);
      const reviews = App.data.reviews[d.id] || [];
      const lines = L.driverLines(d.id).filter(l => l.status === 'published');
      return ui.head('') +
        '<div class="body"><div class="center">' + ui.avatar(d, 96) + '<h1 class="h1" style="margin-top:12px">' + esc(d.prenom + ' ' + d.nom) + '</h1>' +
        '<div class="rowx" style="justify-content:center;margin-top:6px;gap:14px">' + (d.verif === 'approved' ? ui.verified('Chauffeur vérifié') : ui.chip('Vérification en cours', 'warn')) + ui.stars(d.rating, d.reviews) + '</div></div>' +
        '<div class="stats" style="grid-template-columns:repeat(3,1fr);margin-top:20px">' +
        '<div class="stat center"><div class="stat__val">' + d.trips + '</div><div class="stat__label">trajets</div></div>' +
        '<div class="stat center"><div class="stat__val">' + (d.punctuality ? d.punctuality + ' %' : 'Nouveau') + '</div><div class="stat__label">à l’heure</div></div>' +
        '<div class="stat center"><div class="stat__val">' + (d.rating ? String(d.rating).replace('.', ',') : 'Nouveau') + '</div><div class="stat__label">note sur 5</div></div></div>' +
        '<h2 class="section-title">Son minicar</h2><div class="card rowx">' + App.art.van(104) +
        '<div class="grow"><b>' + esc(d.vehicle) + (d.color ? ', ' + esc(d.color) : '') + '</b><span class="small muted" style="display:block">' + d.seats + ' places</span>' +
        '<span class="plate">' + esc(d.plate) + '</span></div></div>' +
        (lines.length ? '<h2 class="section-title">Ses lignes</h2>' + lines.map(l => ui.row({ icon: 'route', title: esc(L.lineName(l)), sub: 'Aller ' + l.aller + ', retours ' + l.retours.join(', '), attrs: 'data-go="s.line" data-id="' + l.id + '"' })).join('') : '') +
        (reviews.length ? '<h2 class="section-title">Avis des étudiants</h2>' + reviews.map(r => '<div class="review"><div class="rowx rowx--between"><b>' + esc(r.by) + '</b>' + ui.stars(r.stars) + '</div><p class="muted">' + esc(r.text) + '</p></div>').join('') : '') +
        ui.note('Les appels et les messages passent par l’application : ton numéro et celui du chauffeur restent masqués.', '', 'lock').replace('class="note', 'style="margin-top:18px" class="note') + '</div>' +
        '<div class="foot foot--row"><button class="btn btn--soft" data-go="chat">' + icon('chat', 20) + 'Message</button><button class="btn" data-go="call">' + icon('phone', 20) + 'Appeler</button></div>';
    }
  });
})();
