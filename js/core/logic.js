/* ==========================================================================
   LES RÈGLES MÉTIER
   Tous les calculs de l'application sont ici : prix, commission, retour
   proposé selon l'emploi du temps, places restantes, délais de confirmation.
   Ce fichier ne dessine rien : il répond seulement à des questions.
   ========================================================================== */

(function () {
  const U = App.util;
  const D = App.data;
  const S = () => App.state;

  const stopCache = {};          // les arrêts en route déjà calculés, par ligne

  const L = App.logic = {

    /* ---------- Retrouver un élément par son identifiant ---------- */
    line: id => U.byId(S().lines, id),
    relay: id => U.byId(D.relays, id),
    univ: id => U.byId(D.universities, id),

    driver(id) {
      const d = U.byId(D.drivers, id);
      if (d) return d;
      const me = S().driver;                      // chauffeur qui vient de s'inscrire
      return Object.assign({ rating: 0, reviews: 0, trips: 0, punctuality: 0, since: 'décembre 2026', color: '' }, me);
    },

    student(id) {
      if (S().student.id === id) return S().student;
      return U.byId(D.students, id);
    },

    /* ---------- Étudiant ou employé ? ----------
       Les deux sont des « passagers » : même compte, mêmes écrans. Seuls quelques textes changent. */
    isEmployee: p => !!p && p.kind === 'employee',
    passengerLabel(p) { return (L.isEmployee(p) ? 'Employé' : 'Étudiant') + (p && p.g === 'f' ? 'e' : ''); },
    /* Ce qu'on affiche sous le nom d'un passager. Exemple : « Droit, Licence 1 » ou « Comptable, Nimba Conseil » */
    who(p) { return L.isEmployee(p) ? [p.poste, p.entreprise].filter(Boolean).join(', ') : [p.filiere, p.niveau].filter(Boolean).join(', '); },
    /* Le nom court de sa destination (son école ou sa zone de travail) */
    placeName(p) { if (p.univOther) return p.univOther; const u = L.univ(p.univ); return u ? u.short : ''; },
    isZone: u => !!u && u.type === 'zone',
    /* Les destinations qu'on peut choisir dans une liste : tout, sauf l'entrée technique « autre » */
    places(kind) { return D.universities.filter(u => u.type !== 'autre' && (!kind || (kind === 'zone') === (u.type === 'zone'))); },
    /* Les documents demandés à la vérification : ils dépendent du profil */
    docs(role, person) { return role === 'driver' ? D.docs.driver : L.isEmployee(person) ? D.docs.employee : D.docs.student; },

    lineName(line) {
      return L.relay(line.relayId).name + ' → ' + L.univ(line.univId).short;
    },

    /* Chaque ligne a un numéro et une couleur : on les retrouve sur la carte, sur le minicar et sur les cartes d'info */
    lineNo(line) { return Math.max(0, S().lines.findIndex(l => l.id === line.id)) + 1; },
    lineBadge(line) { return 'L' + L.lineNo(line); },
    lineColor(line) { const c = App.config.lineColors; return c[(L.lineNo(line) - 1) % c.length]; },
    /* Le texte posé sur la couleur d'une ligne : blanc, ou foncé quand la couleur est trop claire (le jaune) */
    lineInk(line) {
      const c = L.lineColor(line);
      const part = i => { const v = parseInt(c.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
      return .2126 * part(1) + .7152 * part(3) + .0722 * part(5) > .3 ? '#1B1F27' : '#fff';
    },

    /* ---------- Prix ---------- */
    /* Le prix au mois vient de la zone de distance ; la semaine et le semestre en découlent. */
    prices(line) {
      return { week: U.round500(line.month * 0.3), month: line.month, semester: line.month * 4 };
    },
    commission: amount => Math.round(amount * App.config.commissionRate),
    net: amount => amount - L.commission(amount),

    /* ---------- Ticket jour ----------
       Un trajet à l'unité, réservé la veille. Son prix : le prix d'un trajet dans l'abonnement au mois,
       plus 30 %, arrondi aux 100 F du dessus. Exemple : 15 000 F / 44 trajets = 341 F → 443 F → 500 F. */
    ticketPrice(line) {
      const t = App.config.ticket;
      return Math.ceil(line.month / t.tripsPerMonth * t.markup / 100) * 100;
    },
    /* On peut réserver ou annuler jusqu'à 20:00 la veille */
    ticketOpen() { return S().clock < U.toMin(App.config.ticket.closeAt); },
    /* Le jour même : un départ se réserve jusqu'à 30 minutes avant, s'il reste des places */
    ticketTimeOpen(time, day) { return day === 'today' ? U.toMin(time) - S().clock >= App.config.ticket.sameDayMin : L.ticketOpen(); },
    ticketDayOpen(line, day) { return day === 'today' ? [line.aller].concat(line.retours).some(t => L.ticketTimeOpen(t, 'today')) : L.ticketOpen(); },
    /* Les tickets réservés pour demain sur un départ : ceux des autres passagers (exemple) et les miens */
    ticketsFor(lineId, time, day) {
      day = day || 'tomorrow';
      const list = day === 'today' ? [] : D.tickets.filter(t => t.lineId === lineId && t.times.includes(time)).map(t => t.who);
      S().tickets.forEach(t => { if (t.lineId === lineId && t.status === 'booked' && (t.day || 'tomorrow') === day && t.times.includes(time)) list.push(S().student); });
      return list;
    },
    /* Les tickets jour prennent seulement les places que les abonnés laissent libres */
    ticketSeats(line, time, day) { return L.seatPlan(line, time, day).free; },
    /* Mon crédit (F CFA) et mes listes d'attente */
    credit() { return S().credit || 0; },
    waits() { return S().waits || (S().waits = []); },
    myWait(lineId, time) { return L.waits().find(w => w.lineId === lineId && w.time === time && w.status !== 'done') || null; },
    /* Le plan des places d'un départ de demain.
       rows : les rangées de sièges, de l'avant vers l'arrière (la première est à côté du chauffeur) ;
       free : le nombre de places libres, une fois comptés les abonnés, les autres tickets et le mien.
       Exemple pour 14 places : 2 à l'avant, puis 3, 3, 3 et 3 au fond. Les places n'ont pas de numéro. */
    seatPlan(line, time, day) {
      day = day || 'tomorrow';
      const n = line.seats, rows = [[1, 2]];
      let k = 3;
      while (n - k + 1 > 4) { rows.push([k, k + 1, k + 2]); k += 3; }
      const last = [];
      for (; k <= n; k++) last.push(k);
      if (last.length) rows.push(last);
      const freed = L.waits().filter(w => w.lineId === line.id && w.time === time && w.status === 'offered').length;   // une place rendue (liste d'attente)
      const others = Math.max(0, Math.min(n, L.subscribers(line.id).length + (day === 'today' ? 0 : D.tickets.filter(t => t.lineId === line.id && t.times.includes(time)).length)) - freed);
      const mine = S().tickets.some(t => t.lineId === line.id && t.status === 'booked' && (t.day || 'tomorrow') === day && t.times.includes(time));
      return { rows, free: Math.max(0, n - others - (mine ? 1 : 0)) };
    },
    myTicket() { return S().tickets.find(t => t.status === 'booked') || null; },

    /* ---------- Distances ---------- */
    /* Le trajet réel entre un point relais et une université : { route, km, minutes }.
       « minutes » : le temps de conduite calculé sur la carte, plus les arrêts et une marge,
       arrondi à 5 min près (exemple : 12 min de conduite → 25 min annoncées). */
    path(relayId, univId) {
      const t = D.geo.trajets[relayId + '-' + univId];
      if (t) return { route: t.route, km: t.km, minutes: Math.max(15, Math.round((t.minutes * .9 + 14) / 5) * 5) };
      // Pas de trajet calculé pour cette école : on prend celui d'une université voisine (à moins de 3 km), et on finit tout droit.
      // Exemple : l'IIT, au VITIB, est à 2 km de l'IUGB.
      const to = L.univ(univId).pos;
      let near = null, gap = 3000;
      D.universities.forEach(u => {
        const k = D.geo.trajets[relayId + '-' + u.id];
        if (k && u.id !== univId && U.dist(u.pos, to) < gap) { gap = U.dist(u.pos, to); near = k; }
      });
      if (near) {
        const km = near.km + gap * 1.3 / 1000;
        return { route: near.route.concat([to]), km: km, minutes: Math.max(15, Math.round((near.minutes * .9 + 14 + gap * 1.3 / 500) / 5) * 5) };
      }
      // Sinon : on suit le trajet connu (depuis ce point relais) qui passe le plus près de la destination,
      // jusqu'à son point le plus proche, puis on finit tout droit. Exemple : Yopougon → Plateau suit la route de l'UFHB.
      let best = null;
      Object.keys(D.geo.trajets).forEach(key => {
        if (key.indexOf(relayId + '-') !== 0) return;
        D.geo.trajets[key].route.forEach((pt, i) => {
          const g = U.dist(pt, to);
          if (!best || g < best.gap) best = { route: D.geo.trajets[key].route, i: i, gap: g };
        });
      });
      if (best && best.i > 0) {
        const route = best.route.slice(0, best.i + 1).concat([to]), k = (U.pathLength(route) + best.gap * .3) / 1000;
        return { route: route, km: k, minutes: Math.max(15, Math.round((k * 2.2 + 14) / 5) * 5) };
      }
      const pts = [L.relay(relayId).pos, to], km = U.pathLength(pts) * 1.3 / 1000;      // trajet inconnu : à vol d'oiseau, un peu rallongé
      return { route: pts, km: km, minutes: Math.max(15, Math.round(km * 2.6 / 5) * 5) };
    },

    /* Les universités où va au moins une ligne publiée : ce sont celles qu'on montre sur la carte et dans les filtres */
    servedUnivs() {
      const ids = S().lines.filter(l => l.status === 'published').map(l => l.univId);
      return D.universities.filter(u => ids.includes(u.id));
    },
    km(relayId, univId) { return Math.max(1, Math.round(L.path(relayId, univId).km)); },

    /* À quelle distance de chez l'étudiant se trouve un point relais ? À pied, on compte 75 mètres par minute. */
    walkTo(relay) {
      const st = S().student, demo = D.demoHome;
      const known = relay.id === demo.relayId && st.home[0] === demo.pos[0] && st.home[1] === demo.pos[1];
      const m = known ? U.pathLength(demo.walk) : U.dist(st.home, relay.pos) * 1.3;                       // on ne marche jamais tout droit
      const km = m / 1000, min = Math.max(2, Math.round(m / 75));
      return { path: known ? demo.walk : [st.home, relay.pos], km: km, min: min, text: km < 1.5 ? min + ' min à pied' : 'à ' + String(Math.round(km * 10) / 10).replace('.', ',') + ' km' };
    },

    /* Le prix au mois est fixé par l'application, selon la distance : une zone de prix par tranche de kilomètres
       (voir priceZones dans js/config.js). Le même trajet coûte donc le même prix avec tous les chauffeurs. */
    zone(km) { const z = App.config.priceZones; return z.find(x => km < x.under) || z[z.length - 1]; },
    zoneOf(line) { return L.zone(L.km(line.relayId, line.univId)); },
    fixedPrice(relayId, univId) { return L.zone(L.km(relayId, univId)).month; },

    /* ---------- Montée en route ----------
       Un passager qui est loin du point relais, mais près du trajet, peut monter en route.
       Chaque ligne a donc quelques arrêts sur son trajet. Dans la maquette, on les calcule :
       on avance le long de la route et on garde les quartiers traversés, espacés d'au moins 1,5 km.
       Un arrêt : { id, name, pos, at (0 = point relais, 1 = arrivée), km, offset (minutes après le départ) }.
       Le chauffeur peut refuser les montées en route pour une ligne (line.enRoute === false). */
    stops(line) {
      if (!line || line.enRoute === false || !line.route || line.route.length < 2) return [];
      const places = (App.geo && App.geo.places || []).filter(p => p.rank >= 2);
      const nearest = (pos, rank, max) => { let best = null; places.forEach(p => { if (p.rank !== rank) return; const d = Math.hypot(p.x - pos[0], p.y - pos[1]); if (d < max) { max = d; best = { p, d }; } }); return best; };
      const tidy = n => n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()) : n;   // « RESIDENCE X » devient « Residence X »
      const key = line.id + '|' + line.route.length + '|' + line.minutes + '|' + places.length + '|' + (App.geo && App.geo.poiCells ? 1 : 0);
      if (stopCache[key]) return stopCache[key];
      const total = U.pathLength(line.route), relay = L.relay(line.relayId), found = {};
      if (total < 3000) return stopCache[key] = [];
      for (let m = Math.max(1200, total * .12); m <= total * .86; m += 300) {
        const pos = U.pointAt(line.route, m / total).pos;
        const hit = nearest(pos, 2, 900) || nearest(pos, 3, 650);    // un quartier à moins de 900 m de la route, sinon un lieu-dit à moins de 650 m
        if (hit && hit.p.name !== relay.name && (!found[hit.p.name] || hit.d < found[hit.p.name].d)) found[hit.p.name] = { name: tidy(hit.p.name), m, d: hit.d, pos };
      }
      let list = Object.keys(found).map(k => found[k]).sort((a, b) => a.m - b.m);
      const gap = Math.max(1200, total / 5.5), kept = [];
      list.forEach(c => { if (!kept.length || c.m - kept[kept.length - 1].m >= gap) kept.push(c); });
      list = kept.slice(0, 3);                                      // 3 arrêts au plus : la liste reste courte
      // Aucun nom de quartier le long du trajet : on prend un repère connu tout près (école, pharmacie, commerce), sinon la distance
      if (!list.length) {
        const used = {};
        list = (total < 5000 ? [.35, .7] : [.3, .55, .78]).map(f => {
          const pos = U.pointAt(line.route, f).pos;
          const poi = App.geo && App.geo.poisNear ? App.geo.poisNear(pos[0], pos[1], 450).filter(p => p[3] && !used[p[3]]).sort((a, b) => U.dist([a[1], a[2]], pos) - U.dist([b[1], b[2]], pos))[0] : null;
          if (poi) used[poi[3]] = 1;
          return { name: poi ? tidy(poi[3]) : 'Km ' + String(Math.round(f * total / 100) / 10).replace('.', ',') + ' du trajet', m: f * total, pos };
        });
      }
      return stopCache[key] = list.map(c => ({
        id: 'e' + Math.round(c.m), name: c.name, pos: c.pos, at: c.m / total,
        km: Math.round(c.m / 100) / 10, offset: Math.max(2, Math.round(line.minutes * c.m / total))
      }));
    },
    /* L'arrêt en route que j'ai choisi sur cette ligne (null : je monte au point relais) */
    board(line) {
      const b = S().student && S().student.board;
      return b && line && b.lineId === line.id ? L.stops(line).find(s => s.id === b.stopId) || null : null;
    },
    setBoard(line, stopId) { S().student.board = stopId ? { lineId: line.id, stopId } : null; App.store.save(); },
    /* Où monte un passager de la liste du chauffeur ? (moi : mon choix ; les passagers d'exemple : leur numéro d'arrêt) */
    boardOf(person, line) {
      if (person.id === S().student.id) return L.board(line);
      return person.stop ? L.stops(line)[person.stop - 1] || null : null;
    },
    /* Mon trajet sur une ligne, dans un sens : où je monte, où je descends, combien de minutes après le départ
       du minicar je monte (startOff) et combien de temps je roule (rideMin). */
    tripPlan(line, kind) {
      const relay = L.relay(line.relayId), univ = L.univ(line.univId), b = L.board(line), aller = kind !== 'retour';
      const mine = b ? b.name : relay.name;
      return {
        stop: b, pickup: aller ? mine : univ.short, drop: aller ? univ.short : mine,
        startOff: aller && b ? b.offset : 0, rideMin: b ? Math.max(3, line.minutes - b.offset) : line.minutes
      };
    },
    /* La distance entre chez moi et un endroit de la carte. À pied, on compte 75 mètres par minute. */
    walkToPos(pos) {
      const m = U.dist(S().student.home, pos) * 1.3, km = m / 1000, min = Math.max(2, Math.round(m / 75));
      return { km, min, text: km < 1.5 ? min + ' min à pied' : 'à ' + String(Math.round(km * 10) / 10).replace('.', ',') + ' km' };
    },
    /* L'endroit de la ligne le plus près de chez moi : le point relais, ou un arrêt en route s'il est nettement plus près */
    closest(line) {
      let best = Object.assign({ stop: null }, L.walkTo(L.relay(line.relayId)));
      L.stops(line).forEach(s => { const w = L.walkToPos(s.pos); if (w.km < best.km - .3) best = Object.assign({ stop: s }, w); });
      return best;
    },

    /* ---------- Abonnés et places ---------- */
    subscribers(lineId) {
      const list = D.students.filter(s => s.lineId === lineId && !S().released.includes(s.id));
      const me = S().student;
      if (me.isNew && me.sub && me.sub.lineId === lineId) list.push(me);
      return list;
    },
    seatsLeft(line) { return Math.max(0, line.seats - L.subscribers(line.id).length); },

    /* Passagers d'un départ, avec leur état : confirmed | default | absent */
    passengers(line, time) {
      const subs = L.subscribers(line.id);
      const me = S().student;
      if (time === line.aller) {
        return subs.map(s => Object.assign({}, s, {
          presence: s.id === me.id ? me.presence.aller : (s.presence || 'default')
        }));
      }
      // Pour les retours : chaque étudiant prend le créneau proposé par son emploi du temps (simulé ici)
      const i = line.retours.indexOf(time);
      return subs.filter((s, n) => n % line.retours.length === i)
        .map(s => Object.assign({}, s, { presence: s.presence === 'absent' ? 'absent' : 'confirmed' }));
    },

    /* ---------- Horaires ---------- */
    /* Le bon retour pour un étudiant : le premier ramassage après la fin de ses cours.
       Exemple : il finit à 11:00, les retours sont 12:00 et 16:30 → on propose 12:00. */
    proposeReturn(line, endOfClass) {
      const end = U.toMin(endOfClass);
      return line.retours.slice().sort().find(t => U.toMin(t) >= end) || null;
    },

    minutesTo(time) { return U.toMin(time) - S().clock; },

    /* Prochain départ de l'étudiant connecté (la démo se passe un lundi) */
    nextDeparture() {
      const st = S().student;
      if (!st.sub) return null;
      const line = L.line(st.sub.lineId);
      if (!line) return null;
      const day = st.schedule.lun;
      const list = [{ kind: 'aller', time: line.aller }];
      const ret = day.on ? L.proposeReturn(line, day.end) : null;
      if (ret) list.push({ kind: 'retour', time: ret });
      const next = list.find(d => L.minutesTo(d.time) >= -App.config.rules.waitMax) || { kind: 'aller', time: line.aller, tomorrow: true };
      return L.describe(next, line);
    },

    /* Prochain départ d'une ligne, côté chauffeur */
    nextRun(line) {
      const all = [line.aller].concat(line.retours);
      const time = all.find(t => L.minutesTo(t) >= -App.config.rules.waitMax);
      return L.describe({ kind: time === line.aller || !time ? 'aller' : 'retour', time: time || line.aller, tomorrow: !time }, line);
    },

    describe(dep, line) {
      const r = App.config.rules;
      dep.line = line;
      dep.inMin = L.minutesTo(dep.time) + (dep.tomorrow ? 1440 : 0);
      dep.deadline = U.fromMin(U.toMin(dep.time) - r.confirmBefore);
      dep.canConfirm = dep.inMin >= r.confirmBefore;
      dep.leaveBy = U.fromMin(U.toMin(dep.time) + r.waitMax);
      return dep;
    },

    /* ---------- Chauffeur ---------- */
    driverLines(driverId) { return S().lines.filter(l => l.driverId === driverId); },

    driverMonth(driverId) {
      let gross = 0, subs = 0;
      L.driverLines(driverId).filter(l => l.status === 'published').forEach(l => {
        const n = L.subscribers(l.id).length;
        subs += n; gross += n * l.month;
      });
      return { gross, subs, commission: L.commission(gross), net: L.net(gross) };
    },

    /* Créneaux occupés d'une journée : [{ start, end, label, time, line }] */
    daySlots(driverId, dayId) {
      const slots = [];
      L.driverLines(driverId).filter(l => l.status === 'published' && l.days.includes(dayId)).forEach(l => {
        [l.aller].concat(l.retours).forEach(t => {
          const start = U.toMin(t) - (t === l.aller ? 20 : 10);      // temps pour rejoindre le point de départ
          slots.push({ start, end: U.toMin(t) + l.minutes + 5, time: t, line: l, label: t === l.aller ? 'Aller' : 'Retour' });
        });
      });
      return slots.sort((a, b) => a.start - b.start);
    },

    /* ---------- Administrateur ---------- */
    stats() {
      const s = S();
      const published = s.lines.filter(l => l.status === 'published');
      const gross = published.reduce((sum, l) => sum + L.subscribers(l.id).length * l.month, 0);
      return {
        students: D.students.length + (s.student.isNew ? 1 : 0),
        employees: D.students.filter(L.isEmployee).length,
        drivers: D.drivers.length + (s.driver.isNew ? 1 : 0),
        lines: published.length,
        trips: 331,
        punctuality: 94,
        commission: L.commission(gross),
        toValidate: s.queue.length,
        newReports: s.reports.filter(r => r.status === 'new').length
      };
    }
  };

  /* Une ligne d'exemple sans trajet enregistré (L6, vers le Plateau) reçoit ici son trajet calculé */
  D.lines.forEach(l => {
    if (l.route) return;
    const p = L.path(l.relayId, l.univId);
    l.route = p.route; l.minutes = p.minutes; l.approach = L.relay(l.relayId).approach;
  });
  /* Toutes les lignes d'exemple prennent le prix de leur zone */
  D.lines.forEach(l => { l.month = L.fixedPrice(l.relayId, l.univId); });
})();
