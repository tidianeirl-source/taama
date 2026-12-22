/* ==========================================================================
   ÉTUDIANT : MON COMPTE
   - s.sub       mon abonnement
   - s.schedule  mon emploi du temps (et le retour proposé chaque jour)
   - s.trips     l'historique des trajets, s.trip le détail
   - s.rate      noter un trajet, s.report signaler un problème
   - s.wallet    le portefeuille
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  const STATUS = {
    ok: () => ui.chip('À l’heure', 'ok'),
    late: t => ui.chip('Retard ' + t.lateMin + ' min', 'warn'),
    cancelled: () => ui.chip('Annulé', 'danger')
  };
  const noSub = title => ui.head(title) + '<div class="body"><div class="empty">' + icon('bus', 40) + '<b>Pas encore d’abonnement</b>' +
    '<span>Choisis une ligne près de chez toi pour réserver ta place.</span></div></div><div class="foot"><button class="btn" data-go="s.lines">Trouver une ligne</button></div>';

  /* ---------- Mon abonnement ---------- */
  App.screen('s.sub', {
    live: true,
    render() {
      const st = S().student;
      if (!st.sub) return noSub('Mon abonnement');
      const line = L.line(st.sub.lineId), plan = U.byId(App.config.plans, st.sub.plan), d = L.driver(line.driverId);
      const max = App.config.rules.absencesWarning;
      return ui.head('Mon abonnement') +
        '<div class="body"><div class="card card--accent"><span class="small" style="font-weight:700;opacity:.75">Formule ' + plan.label.toLowerCase() + '</span>' +
        '<h2 class="h1" style="font-size:24px;margin:2px 0 12px">' + esc(L.lineName(line)) + '</h2>' +
        '<div class="progress" style="background:rgba(27,26,23,.15)"><i style="width:' + Math.round(st.sub.daysLeft / st.sub.daysTotal * 100) + '%"></i></div>' +
        '<div class="rowx rowx--between small" style="margin-top:8px;font-weight:650"><span>' + st.sub.daysLeft + ' jours restants</span><span>jusqu’au ' + esc(st.sub.until) + '</span></div></div>' +
        '<div style="margin:18px 0 6px">' + ui.itin(line, line.aller, { toSub: 'Retours à ' + line.retours.join(', ') }) + '</div>' +
        (L.stops(line).length ? ui.row({ icon: 'pin', title: 'Où je monte', sub: L.board(line) ? 'En route, à l’arrêt ' + esc(L.board(line).name) : 'Au point relais ' + esc(L.relay(line.relayId).name), attrs: 'data-act="board"' }) : '') +
        ui.row({ icon: 'qr', title: 'Mon QR code', sub: 'À montrer au chauffeur à la montée', attrs: 'data-go="s.qr"' }) +
        ui.row({ icon: 'card', title: 'Ma carte', sub: 'Carte virtuelle, et carte physique NFC ou QR code', attrs: 'data-go="card"' }) +
        ui.row({ icon: 'calendar', title: 'Mon emploi du temps', sub: 'Pour recevoir le bon retour chaque jour', attrs: 'data-go="s.schedule"' }) +
        ui.row({ left: ui.avatar(d, 42), title: esc(d.prenom + ' ' + d.nom), sub: 'Mon chauffeur', attrs: 'data-go="s.driver" data-id="' + d.id + '"' }) +
        ui.row({ icon: 'swap', title: 'Changer de ligne', sub: 'Comparer les autres lignes', attrs: 'data-go="s.lines"' }) +
        '<h2 class="section-title">Absences non signalées ce mois</h2><div class="card"><div class="rowx"><div class="absdots">' +
        Array.from({ length: max }, (x, i) => '<i' + (i < st.absences ? ' class="is-on"' : '') + '></i>').join('') + '</div>' +
        '<b>' + st.absences + ' sur ' + max + '</b></div><p class="small muted" style="margin-top:8px">Préviens au moins ' + App.config.rules.confirmBefore + ' min avant le départ. Après ' + max + ' absences non signalées dans le mois, ton chauffeur peut libérer ta place.</p></div>' +
        (st.absences >= max ? ui.note('<strong>Avertissement.</strong> Tu as atteint ' + max + ' absences non signalées ce mois-ci. Pense à prévenir avant chaque départ.', 'warn', 'alert').replace('class="note', 'style="margin-top:10px" class="note') : '') +
        '</div><div class="foot"><button class="btn btn--soft" data-go="s.subscribe" data-id="' + line.id + '">Renouveler mon abonnement</button></div>';
    },
    mount(ctx) {
      const st = S().student;
      if (st.sub) ctx.on('board', () => ui.pickBoard(L.line(st.sub.lineId), () => App.router.refreshLive()));
    }
  });

  /* ---------- Emploi du temps ---------- */
  const times = (from, to) => { const out = []; for (let m = from; m <= to; m += 30) out.push(U.fromMin(m)); return out; };

  App.screen('s.schedule', {
    render() {
      const st = S().student, line = st.sub ? L.line(st.sub.lineId) : null;
      return ui.head('Emploi du temps') +
        '<div class="body"><p class="lead" style="margin-bottom:16px">Indique tes heures de ' + (L.isEmployee(st) ? 'travail' : 'cours') + '. ' + esc(App.config.appName) + ' te propose le bon retour pour chaque jour.</p>' +
        (line ? '' : ui.note('Abonne-toi à une ligne pour voir les retours proposés.', 'info').replace('class="note', 'style="margin-bottom:14px" class="note')) +
        '<div class="stack stack--s">' + App.config.days.map(day => {
          const d = st.schedule[day.id];
          const runs = line && line.days.includes(day.id);
          const ret = d.on && runs ? L.proposeReturn(line, d.end) : null;
          let result = '';
          if (d.on && line && !runs) result = ui.note('Ta ligne ne roule pas le ' + day.label.toLowerCase() + '.', 'warn', 'alert');
          else if (d.on && line) result = '<div class="sched__result">' + ui.chip('Aller ' + line.aller) +
            (ret ? ui.chip('Retour ' + ret, 'accent') + '<span class="small muted">Tu finis à ' + d.end.replace(':', ' h ') + ' : prochain ramassage à ' + ret + '.</span>'
              : ui.chip('Pas de retour', 'danger') + '<span class="small muted">Le dernier ramassage part à ' + line.retours[line.retours.length - 1] + '. Préviens ton chauffeur.</span>') + '</div>';
          return '<div class="card sched"><div class="rowx rowx--between"><b style="font-size:16px">' + day.label + '</b>' +
            '<span class="rowx" style="gap:8px"><span class="small muted">' + (d.on ? (L.isEmployee(st) ? 'Travail' : 'Cours') : (L.isEmployee(st) ? 'Repos' : 'Pas de cours')) + '</span>' + ui.switch('day-' + day.id, d.on, 'Cours le ' + day.label).replace('data-act="day-' + day.id + '"', 'data-act="toggle" data-day="' + day.id + '"') + '</span></div>' +
            (d.on ? '<div class="rowx" style="margin-top:12px"><div class="grow">' + ui.select({ label: L.isEmployee(st) ? 'Début du travail' : 'Début des cours', id: 'st-' + day.id, small: true, value: d.start, options: times(420, 840), attrs: 'data-day="' + day.id + '" data-k="start"' }) + '</div>' +
              '<div class="grow">' + ui.select({ label: L.isEmployee(st) ? 'Fin du travail' : 'Fin des cours', id: 'en-' + day.id, small: true, value: d.end, options: times(540, 1170), attrs: 'data-day="' + day.id + '" data-k="end"' }) + '</div></div>' + result : '') + '</div>';
        }).join('') + '</div></div>';
    },
    mount(ctx) {
      const st = S().student;
      ctx.on('toggle', btn => { const d = st.schedule[btn.dataset.day]; d.on = !d.on; App.store.save(); ctx.refresh(); });
      ctx.$$('select[data-day]').forEach(sel => sel.addEventListener('change', () => {
        const d = st.schedule[sel.dataset.day];
        d[sel.dataset.k] = sel.value;
        if (U.toMin(d.end) <= U.toMin(d.start)) d.end = U.fromMin(Math.min(1170, U.toMin(d.start) + 120));
        App.store.save();
        ctx.refresh();
      }));
    }
  });

  /* ---------- Historique des trajets ---------- */
  App.screen('s.trips', {
    render() {
      const trips = S().trips;
      return ui.head('Mes trajets') + '<div class="body">' +
        (trips.length ? trips.map(t => ui.row({
          icon: t.status === 'cancelled' ? 'close' : t.dir === 'Aller' ? 'arrow' : 'swap', tone: t.status === 'ok' ? '' : t.status === 'late' ? 'warn' : 'danger',
          title: t.dir + ' de ' + t.time, sub: esc(t.date) + (t.stars ? ', noté ' + t.stars + ' sur 5' : ''),
          right: STATUS[t.status](t), attrs: 'data-go="s.trip" data-id="' + t.id + '"', chevron: false
        })).join('') : '<div class="empty">' + icon('route', 40) + '<b>Aucun trajet pour l’instant</b><span>Tes trajets apparaîtront ici après ton premier départ.</span></div>') + '</div>';
    }
  });

  /* ---------- Détail d'un trajet ---------- */
  App.screen('s.trip', {
    live: true,
    render(ctx) {
      const st = S().student, t = U.byId(S().trips, ctx.params.id);
      if (!t) return ui.head('Trajet') + '<div class="body"><div class="empty">' + icon('route', 40) + '<b>Trajet introuvable</b><span>Il n’est plus dans ton historique.</span></div></div>';
      const line = L.line(st.sub ? st.sub.lineId : 'L1'), d = L.driver(line.driverId);
      const time = t.dir === 'Aller' ? line.aller : t.time;
      let info = '';
      if (t.status === 'late') info = ui.note('<strong>' + t.lateMin + ' min de retard.</strong> Au-delà de ' + App.config.rules.lateFlag + ' min, le trajet est noté « retard » et compte dans la note du chauffeur.', 'warn', 'clock');
      if (t.status === 'cancelled') info = ui.note('<strong>Tournée annulée par le chauffeur</strong>, prévenu plus d’une heure avant. Ce jour a été déduit de ton abonnement suivant.', 'danger', 'calendar');
      const stars = n => '<span class="starrow starrow--s">' + [1, 2, 3, 4, 5].map(i => '<i class="' + (i <= n ? 'is-on' : '') + '">' + icon('star', 22) + '</i>').join('') + '</span>';
      return ui.head('Trajet') +
        '<div class="body"><div class="rowx rowx--between"><div><h1 class="h1">' + t.dir + ' de ' + t.time + '</h1><p class="muted">' + esc(t.date) + '</p></div>' + STATUS[t.status](t) + '</div>' +
        '<div style="margin:20px 0">' + ui.itin(line, time, { fromSub: 'Départ prévu à ' + t.time, toSub: t.arrive ? 'Arrivée à ' + t.arrive : 'Trajet non effectué' }) + '</div>' + info +
        '<h2 class="section-title">Chauffeur</h2>' + ui.driverCard(d, 'data-go="s.driver" data-id="' + d.id + '"') +
        (t.status !== 'cancelled' ? '<h2 class="section-title">Ta note</h2>' + (t.stars ? '<div class="card">' + stars(t.stars) + (t.comment ? '<p class="muted" style="margin-top:8px">« ' + esc(t.comment) + ' »</p>' : '') + '</div>'
          : '<div class="card rowx rowx--between"><span class="muted">Tu n’as pas encore noté ce trajet.</span></div>') : '') +
        '</div><div class="foot">' + (t.status !== 'cancelled' && !t.stars ? '<button class="btn" data-go="s.rate" data-id="' + t.id + '">Noter ce trajet</button>' : '') +
        '<button class="btn btn--soft" data-go="s.report" data-id="' + t.id + '">' + icon('flag', 20) + 'Signaler un problème</button></div>';
    }
  });

  /* ---------- Noter un trajet ---------- */
  App.screen('s.rate', {
    render() {
      const st = S().student, line = L.line(st.sub ? st.sub.lineId : 'L1'), d = L.driver(line.driverId);
      const tags = ['Ponctuel', 'Conduite prudente', 'Minicar propre', 'Aimable', 'Bonne ambiance'];
      return ui.head('', { close: true }) +
        '<div class="body center">' + ui.avatar(d, 84) + '<h1 class="h1" style="margin-top:14px">Comment s’est passé le trajet ?</h1>' +
        '<p class="lead" style="margin-top:6px">Avec ' + esc(d.prenom + ' ' + d.nom) + '</p>' +
        '<div class="starrow" role="radiogroup" aria-label="Note sur 5">' + [1, 2, 3, 4, 5].map(i => '<button data-act="star" data-n="' + i + '" role="radio" aria-checked="false" aria-label="' + i + ' étoile' + (i > 1 ? 's' : '') + '">' + icon('star', 40) + '</button>').join('') + '</div>' +
        '<p class="small muted" id="star-label" style="min-height:20px">Touche une étoile pour noter</p>' +
        '<div class="pills" style="justify-content:center;margin:18px 0">' + tags.map(t => '<button class="pill" data-act="tag" aria-pressed="false">' + t + '</button>').join('') + '</div>' +
        '<textarea class="textarea" id="comment" placeholder="Un commentaire ? (facultatif)" aria-label="Commentaire"></textarea></div>' +
        '<div class="foot"><button class="btn" data-act="send" disabled>Envoyer ma note</button><button class="btn btn--text" data-go="s.report" data-id="' + (st.sub ? 'x' : '') + '">Signaler un problème</button></div>';
    },
    mount(ctx) {
      let stars = 0;
      const labels = ['', 'Très mauvais', 'Mauvais', 'Correct', 'Bien', 'Excellent'];
      ctx.on('star', btn => {
        stars = Number(btn.dataset.n);
        ctx.$$('.starrow button').forEach(b => { const on = Number(b.dataset.n) <= stars; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', Number(b.dataset.n) === stars); });
        ctx.$('#star-label').textContent = labels[stars];
        ctx.$('[data-act="send"]').disabled = false;
      });
      ctx.on('tag', btn => btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true'));
      ctx.on('send', () => {
        const t = U.byId(S().trips, ctx.params.id);
        if (t) { t.stars = stars; t.comment = ctx.$('#comment').value.trim(); }
        App.store.save();
        ui.toast('Merci, ta note est envoyée');
        if (App.router.depth > 1) App.back(); else App.go('s.home', {}, { root: true });
      });
    }
  });

  /* ---------- Signaler un problème ---------- */
  App.screen('s.report', {
    render() {
      const cats = ['Retard', 'Conduite dangereuse', 'Minicar en mauvais état', 'Comportement', 'Objet oublié', 'Autre'];
      return ui.head('Signaler un problème') +
        '<div class="body"><h1 class="h1">Que s’est-il passé ?</h1><p class="lead" style="margin:6px 0 16px">Ton signalement est lu par l’équipe ' + esc(App.config.appName) + ', pas par le chauffeur.</p>' +
        '<div class="pills" id="cats">' + cats.map((c, i) => '<button class="pill" data-act="cat" aria-pressed="' + (i === 0) + '">' + c + '</button>').join('') + '</div>' +
        '<label class="field" style="margin-top:18px"><span class="field__label">Explique en quelques mots</span><textarea class="textarea" id="rep-text" placeholder="Exemple : le minicar est parti avant l’heure prévue."></textarea></label>' +
        ui.note('En cas de danger immédiat, utilise le bouton d’urgence pendant le trajet.', 'danger', 'sos').replace('class="note', 'style="margin-top:14px" class="note') + '</div>' +
        '<div class="foot"><button class="btn" data-act="send">Envoyer le signalement</button></div>';
    },
    mount(ctx) {
      ctx.on('cat', btn => ctx.$$('#cats .pill').forEach(p => p.setAttribute('aria-pressed', p === btn)));
      ctx.on('send', () => {
        const text = ctx.$('#rep-text').value.trim();
        if (text.length < 5) return ui.toast('Décris le problème en quelques mots', 'alert');
        const st = S().student, cat = ctx.$('#cats .pill[aria-pressed="true"]').textContent;
        const line = L.line(st.sub ? st.sub.lineId : 'L1');
        S().reports.unshift({ id: 's' + Date.now(), status: 'new', cat, title: cat + ' signalé par ' + st.prenom + ' ' + st.nom, by: st.id, about: line.driverId, lineId: line.id, when: 'Aujourd’hui, ' + U.fromMin(S().clock), text });
        App.store.save();
        ui.confirm({
          icon: 'check', tone: 'ok', title: 'Signalement envoyé', text: 'L’équipe le traite sous 24 heures et te répond dans tes notifications.',
          yes: 'Compris', no: false, onYes() { App.back(); }
        });
      });
    }
  });

  /* ---------- Portefeuille ---------- */
  App.screen('s.wallet', {
    live: true,
    render() {
      const st = S().student, pays = S().payments;
      const line = st.sub ? L.line(st.sub.lineId) : null;
      return ui.head('Portefeuille') + '<div class="body">' +
        (line ? '<div class="card card--ink"><span class="small" style="opacity:.7;font-weight:650">Abonnement en cours</span>' +
          '<h2 class="h2" style="margin:2px 0 4px">' + esc(L.lineName(line)) + '</h2>' +
          '<p class="small" style="opacity:.8">Formule ' + U.byId(App.config.plans, st.sub.plan).label.toLowerCase() + ', valable jusqu’au ' + esc(st.sub.until) + '</p>' +
          '<button class="btn btn--s" data-go="s.subscribe" data-id="' + line.id + '" style="margin-top:14px">Renouveler</button></div>'
          : '<div class="card"><b>Aucun abonnement en cours</b><p class="small muted" style="margin-top:4px">Choisis une ligne pour réserver ta place.</p>' +
          '<button class="btn btn--s" data-go="s.lines" style="margin-top:12px">Trouver une ligne</button></div>') +
        '<h2 class="section-title">Paiements</h2>' +
        (pays.length ? pays.map(p => ui.row({ icon: 'check', tone: 'ok', title: esc(p.label), sub: esc(p.date) + ', ' + esc(p.operator) + '<br>' + esc(p.detail), right: '<b style="color:var(--ink);font-size:15px" class="num">' + U.money(p.amount) + '</b>' })).join('')
          : '<p class="muted">Aucun paiement pour l’instant.</p>') +
        (st.isNew ? '' : '<h2 class="section-title">Jours remboursés</h2>' +
          ui.row({ icon: 'calendar', tone: 'info', title: 'Tournée annulée le 18 novembre', sub: '1 jour déduit de l’abonnement de décembre', right: '<b style="color:var(--ok);font-size:15px" class="num">−' + U.money(700) + '</b>' })) +
        '<p class="small muted" style="margin-top:16px">Les paiements passent par Mobile Money : Orange Money, MTN MoMo, Moov Money ou Wave.</p></div>';
    }
  });
})();
