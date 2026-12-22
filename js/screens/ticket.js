/* ==========================================================================
   TICKET JOUR
   L'abonnement reste la formule principale. Le ticket jour sert à celui qui
   veut un trajet de temps en temps :
   - il se réserve et se paie la veille, au plus tard à 20:00, pour l'aller, le retour ou les deux : la place est garantie ;
   - ou le jour même, s'il reste des places, jusqu'à 30 minutes avant le départ (ticket.day = 'today') : pas de crédit si on annule ;
   - le plan du minicar (L.seatPlan) montre les places prises et libres ; on réserve une place, sans numéro :
     à la montée, on s'assoit où c'est libre ;
   - il coûte un peu plus cher par trajet qu'un abonnement (voir L.ticketPrice) ;
   - il prend seulement les places que les abonnés laissent libres ;
   - annulé avant 20:00 la veille, il devient un crédit qui paie un prochain ticket ; après, il est perdu ;
   - comme un abonné, on peut monter en route, à un arrêt du trajet (L.board) : l'arrêt est noté sur le ticket (ticket.stop) ;
   - départ complet : on entre en liste d'attente, sans payer, et on est alerté si une place se libère.
   Le paiement réutilise l'écran s.pay (js/screens/student-lines.js).

   - s.ticket   réserver un ticket jour sur une ligne
   - s.tickets  mes tickets jour, mon crédit, mes listes d'attente
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const T = App.config.ticket;
  const FREE_AFTER = 7000;      // maquette : une place se libère 7 secondes après l'entrée en liste d'attente

  const RULES = () =>
    ui.row({ icon: 'clock', title: 'La veille avant ' + T.closeAt + ', ou le jour même', sub: 'La veille : ta place est garantie. Le jour même : s’il reste des places, jusqu’à ' + T.sameDayMin + ' min avant le départ.' }) +
    ui.row({ icon: 'seat', title: 'Vois les places libres, réserve la tienne', sub: 'Pas de numéro : tu t’assois où c’est libre. ' +
       'Les abonnés passent en premier : le ticket jour prend les places libres.' }) +
    ui.row({ icon: 'refresh', title: 'Annulation gratuite jusqu’à ' + T.closeAt + ' la veille', sub: 'Tu reçois un crédit pour un autre jour. Après, ou pour un ticket pris le jour même, le ticket est perdu : le chauffeur compte sur toi.' }) +
    ui.row({ icon: 'bell', title: 'Complet ? Entre en liste d’attente', sub: 'Tu ne paies rien. Si une place se libère, tu es alerté et tu passes en premier.' });

  const plural = (n, word) => n + ' ' + word + (n > 1 ? 's' : '');
  const tripName = (line, time) => (time === line.aller ? 'Aller' : 'Retour') + ' de ' + time;

  /* Le plan du minicar : 4 colonnes (2 sièges, le couloir, 1 siège). À l'avant : le chauffeur à gauche, 2 places à droite.
     Il montre combien de places sont prises, sans numéro : on ne choisit pas un siège, on s'assoit où c'est libre.
     Les places prises sont donc dessinées à la suite, depuis l'avant. */
  function seatMap(line, time, day) {
    const plan = L.seatPlan(line, time, day), taken = line.seats - plan.free;
    let k = 0;
    const seat = col => '<span class="seat' + (k++ < taken ? ' is-taken' : '') + '" style="grid-column:' + col + '"></span>';
    const cols = { 1: [1], 2: [1, 2], 3: [1, 2, 4], 4: [1, 2, 3, 4] };
    return '<div class="seatmap" role="img" aria-label="Plan du minicar : ' + plural(taken, 'place') + ' prise' + (taken > 1 ? 's' : '') + ', ' + plural(plan.free, 'place') + ' libre' + (plan.free > 1 ? 's' : '') + '">' +
      '<span class="seatmap__driver" style="grid-column:1">Volant</span>' + seat(3) + seat(4) +
      plan.rows.slice(1).map(r => r.map((n, i) => seat(cols[r.length][i])).join('')).join('') + '</div>' +
      '<div class="seatmap__legend"><span><i></i>' + plural(plan.free, 'libre') + '</span><span><i class="is-taken"></i>' + plural(taken, 'prise') + '</span></div>';
  }

  /* La fenêtre « Réserver une place » : le plan, puis un seul bouton. done() est appelé quand on confirme. */
  function pickSeat(line, time, day, done) {
    const d = L.driver(line.driverId) || {};
    ui.modal('<div class="stack"><div><h2 class="h2">Réserver une place</h2>' +
      '<p class="small muted" style="margin-top:4px">' + esc(tripName(line, time)) + (day === 'today' ? ', aujourd’hui. ' : ', demain. ') + esc(d.vehicle || 'Minicar') + ', ' + line.seats + ' places.</p></div>' +
      seatMap(line, time, day) +
      '<p class="small muted center">Pas de numéro : ta place est comptée. À la montée, tu t’assois où c’est libre.</p>' +
      '<div class="stack stack--s seatmap__actions"><button class="btn" data-act="ok">Réserver une place</button>' +
      '<button class="btn btn--soft" data-close>Retour</button></div></div>',
      { actions: { ok(btn, m) { m.close(); done(); } } });
  }

  /* Maquette : quelqu'un annule, une place se libère pour le premier de la liste d'attente */
  function offerSeat(w) {
    if (w.status !== 'waiting') return;
    const line = L.line(w.lineId);
    if (!line || !L.ticketOpen()) return;
    w.status = 'offered';
    S().notifs.student.unshift({ id: 'n' + Date.now(), icon: 'bell', tone: 'ok', title: 'Une place s’est libérée', body: L.lineName(line) + ', ' + tripName(line, w.time).toLowerCase() + ' demain. Réserve-la avant ' + T.closeAt + '.', when: 'À l’instant', unread: true, go: 's.tickets' });
    App.store.save();
    ui.toast('Une place s’est libérée : ' + tripName(line, w.time).toLowerCase(), 'bell');
    App.router.refreshLive();
  }

  /* ---------- Réserver ---------- */
  App.screen('s.ticket', {
    live: true,
    render(ctx) {
      const line = L.line(ctx.params.id), st = S().student;
      if (!line) return ui.head('Ticket jour') + '<div class="body"><div class="empty">' + icon('ticket', 40) + '<b>Cette ligne n’existe plus</b></div></div>' +
        '<div class="foot"><button class="btn" data-go="s.lines" data-replace>Voir les lignes</button></div>';
      // Le jour choisi : demain (la veille, place garantie) ou aujourd'hui (s'il reste des places). Sans choix : demain tant que c'est ouvert.
      const day = ctx.params.day || (L.ticketOpen() || !L.ticketDayOpen(line, 'today') ? 'tomorrow' : 'today'), today = day === 'today';
      const open = L.ticketDayOpen(line, day), price = L.ticketPrice(line), credit = L.credit();
      const mine = st.sub && st.sub.lineId === line.id, has = L.myTicket();
      const perTrip = Math.round(line.month / T.tripsPerMonth);
      const board = L.board(line), mineName = board ? board.name : L.relay(line.relayId).name;      // où je monte : mon arrêt en route, sinon le point relais

      const option = (kind, time) => {
        const free = L.ticketSeats(line, time, day), late = today && !L.ticketTimeOpen(time, day);
        const can = open && !mine && !has && !late && (free || !today), wait = today ? null : L.myWait(line.id, time);
        let chip = ui.chip(plural(free, 'place') + ' libre' + (free > 1 ? 's' : ''), free <= 2 ? 'warn' : 'ok');
        if (!free) chip = wait ? ui.chip('En liste d’attente', 'info', 'bell') : ui.chip('Complet', 'danger');
        else if (wait && wait.status === 'offered') chip = ui.chip('Place libérée pour toi', 'ok', 'bell');
        if (late) chip = ui.chip('Trop tard', '');
        return '<button class="tkopt" data-act="opt" data-kind="' + kind + '" data-time="' + time + '" aria-pressed="false"' + (free || today ? '' : ' data-full') + (can ? '' : ' disabled') + '>' +
          '<span class="tkopt__check">' + icon('check', 16) + '</span><span class="grow"><b>' + (kind === 'aller' ? 'Aller' : 'Retour') + ' de ' + time + '</b>' +
          '<span class="small muted" style="display:block" data-sub>' + (kind === 'aller' ? esc(mineName) + ' → ' + esc(L.univ(line.univId).short) : esc(L.univ(line.univId).short) + ' → ' + esc(mineName)) + '</span></span>' +
          '<span data-chip>' + chip + '</span></button>';
      };

      let note = '';
      if (mine) note = ui.note('Tu es déjà abonné à cette ligne : ta place est réservée tous les jours.', 'ok', 'check');
      else if (has) note = ui.note('Tu as déjà un ticket jour. Annule-le d’abord pour en prendre un autre.', 'info', 'ticket');
      else if (!open) note = today ? ui.note('<strong>Plus de départ à réserver aujourd’hui.</strong> Le jour même, il faut réserver au moins ' + T.sameDayMin + ' min avant le départ.', 'warn', 'clock')
        : ui.note('<strong>Réservations fermées pour demain.</strong> La veille, on réserve avant ' + T.closeAt + '.', 'warn', 'clock');
      else if (today) note = ui.note('Le jour même : s’il reste des places, jusqu’à ' + T.sameDayMin + ' min avant le départ. Ce ticket n’est pas remboursé.', 'info', 'clock');
      else if (credit) note = ui.note('Tu as un crédit de <strong>' + U.money(credit) + '</strong> : il sera déduit au paiement.', 'ok', 'check');

      return ui.head('Ticket jour') +
        '<div class="body"><h1 class="h1">' + (today ? 'Un trajet aujourd’hui' : 'Un trajet demain') + '</h1><p class="lead" style="margin:6px 0 12px">' + esc(L.lineName(line)) + ', ' + esc(today ? T.today : T.day) + '.</p>' +
        '<div class="rowx" style="gap:8px;margin-bottom:14px"><button class="pill" data-act="day" data-v="today" aria-pressed="' + today + '">Aujourd’hui</button>' +
        '<button class="pill" data-act="day" data-v="tomorrow" aria-pressed="' + !today + '">Demain</button></div>' +
        (note ? note.replace('class="note', 'style="margin-bottom:14px" class="note') : '') +
        (L.stops(line).length ? ui.row({ icon: 'pin', tone: board ? 'ok' : 'info', title: board ? 'Tu montes en route' : 'Tu montes au point relais',
          sub: board ? 'À l’arrêt ' + esc(board.name) + '. Touche pour changer.' : esc(L.relay(line.relayId).name) + '. Loin ? Touche pour monter en route.', attrs: 'data-act="board"' }).replace('class="row', 'style="margin-bottom:12px" class="row') : '') +
        '<div class="stack stack--s" id="opts">' + option('aller', line.aller) + line.retours.map(t => option('retour', t)).join('') + '</div>' +
        '<p class="small muted" style="margin-top:10px">Touche un trajet pour voir les places libres et réserver la tienne.</p>' +
        '<div class="card rowx rowx--between" style="margin-top:14px"><span><b class="num" style="font-size:20px">' + U.money(price) + '</b> par trajet</span>' +
        '<span class="small muted" style="text-align:right">Abonné au mois :<br>environ ' + U.money(perTrip) + ' le trajet</span></div>' +
        '<h2 class="section-title">Comment ça marche</h2>' + RULES() + '</div>' +
        '<div class="foot"><button class="btn" data-act="pay" disabled>Choisis un trajet</button>' +
        (has ? '<button class="btn btn--soft" data-go="s.tickets">Voir mon ticket</button>' : '') + '</div>';
    },
    mount(ctx) {
      const line = L.line(ctx.params.id);
      if (!line) return;
      const price = L.ticketPrice(line), btn = ctx.$('[data-act="pay"]');
      const day = ctx.$('[data-act="day"][aria-pressed="true"]').dataset.v;
      ctx.on('board', () => ui.pickBoard(line, () => App.router.refreshLive()));
      ctx.on('day', b => { if (b.dataset.v !== day) App.router.go('s.ticket', { id: line.id, day: b.dataset.v }, { replace: true, anim: 'none' }); });
      const chosen = () => ctx.$$('.tkopt[aria-pressed="true"]');
      const paint = () => {
        const n = chosen().length;
        btn.disabled = !n;
        btn.textContent = n ? 'Réserver ' + plural(n, 'trajet') + ' : ' + U.money(price * n) : 'Choisis un trajet';
      };
      const unpick = o => { o.setAttribute('aria-pressed', 'false'); o.querySelector('[data-chip]').innerHTML = o.dataset.chip0 || o.querySelector('[data-chip]').innerHTML; };

      ctx.on('opt', b => {
        const time = b.dataset.time, chipEl = b.querySelector('[data-chip]');
        // Départ complet : la liste d'attente
        if (b.hasAttribute('data-full')) {
          const wait = L.myWait(line.id, time);
          if (wait) {
            ui.confirm({
              icon: 'bell', tone: 'info', title: 'Tu es en liste d’attente', text: tripName(line, time) + ' : tu seras alerté si une place se libère avant ' + T.closeAt + '.',
              yes: 'Quitter la liste', no: 'Rester en liste',
              onYes() { wait.status = 'done'; App.store.save(); ui.toast('Tu as quitté la liste d’attente'); App.router.refreshLive(); }
            });
            return;
          }
          ui.confirm({
            icon: 'bell', tone: 'info', title: 'Ce départ est complet',
            text: tripName(line, time) + ' : toutes les places sont prises. Entre en liste d’attente. Tu ne paies rien maintenant. Si une place se libère avant ' + T.closeAt + ', tu reçois une alerte et tu passes en premier.',
            extra: '<p class="small muted">Dans la maquette, une place se libère au bout de quelques secondes.</p>',
            yes: 'Entrer en liste d’attente', no: 'Non merci',
            onYes() {
              const w = { id: 'w' + Date.now(), lineId: line.id, time, status: 'waiting' };
              L.waits().push(w);
              App.store.save();
              ui.toast('Tu es en liste d’attente', 'bell');
              App.router.refreshLive();
              setTimeout(() => offerSeat(U.byId(L.waits(), w.id) || w), FREE_AFTER);
            }
          });
          return;
        }
        // Déjà choisi : on décoche
        if (b.getAttribute('aria-pressed') === 'true') { unpick(b); paint(); return; }
        pickSeat(line, time, day, () => {
          // Un seul retour par jour : en choisir un décoche l'autre
          if (b.dataset.kind === 'retour') ctx.$$('.tkopt[data-kind="retour"][aria-pressed="true"]').forEach(unpick);
          if (!b.dataset.chip0) b.dataset.chip0 = chipEl.innerHTML;
          b.setAttribute('aria-pressed', 'true');
          chipEl.innerHTML = ui.chip('1 place', 'dark', 'seat');
          paint();
        });
      });
      ctx.on('pay', () => {
        const me = S().student;
        if (me.verif !== 'approved') {
          ui.confirm({
            icon: 'shield', tone: 'info', title: me.verif === 'none' ? 'Termine la vérification' : 'Compte en cours de vérification',
            text: 'Comme pour l’abonnement, seuls les comptes vérifiés peuvent réserver un ticket jour.',
            yes: 'Voir l’état de mon compte', no: 'Plus tard', onYes() { App.go('kyc.pending'); }
          });
          return;
        }
        App.go('s.pay', { id: line.id, times: chosen().map(o => o.dataset.time).join(','), day });
      });
    }
  });

  /* ---------- Mes tickets ---------- */
  const STATUS = { booked: ['Réservé', 'ok'], cancelled: ['Annulé, crédité', ''], lost: ['Annulé, perdu', 'danger'] };

  App.screen('s.tickets', {
    live: true,
    render(ctx) {
      const list = S().tickets, done = !!ctx.params.done, open = L.ticketOpen(), credit = L.credit();
      const waits = L.waits().filter(w => w.status !== 'done' && L.line(w.lineId));
      const card = t => {
        const line = L.line(t.lineId), s = STATUS[t.status];
        return '<div class="card tkcard' + (t.status === 'booked' ? ' tkcard--on' : '') + '"><div class="rowx rowx--between"><b style="font-size:17px">' + esc(line ? L.lineName(line) : 'Ligne supprimée') + '</b>' + ui.chip(s[0], s[1]) + '</div>' +
          '<p class="small muted" style="margin:4px 0 10px">' + (t.day === 'today' ? 'Aujourd’hui, ' + esc(T.today) : 'Demain, ' + esc(T.day)) + '</p>' +
          (t.stop ? '<p class="small" style="margin:-4px 0 10px">' + icon('pin', 15).replace('class="ic"', 'class="ic" style="display:inline;vertical-align:-3px;margin-right:5px"') + 'Montée en route : ' + esc(t.stop) + '</p>' : '') +
          '<div class="rowx" style="gap:6px;flex-wrap:wrap">' + t.times.map(x => ui.chip((line && x === line.aller ? 'Aller ' : 'Retour ') + x, 'dark')).join('') +
          '<span class="grow"></span><b class="num">' + U.money(t.amount) + '</b></div>' +
          (t.status === 'booked' ? '<div class="rowx" style="margin-top:14px"><button class="btn btn--s btn--dark" data-go="s.qr">' + icon('qr', 18) + 'Mon QR code</button>' +
            '<button class="btn btn--s btn--soft" data-act="cancel" data-id="' + t.id + '">Annuler</button></div>' +
            '<p class="small muted" style="margin-top:10px">' + (t.day === 'today' ? 'Ticket pris le jour même : pas de crédit si tu annules.' : open ? 'Annulation gratuite jusqu’à ' + T.closeAt + ' ce soir : tu reçois un crédit.' : 'Il est plus de ' + T.closeAt + ' : ce ticket ne donne plus de crédit.') + '</p>' : '') + '</div>';
      };
      const waitCard = w => {
        const line = L.line(w.lineId), ready = w.status === 'offered';
        return '<div class="card tkcard' + (ready ? ' tkcard--on' : '') + '"><div class="rowx rowx--between"><b style="font-size:17px">' + esc(L.lineName(line)) + '</b>' + (ready ? ui.chip('Place libérée', 'ok', 'bell') : ui.chip('En attente', 'info', 'bell')) + '</div>' +
          '<p class="small muted" style="margin:4px 0 10px">' + esc(tripName(line, w.time)) + ', demain. ' + (ready ? 'Réserve-la avant ' + T.closeAt + '.' : 'Tu seras alerté si une place se libère.') + '</p>' +
          '<div class="rowx">' + (ready ? '<button class="btn btn--s" data-go="s.ticket" data-id="' + line.id + '">Réserver ma place</button>' : '') +
          '<button class="btn btn--s btn--soft" data-act="leave" data-id="' + w.id + '">Quitter la liste</button></div></div>';
      };
      return ui.head('Tickets jour', done ? { back: false } : {}) + '<div class="body">' +
        (done ? '<div class="center" style="margin-bottom:18px">' + App.art.illus('succes') + '<h1 class="h1">Ticket réservé</h1><p class="lead" style="margin-top:6px">' + (list[0] && list[0].day === 'today' ? 'Ta place est gardée pour aujourd’hui. Le chauffeur est prévenu tout de suite.' : 'Ta place est gardée pour demain. Le chauffeur est prévenu ce soir.') + '</p></div>' : '') +
        (credit ? '<div class="card rowx rowx--between" style="margin-bottom:14px"><span><b>Ton crédit</b><span class="small muted" style="display:block">Déduit de ton prochain ticket jour</span></span><b class="num" style="font-size:20px">' + U.money(credit) + '</b></div>' : '') +
        (waits.length ? '<h2 class="section-title" style="margin-top:0">Liste d’attente</h2><div class="stack" style="margin-bottom:18px">' + waits.map(waitCard).join('') + '</div>' : '') +
        (list.length ? '<div class="stack">' + list.map(card).join('') + '</div>'
          : (waits.length ? '' : '<div class="empty">' + icon('ticket', 40) + '<b>Aucun ticket jour</b><span>Un trajet de temps en temps, sans abonnement : choisis une ligne, puis « Ticket jour ».</span></div>')) +
        '<h2 class="section-title">Comment ça marche</h2>' + RULES() + '</div>' +
        '<div class="foot">' + (done ? '<button class="btn" data-go="s.home" data-root>Retour à l’accueil</button>' : '<button class="btn" data-go="s.lines">Choisir une ligne</button>') + '</div>';
    },
    mount(ctx) {
      ctx.on('leave', btn => {
        const w = U.byId(L.waits(), btn.dataset.id);
        if (w) w.status = 'done';
        App.store.save();
        ui.toast('Tu as quitté la liste d’attente');
        App.router.go('s.tickets', {}, { replace: true, anim: 'none' });
      });
      ctx.on('cancel', btn => {
        const t = U.byId(S().tickets, btn.dataset.id), sameDay = t.day === 'today', open = L.ticketOpen() && !sameDay, wasOpen = open;
        ui.confirm({
          icon: open ? 'refresh' : 'alert', tone: open ? 'info' : 'warn',
          title: open ? 'Annuler ce ticket ?' : 'Annuler sans crédit ?',
          text: open ? 'Tu reçois un crédit de ' + U.money(t.amount) + ', déduit de ton prochain ticket jour. Ta place redevient libre.'
            : (sameDay ? 'Un ticket pris le jour même ne donne pas de crédit.' : 'Il est plus de ' + T.closeAt + ' : ce ticket ne donne plus de crédit.') + ' Si tu annules, ta place est quand même libérée pour le chauffeur.',
          yes: open ? 'Annuler et garder un crédit' : 'Annuler quand même', no: 'Garder mon ticket', danger: !open,
          onYes() { App.api.cancelTicket(t).then(r => {          // avec le vrai serveur : c'est lui qui rend le crédit
            const open = r ? r.creditRendu > 0 : wasOpen;
            t.status = open ? 'cancelled' : 'lost';
            if (open) {
              S().credit = r ? r.credit : L.credit() + t.amount;
              S().notifs.student.unshift({ id: 'n' + Date.now(), icon: 'refresh', tone: 'ok', title: 'Ticket annulé : ' + U.money(t.amount) + ' de crédit', body: 'Ce crédit sera déduit de ton prochain ticket jour.', when: 'À l’instant', unread: true, go: 's.tickets' });
            }
            App.store.save();
            ui.toast(open ? 'Ticket annulé, ' + U.money(t.amount) + ' de crédit' : 'Ticket annulé');
            App.router.go('s.tickets', {}, { replace: true, anim: 'none' });
          }).catch(e => ui.toast(e.message, 'alert')); }
        });
      });
    }
  });
})();
