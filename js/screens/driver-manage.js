/* ==========================================================================
   CHAUFFEUR : GÉRER SON ACTIVITÉ
   - d.lines     ses lignes (publiées ou en brouillon)
   - d.lineEdit  créer ou modifier une ligne
   - d.revenue   ses revenus du mois
   - d.calendar  le calendrier de ses tournées et de ses heures libres
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  /* ---------- Mes lignes ---------- */
  App.screen('d.lines', {
    live: true,
    render() {
      const dr = S().driver, lines = L.driverLines(dr.id);
      return ui.head('Mes lignes') + '<div class="body">' +
        (dr.verif !== 'approved' ? ui.note('Tu peux préparer tes lignes dès maintenant. La publication s’ouvre quand ton compte est validé.', 'info', 'shield').replace('class="note', 'style="margin-bottom:14px" class="note') : '') +
        (lines.length ? '<div class="stack">' + lines.map(l => {
          const n = L.subscribers(l.id).length;
          return '<button class="card" data-go="d.lineEdit" data-id="' + l.id + '"><span class="rowx rowx--between"><span class="rowx" style="gap:8px;min-width:0">' + ui.lineBadge(l) + '<b class="h3">' + esc(L.lineName(l)) + '</b></span>' +
            (l.status === 'published' ? ui.chip('Publiée', 'ok', 'check') : ui.chip('Brouillon', 'warn')) + '</span>' +
            '<span class="small muted" style="display:block;margin:4px 0 12px">Aller ' + l.aller + ', retours ' + l.retours.join(', ') + '</span>' +
            '<span class="progress"><i style="width:' + Math.round(n / l.seats * 100) + '%"></i></span>' +
            '<span class="rowx rowx--between small" style="margin-top:8px"><span>' + n + ' abonné' + (n > 1 ? 's' : '') + ' sur ' + l.seats + ' places</span><b class="num">' + U.money(l.month) + ' par mois</b></span></button>';
        }).join('') + '</div>'
          : '<div class="empty">' + icon('route', 40) + '<b>Aucune ligne pour l’instant</b><span>Crée ta première ligne : un point relais, une destination, tes horaires et ton prix.</span></div>') +
        '</div><div class="foot"><button class="btn" data-go="d.lineEdit">' + icon('plus', 20) + 'Créer une ligne</button></div>';
    }
  });

  /* ---------- Créer ou modifier une ligne ---------- */
  App.screen('d.lineEdit', {
    render(ctx) {
      const dr = S().driver, existing = ctx.params.id ? L.line(ctx.params.id) : null;
      const d = existing || { relayId: 'r8', univId: 'ufhb', aller: '06:30', retours: ['12:00', '16:30'], days: ['lun', 'mar', 'mer', 'jeu', 'ven'], seats: dr.seats || 14, month: 15000 };
      const slots = App.config.slots;
      const pill = (act, v, on, text) => '<button class="pill" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + !!on + '">' + (text || v) + '</button>';
      const verified = dr.verif === 'approved';

      return ui.head(existing ? 'Modifier la ligne' : 'Nouvelle ligne') +
        '<div class="body"><div class="stack">' +
        ui.select({ label: 'Ta zone', id: 'le-zone-sel', value: L.relay(d.relayId).commune, options: [...new Set(App.data.relays.map(r => r.commune))].map(c => ({ v: c, t: c })) }) +
        ui.select({ label: 'Ton point relais (tu le choisis dans ta zone)', id: 'le-relay', value: d.relayId, options: App.data.relays.filter(r => r.commune === L.relay(d.relayId).commune).map(r => ({ v: r.id, t: r.name })) }) +
        ui.select({ label: 'Destination (école ou zone de travail)', id: 'le-univ', value: d.univId, options: L.places().map(u => ({ v: u.id, t: (L.isZone(u) ? 'Zone de travail : ' : '') + u.name })) }) +
        '</div><div id="le-map" style="margin-top:14px"></div><p class="small muted" id="le-dist" style="margin-top:8px"></p>' +

        '<h2 class="section-title">Horaires de ramassage</h2><div class="card stack">' +
        '<div><span class="small muted" style="font-weight:650">Aller le matin (un seul)</span><div class="pills" style="margin-top:8px" id="le-aller">' + slots.aller.map(t => pill('aller', t, t === d.aller)).join('') + '</div></div>' +
        '<div><span class="small muted" style="font-weight:650">Retour midi</span><div class="pills" style="margin-top:8px">' + slots.midi.map(t => pill('retour', t, d.retours.includes(t))).join('') + '</div></div>' +
        '<div><span class="small muted" style="font-weight:650">Retour soir</span><div class="pills" style="margin-top:8px">' + slots.soir.map(t => pill('retour', t, d.retours.includes(t))).join('') + '</div></div></div>' +

        '<h2 class="section-title">Jours de la semaine</h2><div class="pills">' + App.config.days.map(day => pill('day', day.id, d.days.includes(day.id), day.label.slice(0, 3))).join('') + '</div>' +

        '<h2 class="section-title">Places proposées</h2><div class="card rowx rowx--between"><span class="muted">Sur ' + (dr.seats || 14) + ' places dans le minicar</span><div class="stepper">' +
        '<button class="iconbtn iconbtn--soft" data-act="less" aria-label="Moins de places">' + icon('minus') + '</button><span class="stepper__val" id="le-seats">' + d.seats + '</span>' +
        '<button class="iconbtn iconbtn--soft" data-act="more" aria-label="Plus de places">' + icon('plus') + '</button></div></div>' +

        '<h2 class="section-title">Montées en route</h2>' +
        ui.row({ icon: 'pin', title: 'Prendre des passagers en route', sub: 'Un passager loin du point relais monte à un arrêt sur ton trajet', right: ui.switch('enroute', d.enRoute !== false, 'Prendre des passagers en route') }) +
        '<h2 class="section-title">Prix de l’abonnement au mois</h2><div class="card"><div class="rowx rowx--between"><span class="big-time" style="font-size:34px" id="le-price"></span>' +
        '<span class="chip chip--ok" id="le-range-chip"></span></div>' +
        '<p class="small muted" style="margin-top:8px" id="le-zone"></p>' +
        '<p class="small muted" style="margin-top:10px" id="le-derived"></p></div>' +
        '<div class="card card--ink" style="margin-top:10px"><span class="small" style="opacity:.7">Si la ligne est complète, tu reçois chaque mois</span>' +
        '<div class="big-time" style="font-size:30px;margin-top:2px" id="le-net"></div><span class="small" style="opacity:.7" id="le-net-detail"></span></div>' +
        '</div><div class="foot">' +
        (verified ? '' : ui.note('Ton compte n’est pas encore validé : la ligne est enregistrée en brouillon. Tu pourras la publier ensuite.', 'info', 'shield')) +
        '<button class="btn" data-act="save" data-status="' + (verified ? 'published' : 'draft') + '">' + (verified ? (existing && existing.status === 'published' ? 'Enregistrer les changements' : 'Publier la ligne') : 'Enregistrer le brouillon') + '</button>' +
        (existing && L.subscribers(existing.id).length === 0 ? '<button class="btn btn--text" data-act="delete">Supprimer cette ligne</button>' : '') + '</div>';
    },

    mount(ctx) {
      const dr = S().driver, existing = ctx.params.id ? L.line(ctx.params.id) : null;
      const relaySel = ctx.$('#le-relay'), univSel = ctx.$('#le-univ');
      const price = () => L.fixedPrice(relaySel.value, univSel.value);     // le prix n'est pas choisi par le chauffeur : il dépend de la distance
      const map = App.Map(ctx.$('#le-map'), { static: true });
      ctx.onLeave(map.destroy);
      const pressed = act => ctx.$$('[data-act="' + act + '"][aria-pressed="true"]').map(b => b.dataset.v);
      const path = () => L.path(relaySel.value, univSel.value);          // le vrai trajet, par les routes
      const route = () => path().route;

      function paintPrice() {
        const month = price(), seats = Number(ctx.$('#le-seats').textContent);
        ctx.$('#le-price').textContent = U.money(month);
        ctx.$('#le-derived').textContent = 'Les passagers verront aussi : ' + U.money(U.round500(month * 0.3)) + ' la semaine, ' + U.money(month * 4) + ' le semestre.';
        ctx.$('#le-net').textContent = U.money(L.net(month * seats));
        ctx.$('#le-net-detail').textContent = seats + ' abonnés × ' + U.money(month) + ', moins ' + Math.round(App.config.commissionRate * 100) + ' % de commission ' + App.config.appName;
      }
      function paintRoute() {
        const pts = route(), km = L.km(relaySel.value, univSel.value), zone = L.zone(km);
        const color = existing ? L.lineColor(existing) : App.config.lineColors[S().lines.length % App.config.lineColors.length];   // la couleur qu'aura la ligne
        map.marker('r', 'relay', pts[0], { active: true }).marker('u', 'univ', pts[pts.length - 1], { label: L.univ(univSel.value).short }).route('line', pts, '', color);
        map.fit(pts, { top: 34, bottom: 34, left: 40, right: 40 });
        ctx.$('#le-dist').textContent = 'Environ ' + km + ' km par la route, soit ' + path().minutes + ' min de trajet. Repère du point relais : ' + L.relay(relaySel.value).repere + '.';
        ctx.$('#le-range-chip').textContent = 'Fixé par ' + App.config.appName;
        ctx.$('#le-zone').textContent = 'Zone ' + zone.id + ' (' + zone.label.toLowerCase() + ') : le même prix pour tous les chauffeurs sur cette distance.';
        paintPrice();
      }

      relaySel.addEventListener('change', paintRoute);
      ctx.$('#le-zone-sel').addEventListener('change', e => {            // le chauffeur change de zone : on lui propose les points relais de cette zone
        relaySel.innerHTML = App.data.relays.filter(r => r.commune === e.target.value).map(r => '<option value="' + r.id + '">' + esc(r.name) + '</option>').join('');
        paintRoute();
      });
      univSel.addEventListener('change', paintRoute);
      ctx.on('aller', btn => ctx.$$('[data-act="aller"]').forEach(b => b.setAttribute('aria-pressed', b === btn)));
      const toggle = btn => btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true');
      ctx.on('retour', toggle);
      ctx.on('enroute', btn => btn.setAttribute('aria-checked', btn.getAttribute('aria-checked') !== 'true'));
      ctx.on('day', toggle);
      const seats = delta => { const el = ctx.$('#le-seats'); el.textContent = U.clamp(Number(el.textContent) + delta, 4, dr.seats || 14); paintPrice(); };
      ctx.on('less', () => seats(-1));
      ctx.on('more', () => seats(1));

      ctx.on('save', btn => {
        const retours = pressed('retour').sort(), days = pressed('day');
        if (!retours.length) return ui.toast('Choisis au moins un horaire de retour', 'alert');
        if (!days.length) return ui.toast('Choisis au moins un jour', 'alert');
        const pts = route(), relay = L.relay(relaySel.value);
        const data = {
          driverId: dr.id, relayId: relaySel.value, univId: univSel.value,
          aller: pressed('aller')[0] || '06:30', retours, days: App.config.days.map(d => d.id).filter(id => days.includes(id)),
          seats: Number(ctx.$('#le-seats').textContent), month: price(),
          minutes: path().minutes, status: btn.dataset.status,
          enRoute: ctx.$('[data-act="enroute"]').getAttribute('aria-checked') === 'true',
          route: pts, approach: relay.approach
        };
        btn.disabled = true;
        (existing ? Promise.resolve(null) : App.api.createLine(data)).then(cree => {          // avec le vrai serveur : il vérifie la zone et fixe le prix
          if (cree) Object.assign(data, { serverId: cree.id, serverFree: cree.placesLibres, month: cree.prix.month });
          if (existing) Object.assign(existing, data); else S().lines.push(Object.assign({ id: 'N' + Date.now() }, data));
          App.store.save();
          ui.toast(data.status === 'published' ? 'Ligne publiée' : 'Brouillon enregistré');
          App.back();
        }).catch(e => { btn.disabled = false; ui.toast(e.message, 'alert'); });
      });
      ctx.on('delete', () => ui.confirm({
        icon: 'alert', tone: 'danger', title: 'Supprimer cette ligne ?', text: 'Elle n’a aucun abonné. Cette action est définitive.', yes: 'Supprimer', danger: true,
        onYes() { S().lines = S().lines.filter(l => l.id !== existing.id); App.store.save(); ui.toast('Ligne supprimée'); App.back(); }
      }));

      requestAnimationFrame(paintRoute);
    }
  });

  /* ---------- Revenus ---------- */
  App.screen('d.revenue', {
    render() {
      const dr = S().driver, m = L.driverMonth(dr.id);
      const lines = L.driverLines(dr.id).filter(l => l.status === 'published');
      const row = (a, b, strong) => '<div class="rowx rowx--between" style="padding:7px 0"><span class="' + (strong ? '' : 'muted') + '">' + a + '</span><b class="num">' + b + '</b></div>';
      return ui.head('Recettes') + '<div class="body">' +
        '<span class="small" style="font-weight:700;color:var(--ink-2)">Décembre 2026, recettes de tes lignes pour ' + esc(App.config.partner) + '</span>' +
        '<div class="big-time" style="margin:4px 0 16px">' + U.money(m.net) + '</div>' +
        '<div class="card">' + (lines.length ? lines.map(l => { const n = L.subscribers(l.id).length; return row(n + ' abonné' + (n > 1 ? 's' : '') + ' × ' + U.money(l.month), U.money(n * l.month)); }).join('') : row('Aucune ligne publiée', U.money(0))) +
        row('Commission ' + esc(App.config.appName) + ' (' + Math.round(App.config.commissionRate * 100) + ' %)', '−' + U.money(m.commission)) +
        '<div style="height:1px;background:var(--line);margin:6px 0"></div>' + row('Reversé à ' + esc(App.config.partner), U.money(m.net), true) + '</div>' +
        (dr.isNew ? ui.note('Les recettes apparaîtront ici dès tes premiers abonnés.', '', 'info').replace('class="note', 'style="margin-top:14px" class="note')
          : '<h2 class="section-title">6 derniers mois</h2><div class="card">' + ui.bars(App.data.revenue.map(r => ({ label: r.m, value: r.net })), v => Math.round(v / 1000) + ' k') + '</div>' +
          '<h2 class="section-title">Versements à ' + esc(App.config.partner) + '</h2>' + App.data.payouts.map(p => ui.row({ icon: 'coins', tone: 'ok', title: esc(p.label), sub: esc(p.date) + ', par Mobile Money', right: '<b style="color:var(--ink);font-size:15px" class="num">' + U.money(p.amount) + '</b>' })).join('')) +
        '<button class="card card--accent" data-go="d.calendar" style="margin-top:16px"><b>Un revenu en plus</b>' +
        '<span class="small" style="display:block;margin-top:2px">Entre deux tournées, tu restes libre pour tes autres courses. Vois tes heures libres dans le calendrier.</span></button></div>';
    }
  });

  /* ---------- Calendrier des tournées ---------- */
  const DAY_START = 300, DAY_END = 1200, PX = 42 / 60;      // de 05:00 à 20:00, 42 px par heure
  const DATES = { lun: 7, mar: 8, mer: 9, jeu: 10, ven: 11, sam: 12 };

  App.screen('d.calendar', {
    live: true,
    render(ctx) {
      const dr = S().driver, day = ctx.params.day || 'lun';
      const slots = L.daySlots(dr.id, day);
      const isOff = s => dr.cancelled.includes(day + s.time + s.line.id);
      const active = slots.filter(s => !isOff(s));
      const busy = active.reduce((sum, s) => sum + (s.end - s.start), 0);

      // Les heures libres : les trous entre deux tournées
      let cursor = DAY_START, blocks = '';
      active.concat([{ start: DAY_END, end: DAY_END, last: true }]).forEach(s => {
        if (s.start - cursor >= 45) blocks += '<div class="cal__free" style="top:' + (cursor - DAY_START) * PX + 'px;height:' + (s.start - cursor) * PX + 'px"><span>Libre ' + U.duration(s.start - cursor) + '</span></div>';
        cursor = Math.max(cursor, s.end);
      });
      slots.forEach(s => {
        blocks += '<button class="cal__run' + (isOff(s) ? ' is-off' : '') + '" data-act="slot" data-time="' + s.time + '" data-line="' + s.line.id + '" style="top:' + (s.start - DAY_START) * PX + 'px;height:' + Math.max(30, (s.end - s.start) * PX) + 'px">' +
          '<b>' + s.label + ' ' + s.time + '</b><span>' + (isOff(s) ? 'Annulée' : esc(L.lineName(s.line))) + '</span></button>';
      });
      let hours = '';
      for (let h = 5; h <= 20; h++) hours += '<i style="top:' + (h * 60 - DAY_START) * PX + 'px">' + String(h).padStart(2, '0') + ' h</i>';

      return ui.head('Calendrier') + '<div class="body">' +
        '<div class="pills pills--scroll">' + App.config.days.map(d => '<button class="pill" data-act="day" data-d="' + d.id + '" aria-pressed="' + (d.id === day) + '">' + d.label.slice(0, 3) + '. ' + DATES[d.id] + '</button>').join('') + '</div>' +
        '<div class="stats" style="margin:14px 0"><div class="stat"><div class="stat__val">' + U.duration(busy) + '</div><div class="stat__label">de tournées</div></div>' +
        '<div class="stat stat--accent"><div class="stat__val">' + U.duration(DAY_END - DAY_START - busy) + '</div><div class="stat__label">libres entre 5 h et 20 h</div></div></div>' +
        (slots.length ? '' : ui.note('Aucune tournée ce jour-là : ta journée est libre.', '', 'info')) +
        '<div class="cal" style="height:' + ((DAY_END - DAY_START) * PX + 20) + 'px">' + hours + '<div class="cal__col">' + blocks + '</div></div>' +
        '<p class="small muted" style="margin-top:10px">Touche une tournée pour voir ses passagers ou l’annuler. Une annulation se fait au moins 1 h avant le départ.</p></div>';
    },
    mount(ctx) {
      const dr = S().driver, day = ctx.params.day || 'lun';
      ctx.on('day', btn => App.router.go('d.calendar', { day: btn.dataset.d }, { replace: true, anim: 'none' }));
      ctx.on('slot', btn => {
        const time = btn.dataset.time, line = L.line(btn.dataset.line), key = day + time + line.id;
        const off = dr.cancelled.includes(key);
        const n = L.passengers(line, time).filter(p => p.presence !== 'absent').length;
        const tooLate = day === 'lun' && L.minutesTo(time) < App.config.rules.cancelNotice;
        const dayLabel = U.byId(App.config.days, day).label.toLowerCase() + ' ' + DATES[day] + ' décembre';
        ui.modal('<div class="stack"><h2 class="h2">' + (time === line.aller ? 'Aller' : 'Retour') + ' de ' + time + ', ' + dayLabel + '</h2>' +
          '<p class="muted">' + esc(L.lineName(line)) + '. ' + n + ' passager' + (n > 1 ? 's' : '') + ' attendu' + (n > 1 ? 's' : '') + '.</p>' +
          (off ? ui.note('Tu as annulé cette tournée. Les passagers ont été prévenus et ce jour sera déduit de leur prochain abonnement.', 'danger', 'calendar')
            : tooLate ? ui.note('<strong>Trop tard pour annuler.</strong> Le départ est dans ' + U.duration(Math.max(0, L.minutesTo(time))) + ' : il faut prévenir au moins 1 h avant. En cas d’empêchement grave, contacte l’assistance.', 'warn', 'clock')
              : ui.note('Si tu annules, les passagers sont prévenus tout de suite et ce jour est déduit de leur prochain abonnement.', '', 'info')) +
          '<div class="stack stack--s"><button class="btn btn--soft" data-go="d.passengers" data-time="' + time + '">Voir les passagers</button>' +
          (off ? '' : '<button class="btn btn--danger" data-act="cancel"' + (tooLate ? ' disabled' : '') + '>Annuler cette tournée</button>') + '</div></div>', {
          actions: {
            cancel(b, m) {
              dr.cancelled.push(key);
              if (S().student.sub && S().student.sub.lineId === line.id) S().notifs.student.unshift({
                id: 'n' + Date.now(), icon: 'calendar', tone: 'info', title: 'Tournée annulée : ' + (time === line.aller ? 'aller' : 'retour') + ' de ' + time + ', ' + dayLabel,
                body: 'Ton chauffeur a prévenu à temps. 1 jour sera déduit de ton prochain abonnement.', when: 'À l’instant', unread: true
              });
              App.store.save();
              m.close();
              ui.toast('Tournée annulée, passagers prévenus');
              ctx.refresh();
            }
          }
        });
      });
    }
  });
})();
