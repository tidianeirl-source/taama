/* ==========================================================================
   PASSAGER (étudiant ou employé) : CHERCHER UNE LIGNE ET S'ABONNER
   - s.lines      la liste des lignes (recherche, filtres, tri)
   - s.line       le détail d'une ligne
   - s.subscribe  le choix de la formule (semaine, mois, semestre)
   - s.pay        le paiement Mobile Money (simulé)
   - s.paid       la confirmation
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  const UNTIL = { week: '14 décembre 2026', month: '6 janvier 2027', semester: '6 mai 2027' };

  /* Distance entre la maison de l'étudiant et un point relais */
  const walk = relay => L.walkTo(relay);

  /* ---------- Choisir où monter : au point relais, ou en route ----------
     Le minicar suit toujours le même trajet. Un passager qui est loin du point relais choisit
     un arrêt sur ce trajet : le chauffeur le voit dans sa liste et s'y arrête. */
  ui.pickBoard = function (line, done) {
    const relay = L.relay(line.relayId), near = L.closest(line), cur = L.board(line);
    let pick = cur ? cur.id : '';
    const opt = (id, name, sub, time, best) => '<button class="plan' + (id === pick ? ' is-selected' : '') + '" data-act="opt" data-id="' + id + '" aria-pressed="' + (id === pick) + '">' +
      '<span class="plan__radio"></span><span class="grow"><b>' + esc(name) + '</b>' + (best ? ui.chip('Le plus près', 'ok') : '') +
      '<span class="small muted" style="display:block">' + sub + '</span></span><span class="plan__price"><b>' + time + '</b><span>passage</span></span></button>';
    ui.modal('<h2 class="h2">Où veux-tu monter ?</h2>' +
      '<p class="muted" style="margin:6px 0 14px">Loin du point relais ? Le minicar te prend en route, à l’arrêt que tu choisis.</p>' +
      '<div class="stack stack--s">' + opt('', relay.name, 'Point relais, ' + walk(relay).text, line.aller, !near.stop) +
      L.stops(line).map(s => opt(s.id, s.name, 'Arrêt en route, ' + L.walkToPos(s.pos).text, U.fromMin(U.toMin(line.aller) + s.offset), near.stop && near.stop.id === s.id)).join('') + '</div>' +
      '<p class="small muted" style="margin-top:12px">Au retour, le minicar te dépose au même endroit. Le prix ne change pas.</p>' +
      '<div class="seatmap__actions"><button class="btn" data-act="ok">Valider</button></div>', {
      actions: {
        opt(btn, m) {
          pick = btn.dataset.id;
          m.$$('.plan').forEach(p => { p.classList.toggle('is-selected', p === btn); p.setAttribute('aria-pressed', p === btn); });
        },
        ok(btn, m) {
          L.setBoard(line, pick);
          const b = L.board(line), st = S().student;
          if (st.sub && st.sub.lineId === line.id && line.driverId === S().driver.id) S().notifs.driver.unshift({ id: 'm' + Date.now(), icon: 'pin', tone: 'info', title: b ? 'Montée en route' : 'Montée au point relais', body: st.prenom + ' ' + st.nom + ' monte ' + (b ? 'à l’arrêt ' + b.name : 'au point relais ' + relay.name) + '.', when: 'À l’instant', unread: true });
          App.store.save();
          m.close();
          ui.toast(b ? 'Tu montes à ' + b.name : 'Tu montes au point relais', 'check');
          if (done) done();
        }
      }
    });
  };

  function lineCard(line) {
    const d = L.driver(line.driverId), relay = L.relay(line.relayId), univ = L.univ(line.univId);
    const left = L.seatsLeft(line), mine = S().student.sub && S().student.sub.lineId === line.id;
    const near = L.closest(line);                 // le point relais, ou un arrêt en route s'il est nettement plus près de chez moi
    return '<button class="linecard" data-go="s.line" data-id="' + line.id + '">' +
      '<span class="rowx">' + ui.avatar(d, 46) + '<span class="grow"><span class="rowx" style="gap:6px"><b>' + esc(d.prenom + ' ' + d.nom) + '</b>' +
      (d.verif === 'approved' ? icon('shieldCheck', 16).replace('class="ic"', 'class="ic" style="color:var(--info)"') : '') + '</span>' + ui.stars(d.rating, d.reviews) + '</span>' +
      '<span class="linecard__price"><b>' + U.money(line.month) + '</b><span>par mois</span></span></span>' +
      '<span class="linecard__route">' + ui.lineBadge(line) + '<b>' + esc(relay.name) + '</b>' + icon('arrow', 17) + '<b>' + esc(univ.short) + '</b></span>' +
      '<span class="rowx small muted" style="gap:6px">' + icon('clock', 15) + 'Aller ' + line.aller + ', retours ' + line.retours.join(', ') + '</span>' +
      '<span class="rowx rowx--between" style="margin-top:2px">' +
      (mine ? ui.chip('Ta ligne', 'accent', 'check') : left ? ui.chip(left + ' place' + (left > 1 ? 's' : '') + ' restante' + (left > 1 ? 's' : ''), left <= 3 ? 'warn' : 'ok') : ui.chip('Complet', 'danger')) +
      '<span class="small muted rowx" style="gap:5px">' + icon('walk', 15) + (near.stop ? 'Arrêt en route, ' : '') + near.text + '</span></span></button>';
  }

  /* ---------- Liste des lignes ---------- */
  App.screen('s.lines', {
    live: true,
    render() {
      return ui.head('Lignes') +
        '<div class="body"><div class="searchbar">' + icon('search', 20) + '<input id="q" type="search" placeholder="Quartier, école, zone de travail" aria-label="Rechercher une ligne"></div>' +
        '<div class="pills pills--scroll" style="margin-top:12px" id="univs">' +
        '<button class="pill" data-act="univ" data-id="" aria-pressed="true">Toutes</button>' +
        L.servedUnivs().map(u => '<button class="pill" data-act="univ" data-id="' + u.id + '" aria-pressed="false">' + icon(L.isZone(u) ? 'brief' : 'cap', 17) + u.short + '</button>').join('') + '</div>' +
        '<button class="pickfield pickfield--s" data-act="find">' + icon('search', 18) + '<span class="pickfield__val" id="find-label">Chercher mon école ou ma zone de travail</span>' + icon('chevron', 18) + '</button>' +
        '<div class="tabs" style="margin:12px 0 14px" role="tablist"><button role="tab" data-act="sort" data-id="near" aria-selected="true">Plus proches</button>' +
        '<button role="tab" data-act="sort" data-id="price" aria-selected="false">Moins chères</button><button role="tab" data-act="sort" data-id="rating" aria-selected="false">Mieux notées</button></div>' +
        '<div class="stack" id="list"></div></div>';
    },
    mount(ctx) {
      let univ = '', sort = 'near', picked = null;      // picked : la destination choisie par la recherche
      const paint = () => {
        const q = ctx.$('#q').value.trim().toLowerCase();
        let list = S().lines.filter(l => l.status === 'published');
        if (univ) list = list.filter(l => l.univId === univ);
        if (q) list = list.filter(l => {
          const d = L.driver(l.driverId), r = L.relay(l.relayId), u = L.univ(l.univId);
          return [d.prenom, d.nom, r.name, r.commune, u.short, u.name, u.commune].join(' ').toLowerCase().includes(q);
        });
        list.sort((a, b) => sort === 'price' ? a.month - b.month
          : sort === 'rating' ? L.driver(b.driverId).rating - L.driver(a.driverId).rating
            : L.closest(a).km - L.closest(b).km);
        ctx.$('#list').innerHTML = list.length ? list.map(lineCard).join('')
          : picked ? '<div class="empty">' + icon('route', 36) + '<b>Pas encore de ligne vers ' + esc(picked.short) + '</b><span>Dis-le nous : on prévient les chauffeurs, et toi dès qu’une ligne ouvre.</span>' +
            '<button class="btn btn--soft" data-act="ask" style="margin-top:14px">Demander cette ligne</button></div>'
            : '<div class="empty">' + icon('search', 36) + '<b>Aucune ligne trouvée</b><span>Essaie un autre quartier ou une autre destination.</span></div>';
      };
      ctx.$('#q').addEventListener('input', paint);
      ctx.on('find', () => ui.pickPlace({
        onPick(u, other) {
          if (other) return;                                    // établissement demandé : la demande est déjà enregistrée
          univ = u.id; picked = u;
          ctx.$$('#univs .pill').forEach(p => p.setAttribute('aria-pressed', p.dataset.id === u.id));
          ctx.$('#find-label').textContent = u.name;
          paint();
        }
      }));
      ctx.on('ask', () => { S().placeRequests.push({ name: picked.name, kind: 'line', when: 'Aujourd’hui' }); App.store.save(); ui.toast('Demande enregistrée pour ' + picked.short); });
      ctx.on('univ', btn => { picked = null; ctx.$('#find-label').textContent = 'Chercher mon école ou ma zone de travail'; univ = btn.dataset.id; ctx.$$('#univs .pill').forEach(p => p.setAttribute('aria-pressed', p === btn)); paint(); });
      ctx.on('sort', btn => { sort = btn.dataset.id; ctx.$$('[data-act="sort"]').forEach(p => p.setAttribute('aria-selected', p === btn)); paint(); });
      paint();
    }
  });

  /* ---------- Détail d'une ligne ---------- */
  App.screen('s.line', {
    live: true,
    render(ctx) {
      const line = L.line(ctx.params.id), st = S().student, R = App.config.rules;
      if (!line) return ui.head('Ligne') + '<div class="body"><div class="empty">' + icon('route', 40) + '<b>Cette ligne n’existe plus</b><span>Son chauffeur l’a peut-être supprimée.</span></div></div>' +
        '<div class="foot"><button class="btn" data-go="s.lines" data-replace>Voir les autres lignes</button></div>';
      const d = L.driver(line.driverId), prices = L.prices(line), left = L.seatsLeft(line);
      const mine = st.sub && st.sub.lineId === line.id;
      const board = L.board(line), relay = L.relay(line.relayId), canBoard = L.stops(line).length > 0;
      const days = App.config.days.map(day => '<span class="daydot' + (line.days.includes(day.id) ? ' is-on' : '') + '">' + day.short + '</span>').join('');

      /* Une carte par formule, à faire défiler de côté. La formule au mois est mise en avant. */
      const offer = (id, tag, name, price, per, list, label) => '<article class="offer' + (id === 'month' ? ' offer--main' : '') + '">' +
        '<span class="offer__tag">' + (id === 'month' ? icon('star', 14) : '') + tag + '</span><h3 class="offer__name">' + name + '</h3>' +
        '<ul class="offer__list">' + list.map(x => '<li>' + icon('check', 15) + '<span>' + x + '</span></li>').join('') + '</ul>' +
        '<div class="offer__price"><b>' + U.money(price) + '</b><span>' + per + '</span></div>' +
        '<button class="btn btn--s ' + (id === 'month' ? 'btn--accent' : 'btn--dark') + '" data-act="offer" data-id="' + id + '">' + label + '</button></article>';

      let foot;
      if (mine) foot = '<button class="btn btn--soft" data-go="s.sub">Voir mon abonnement</button>';
      else if (!left) foot = '<button class="btn" disabled>Ligne complète</button>';
      else foot = '<button class="btn" data-act="subscribe">' + (st.sub ? 'Changer pour cette ligne' : 'S’abonner') + '</button>';

      return ui.head(L.lineName(line)) +
        '<div class="body"><div id="minimap"></div>' +
        '<div style="margin:18px 0">' + ui.itin(line, line.aller, { fromSub: board ? 'Arrêt en route, passage vers ' + U.fromMin(U.toMin(line.aller) + board.offset) : esc(relay.repere) + ', ' + walk(relay).text + ' de chez toi', toSub: 'Environ ' + (line.minutes - (board ? board.offset : 0)) + ' min de trajet' }) + '</div>' +
        (canBoard ? ui.row({ icon: 'pin', tone: board ? 'ok' : 'info', title: board ? 'Tu montes en route' : 'Monter en route', sub: board ? 'À l’arrêt ' + esc(board.name) + '. Touche pour changer.' : 'Loin du point relais ? Le minicar peut te prendre sur son trajet.', attrs: 'data-act="board"' }).replace('class="row', 'style="margin-bottom:14px" class="row') : '') +
        '<div class="card"><div class="rowx rowx--between"><span class="muted">Aller</span><b class="num">' + line.aller + '</b></div>' +
        '<div class="rowx rowx--between" style="margin-top:8px"><span class="muted">Retours</span><b class="num">' + line.retours.join(', ') + '</b></div>' +
        '<div class="rowx rowx--between" style="margin-top:10px"><span class="muted">Jours</span><span class="rowx" style="gap:5px">' + days + '</span></div></div>' +
        '<h2 class="section-title">Les formules</h2><div class="offers" id="offers">' +
        offer('ticket', 'Sans abonnement', 'Ticket jour', L.ticketPrice(line), 'par trajet', ['Un aller ou un retour', 'La veille ou le jour même', 'S’il reste des places'], 'Prendre un ticket') +
        offer('week', 'Pour essayer', 'Semaine', prices.week, 'par semaine', ['Aller et retours, 7 jours', 'Ta place garantie', 'Sans engagement'], mine ? 'Mon abonnement' : 'Choisir') +
        offer('month', 'Le plus choisi', 'Mois', prices.month, 'par mois', ['Aller et retours, tous les jours', 'Ta place garantie', 'Jours annulés déduits'], mine ? 'Mon abonnement' : 'Choisir') +
        offer('semester', '1 mois offert', 'Semestre', prices.semester, 'pour 5 mois', ['5 mois pour le prix de 4', 'Ta place garantie', 'Jours annulés déduits'], mine ? 'Mon abonnement' : 'Choisir') + '</div>' +
        '<p class="small muted" style="margin-top:8px">Prix fixé par ' + App.config.appName + ' pour cette distance (zone ' + L.zoneOf(line).id + ', ' + L.zoneOf(line).label.toLowerCase() + '). ' + (left ? left + ' place' + (left > 1 ? 's' : '') + ' sur ' + line.seats + ' encore disponible' + (left > 1 ? 's' : '') : 'Toutes les places sont prises') + '.</p>' +
        '<h2 class="section-title">Ton chauffeur</h2>' + ui.driverCard(d, 'data-go="s.driver" data-id="' + d.id + '"') +
        '<h2 class="section-title">Bon à savoir</h2>' +
        ui.row({ icon: 'check', title: 'Confirme ta présence', sub: 'Au plus tard ' + R.confirmBefore + ' min avant chaque départ.' }) +
        ui.row({ icon: 'clock', title: R.waitMax + ' minutes d’attente', sub: 'Le minicar part au plus tard ' + R.waitMax + ' min après l’heure prévue.' }) +
        ui.row({ icon: 'qr', title: 'QR code ou carte à la montée', sub: 'Le chauffeur scanne ton code, ou ta carte si ton téléphone est éteint.' }) +
        '</div><div class="foot">' + (!App.isVerified() && !mine ? ui.note('Tu peux explorer les lignes. L’abonnement s’ouvre dès que ton compte est validé.', 'info', 'shield') : '') + foot + '</div>';
    },
    mount(ctx) {
      const line = L.line(ctx.params.id);
      if (!line) return;
      const map = App.Map(ctx.$('#minimap'), { static: true, lineId: line.id });   // lineId : le trajet prend la couleur de la ligne
      ctx.onLeave(map.destroy);
      map.marker('r', 'relay', L.relay(line.relayId).pos, { active: true }).marker('u', 'univ', L.univ(line.univId).pos, { label: L.univ(line.univId).short }).route('line', line.route, '');
      const board = L.board(line);
      if (board) map.marker('b', 'relay', board.pos, { active: true, label: board.name });     // mon arrêt en route
      requestAnimationFrame(() => map.fit(line.route, { top: 34, bottom: 34, left: 40, right: 40 }));
      ctx.on('board', () => ui.pickBoard(line, () => App.router.refreshLive()));

      // Les cartes des formules : on montre d'abord celle du mois, au milieu
      const offers = ctx.$('#offers'), main = offers.querySelector('.offer--main');
      requestAnimationFrame(() => { offers.scrollLeft = main.offsetLeft - (offers.clientWidth - main.offsetWidth) / 2; });
      ctx.on('offer', btn => {
        const id = btn.dataset.id, st = S().student;
        if (id === 'ticket') return App.go('s.ticket', { id: line.id });
        if (st.sub && st.sub.lineId === line.id) return App.go('s.sub');
        if (!L.seatsLeft(line)) return ui.toast('Cette ligne est complète', 'alert');
        subscribe(id);
      });

      ctx.on('subscribe', () => subscribe('month'));
      function subscribe(plan) {
        const me = S().student;
        if (me.verif !== 'approved') {
          ui.confirm({
            icon: 'shield', tone: 'info',
            title: me.verif === 'rejected' ? 'Un document est à renvoyer' : me.verif === 'none' ? 'Termine la vérification' : 'Compte en cours de vérification',
            text: 'Pour la sécurité de tous, seuls les comptes vérifiés peuvent s’abonner. Tu pourras t’abonner dès que ton compte est validé.',
            yes: 'Voir l’état de mon compte', no: 'Continuer à explorer',
            onYes() { App.go('kyc.pending'); }
          });
          return;
        }
        App.go('s.subscribe', { id: line.id, plan });
      }
    }
  });

  /* ---------- Choix de la formule ---------- */
  App.screen('s.subscribe', {
    render(ctx) {
      const line = L.line(ctx.params.id), prices = L.prices(line);
      return ui.head('Abonnement') +
        '<div class="body"><h1 class="h1">Choisis ta formule</h1><p class="lead" style="margin:6px 0 18px">' + esc(L.lineName(line)) + '</p>' +
        '<div class="stack stack--s" id="plans">' + App.config.plans.map(p =>
          '<button class="plan' + (p.id === (ctx.params.plan || 'month') ? ' is-selected' : '') + '" data-act="plan" data-id="' + p.id + '" aria-pressed="' + (p.id === (ctx.params.plan || 'month')) + '">' +
          '<span class="plan__radio"></span><span class="grow"><b>' + p.label + '</b>' + (p.tag ? ui.chip(p.tag, p.id === 'month' ? 'accent' : 'ok') : '') +
          '<span class="small muted" style="display:block">' + (p.id === 'week' ? 'Pour essayer la ligne' : p.id === 'month' ? 'Aller et retours, tous les jours de cours' : '5 mois de trajets pour le prix de 4') + '</span></span>' +
          '<span class="plan__price"><b>' + U.money(prices[p.id]) + '</b><span>' + p.per + '</span></span></button>').join('') + '</div>' +
        ui.note('Si ton chauffeur annule une tournée, le jour est déduit de ton prochain abonnement.', '', 'info').replace('class="note', 'style="margin-top:16px" class="note') + '</div>' +
        '<div class="foot"><button class="btn" data-act="next">Continuer vers le paiement</button></div>';
    },
    mount(ctx) {
      let plan = ctx.params.plan || 'month';
      ctx.on('plan', btn => {
        plan = btn.dataset.id;
        ctx.$$('.plan').forEach(p => { p.classList.toggle('is-selected', p === btn); p.setAttribute('aria-pressed', p === btn); });
      });
      ctx.on('next', () => App.go('s.pay', { id: ctx.params.id, plan }));
    }
  });

  /* ---------- Paiement Mobile Money ---------- */
  App.screen('s.pay', {
    render(ctx) {
      // Deux cas : un abonnement (params.plan) ou un ticket jour (params.times = les départs réservés, séparés par une virgule)
      const line = L.line(ctx.params.id), times = ctx.params.times ? ctx.params.times.split(',') : null, today = ctx.params.day === 'today';
      const plan = times ? null : U.byId(App.config.plans, ctx.params.plan || 'month');
      const total = times ? L.ticketPrice(line) * times.length : L.prices(line)[plan.id];
      const credit = times ? Math.min(L.credit(), total) : 0, amount = total - credit;      // le crédit d'un ticket annulé paie d'abord
      return ui.head('Paiement') +
        '<div class="body"><div class="card card--ink"><span class="small" style="opacity:.7">À payer</span>' +
        '<div class="big-time" style="font-size:38px;margin:2px 0 6px">' + U.money(amount) + '</div>' +
        '<span class="small" style="opacity:.8">' + esc(L.lineName(line)) + (times ? ', ticket jour du ' + (today ? App.config.ticket.today : App.config.ticket.day) : ', formule ' + plan.label.toLowerCase()) + '</span></div>' +
        (credit ? ui.note('Prix : ' + U.money(total) + '. Ton crédit de ' + U.money(credit) + ' est déduit.', 'ok', 'check').replace('class="note', 'style="margin-top:12px" class="note') : '') +
        (amount ? '<h2 class="section-title">Payer avec</h2><div class="stack stack--s" id="ops">' + App.config.operators.map((op, i) => ui.operator(op, i === 0)).join('') + '</div>' +
        '<h2 class="section-title">Numéro Mobile Money</h2><div class="input-group"><span class="input-prefix"><i class="flag-ci"></i>+225</span>' +
        '<input class="input" id="pay-phone" type="tel" inputmode="numeric" value="07 08 45 12 30" aria-label="Numéro Mobile Money"></div>' : '') +
        '<p class="small muted" style="margin-top:12px">' + icon('lock', 15).replace('class="ic"', 'class="ic" style="display:inline;vertical-align:-3px;margin-right:5px"') + 'Paiement simulé : aucun argent n’est débité dans la maquette.</p></div>' +
        '<div class="foot"><button class="btn" data-act="pay">' + (amount ? 'Payer ' + U.money(amount) : 'Réserver avec mon crédit') + '</button></div>';
    },
    mount(ctx) {
      // Deux cas : un abonnement (params.plan) ou un ticket jour (params.times = les départs réservés, séparés par une virgule)
      const line = L.line(ctx.params.id), times = ctx.params.times ? ctx.params.times.split(',') : null, today = ctx.params.day === 'today';
      const plan = times ? null : U.byId(App.config.plans, ctx.params.plan || 'month');
      const total = times ? L.ticketPrice(line) * times.length : L.prices(line)[plan.id];
      const credit = times ? Math.min(L.credit(), total) : 0, amount = total - credit;      // le crédit d'un ticket annulé paie d'abord
      let op = App.config.operators[0];
      ctx.on('operator', btn => {
        op = U.byId(App.config.operators, btn.dataset.id);
        ctx.$$('.optile').forEach(t => { t.classList.toggle('is-selected', t === btn); t.setAttribute('aria-pressed', t === btn); });
      });
      ctx.on('pay', () => {
        const phone = amount ? ctx.$('#pay-phone').value.trim() : '';
        if (amount && phone.replace(/\D/g, '').length < 8) return ui.toast('Vérifie le numéro Mobile Money', 'alert');
        const m = !amount ? { close() {} } : ui.modal('<div class="center stack" style="padding:10px 0 6px"><span class="optile__logo" style="margin:0 auto;width:64px;height:64px;border-radius:20px;font-size:15px;background:' + op.color + ';color:' + op.ink + '">' + esc(op.short) + '</span>' +
          '<h2 class="h2">Valide le paiement sur ton téléphone</h2><p class="muted">Une demande ' + esc(op.name) + ' de <b>' + U.money(amount) + '</b> vient d’être envoyée au +225 ' + esc(phone) + '.</p>' +
          '<div class="spinner" style="margin:8px auto"></div><p class="small muted">En attente de ta validation…</p></div>', { dismiss: false });
        (amount ? App.api.pay(amount, op.id) : Promise.resolve({ ref: 'CREDIT' }))
          .then(res => times ? App.api.bookTicket(line, times, today, (L.board(line) || {}).name).then(tk => Object.assign(res, { ticketId: tk ? tk.id : null, creditLeft: tk ? tk.credit : null }))
            : App.api.subscribe(line, plan).then(() => res))          // avec le vrai serveur : c'est lui qui garde la place
          .then(res => {
          const st = S().student;
          if (times) {                                            // ticket jour : on enregistre le ticket, pas d'abonnement
            S().tickets.unshift({ id: 'k' + Date.now(), serverId: res.ticketId, lineId: line.id, times, amount: total, status: 'booked', day: today ? 'today' : 'tomorrow', stop: (L.board(line) || {}).name || null, ref: res.ref, op: amount ? op.name : 'Crédit Taama' });
            S().credit = res.creditLeft != null ? res.creditLeft : L.credit() - credit;
            L.waits().forEach(w => { if (w.lineId === line.id && times.includes(w.time)) w.status = 'done'; });      // je quitte la liste d'attente
            S().payments.unshift({ id: 'p' + Date.now(), date: '7 déc. 2026', label: 'Ticket jour du ' + (today ? App.config.ticket.today : App.config.ticket.day), detail: L.lineName(line) + ', ' + times.join(' et ') + (credit ? ', dont ' + U.money(credit) + ' payés avec ton crédit' : ''), amount, operator: amount ? op.name : 'Crédit Taama', ref: res.ref });
            S().notifs.student.unshift({ id: 'n' + Date.now(), icon: 'ticket', tone: 'ok', title: 'Ticket jour réservé', body: today ? 'Aujourd’hui, ' + times.join(' et ') + '. Sois au point relais à l’heure.' : 'Demain, ' + times.join(' et ') + '. Annulation gratuite jusqu’à ' + App.config.ticket.closeAt + ' ce soir.', when: 'À l’instant', unread: true, go: 's.tickets' });
            if (line.driverId === S().driver.id) S().notifs.driver.unshift({ id: 'm' + Date.now(), icon: 'ticket', tone: 'info', title: today ? 'Ticket jour pour aujourd’hui' : 'Ticket jour pour demain', body: st.prenom + ' ' + st.nom + ' a réservé ' + times.join(' et ') + (L.board(line) ? ', montée à l’arrêt ' + L.board(line).name : '') + '.', when: 'À l’instant', unread: true });
            App.store.save();
            m.close();
            App.go('s.tickets', { done: 1 }, { root: true, anim: 'push' });
            return;
          }
          st.sub = { lineId: line.id, plan: plan.id, until: UNTIL[plan.id], amount, daysLeft: plan.days, daysTotal: plan.days };
          st.presence = { aller: 'default', retour: 'none' };
          st.trip = { phase: 'idle', t0: 0, lateMin: 0 };
          S().payments.unshift({ id: 'p' + Date.now(), date: '7 déc. 2026', label: 'Abonnement, formule ' + plan.label.toLowerCase(), detail: L.lineName(line), amount, operator: op.name, ref: res.ref });
          S().notifs.student.unshift({ id: 'n' + Date.now(), icon: 'check', tone: 'ok', title: 'Paiement reçu', body: 'Ton abonnement est actif jusqu’au ' + UNTIL[plan.id] + '.', when: 'À l’instant', unread: true });
          if (line.driverId === S().driver.id) S().notifs.driver.unshift({ id: 'm' + Date.now(), icon: 'user', tone: 'info', title: 'Nouvel abonnement', body: st.prenom + ' ' + st.nom + ' a rejoint ta ligne ' + L.lineName(line) + '.', when: 'À l’instant', unread: true });
          App.store.save();
          m.close();
          App.go('s.paid', { ref: res.ref, op: op.name }, { root: true, anim: 'push' });
        }).catch(e => { m.close(); ui.toast(e.message, 'alert'); });
      });
    }
  });

  /* ---------- Confirmation ---------- */
  App.screen('s.paid', {
    render(ctx) {
      const st = S().student;
      if (!st.sub) return '<header class="head"></header><div class="body"><div class="empty">' + icon('bus', 40) + '<b>Pas encore d’abonnement</b><span>Choisis une ligne pour réserver ta place.</span></div></div>' +
        '<div class="foot"><button class="btn" data-go="s.lines">Trouver une ligne</button></div>';
      const line = L.line(st.sub.lineId), plan = U.byId(App.config.plans, st.sub.plan);
      const row = (a, b) => '<div class="rowx rowx--between" style="padding:7px 0"><span class="muted">' + a + '</span><b style="text-align:right">' + b + '</b></div>';
      // Si on arrive ici sans venir de payer (menu Démo), on reprend le dernier paiement connu
      const last = S().payments[0] || {};
      const op = ctx.params.op || last.operator || 'Mobile Money', ref = ctx.params.ref || last.ref || '';
      return '<header class="head"></header><div class="body"><div class="center">' + App.art.illus('succes') +
        '<h1 class="h1">Abonnement activé</h1><p class="lead" style="margin-top:6px">Ta place est réservée dans le minicar.</p></div>' +
        '<div class="card" style="margin-top:20px">' + row('Ligne', esc(L.lineName(line))) + row('Formule', plan.label) + row('Montant payé', U.money(st.sub.amount)) +
        row('Payé avec', esc(op)) + (ref ? row('Référence', esc(ref)) : '') + row('Valable jusqu’au', esc(st.sub.until)) + '</div></div>' +
        '<div class="foot"><button class="btn" data-go="s.home" data-root>Voir mon prochain départ</button></div>';
    }
  });
})();
