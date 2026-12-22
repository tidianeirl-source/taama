/* ==========================================================================
   ADMINISTRATEUR
   - a.home      tableau de bord (statistiques)
   - a.accounts  comptes à valider, a.account le dossier d'une personne
   - a.reports   signalements, a.report le détail
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  const isDriver = id => id.charAt(0) === 'd' || id === 'me-d';
  const person = id => isDriver(id) ? L.driver(id) : L.student(id);
  const fullName = p => p ? p.prenom + ' ' + p.nom : 'Compte supprimé';
  const REPORT_STATUS = { new: ['Nouveau', 'danger'], progress: ['En cours', 'warn'], done: ['Résolu', 'ok'] };

  /* Barre d'onglets du bas */
  function tabbar(active) {
    const st = L.stats();
    const tabs = [['a.home', 'grid', 'Tableau de bord', 0], ['a.accounts', 'shieldCheck', 'Comptes', st.toValidate], ['a.reports', 'flag', 'Signalements', st.newReports]];
    return '<nav class="tabbar" aria-label="Sections">' + tabs.map(t =>
      '<button data-go="' + t[0] + '" data-root data-anim="none"' + (t[0] === active ? ' aria-current="page"' : '') + '>' + icon(t[1]) + '<span>' + t[2] + '</span>' +
      (t[3] ? '<i class="count">' + t[3] + '</i>' : '') + '</button>').join('') + '</nav>';
  }

  /* ---------- Tableau de bord ---------- */
  App.screen('a.home', {
    live: true,
    render() {
      const st = L.stats();
      const ring = 2 * Math.PI * 30, fill = ring * st.punctuality / 100;
      return '<header class="head" style="padding:0 14px 0 20px"><span class="rowx grow" style="gap:10px">' + App.art.logo(32) + '<b style="font-size:17px">Administration</b></span>' +
        '<button class="iconbtn iconbtn--flat" data-go="settings" aria-label="Réglages">' + icon('settings') + '</button></header>' +
        '<div class="body"><h1 class="h1">Tableau de bord</h1><p class="muted" style="margin:4px 0 16px">' + esc(App.config.demoDay) + ' 2026</p>' +
        '<div class="stats"><button class="stat stat--accent" data-go="a.accounts" data-root data-anim="none" style="text-align:left"><div class="stat__val">' + st.toValidate + '</div><div class="stat__label">compte' + (st.toValidate > 1 ? 's' : '') + ' à valider</div></button>' +
        '<button class="stat" data-go="a.reports" data-root data-anim="none" style="text-align:left;background:var(--ink);color:var(--bg)"><div class="stat__val">' + st.newReports + '</div><div class="stat__label" style="color:inherit;opacity:.7">nouveau' + (st.newReports > 1 ? 'x' : '') + ' signalement' + (st.newReports > 1 ? 's' : '') + '</div></button></div>' +
        '<h2 class="section-title">La plateforme aujourd’hui</h2><div class="stats">' +
        '<div class="stat"><div class="stat__val">' + st.students + '</div><div class="stat__label">passagers inscrits, dont ' + st.employees + ' employés</div></div>' +
        '<div class="stat"><div class="stat__val">' + st.drivers + '</div><div class="stat__label">chauffeurs</div></div>' +
        '<div class="stat"><div class="stat__val">' + st.lines + '</div><div class="stat__label">lignes actives</div></div>' +
        '<div class="stat"><div class="stat__val">' + st.trips + '</div><div class="stat__label">trajets depuis 5 semaines</div></div>' +
        '<div class="stat stat--wide rowx" style="gap:16px"><svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label="Ponctualité ' + st.punctuality + ' %">' +
        '<circle cx="38" cy="38" r="30" fill="none" stroke="var(--surface-2)" stroke-width="9"/><circle cx="38" cy="38" r="30" fill="none" stroke="var(--ok)" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + fill + ' ' + ring + '" transform="rotate(-90 38 38)"/></svg>' +
        '<div><div class="stat__val">' + st.punctuality + ' %</div><div class="stat__label">des départs à l’heure (moins de 10 min de retard)</div></div></div>' +
        '<div class="stat stat--wide"><div class="stat__val">' + U.money(st.commission) + '</div><div class="stat__label">de commission ce mois, soit ' + Math.round(App.config.commissionRate * 100) + ' % des abonnements</div></div></div>' +
        '<h2 class="section-title">Offre entreprise</h2>' + ui.row({ icon: 'brief', title: esc(S().company.name), sub: S().company.employees.filter(e => e.active).length + ' salariés abonnés, ' + (S().company.paid ? 'facture payée' : 'facture en attente'), attrs: 'data-go="biz.dash"' }) +
        '<h2 class="section-title">Trajets par semaine</h2><div class="card">' + ui.bars(App.data.weeklyTrips.map(w => ({ label: w.w, value: w.n }))) + '</div></div>' + tabbar('a.home');
    }
  });

  /* ---------- Comptes à valider ---------- */
  App.screen('a.accounts', {
    live: true,
    render(ctx) {
      const tab = ctx.params.tab || 'pending';
      const queue = S().queue.filter(q => person(q.id));
      const sub = (q, p) => q.role === 'driver' ? 'Chauffeur, ' + esc(p.vehicle || 'minicar') : L.passengerLabel(p) + ', ' + esc(L.placeName(p));
      const verified = App.data.drivers.filter(d => d.verif === 'approved').map(d => ({ p: d, t: 'Chauffeur, ' + d.vehicle }))
        .concat(App.data.students.filter(s => s.verif === 'approved').slice(0, 8).map(s => ({ p: s, t: L.passengerLabel(s) + ', ' + L.placeName(s) })));
      return '<header class="head" style="padding:0 20px"><h1 class="h2">Comptes</h1></header><div class="body">' +
        '<div class="tabs" role="tablist"><button role="tab" data-act="tab" data-t="pending" aria-selected="' + (tab === 'pending') + '">À valider (' + queue.length + ')</button>' +
        '<button role="tab" data-act="tab" data-t="ok" aria-selected="' + (tab === 'ok') + '">Validés</button></div><div style="margin-top:8px">' +
        (tab === 'pending'
          ? (queue.length ? queue.map(q => { const p = person(q.id); return ui.row({ left: ui.avatar(p, 46), title: esc(fullName(p)), sub: sub(q, p) + '<br>Dossier envoyé : ' + esc(q.when), attrs: 'data-go="a.account" data-id="' + q.id + '" data-role="' + q.role + '"' }); }).join('')
            : '<div class="empty">' + icon('shieldCheck', 40) + '<b>Tout est à jour</b><span>Aucun compte n’attend de validation.</span></div>')
          : verified.map(v => ui.row({ left: ui.avatar(v.p, 46), title: esc(fullName(v.p)), sub: esc(v.t), right: ui.verified() })).join('')) +
        '</div></div>' + tabbar('a.accounts');
    },
    mount(ctx) {
      ctx.on('tab', btn => App.router.go('a.accounts', { tab: btn.dataset.t }, { root: true, anim: 'none' }));
    }
  });

  /* ---------- Dossier d'une personne ---------- */
  App.screen('a.account', {
    render(ctx) {
      const role = ctx.params.role, p = person(ctx.params.id);
      const mine = ctx.params.id === 'me-s' || ctx.params.id === 'me-d';
      const docs = L.docs(role, p).filter(d => !mine || (p.docs && p.docs[d.id]));
      const info = (a, b) => '<div class="rowx rowx--between" style="padding:7px 0"><span class="muted">' + a + '</span><b style="text-align:right">' + esc(b) + '</b></div>';
      return ui.head('Dossier') + '<div class="body"><div class="rowx" style="gap:16px">' + ui.avatar(p, 72) +
        '<div><h1 class="h2">' + esc(fullName(p)) + '</h1><div class="rowx" style="margin-top:6px;gap:6px">' + ui.chip(role === 'driver' ? 'Chauffeur' : L.passengerLabel(p), 'dark') + ui.chip('À valider', 'warn') + '</div></div></div>' +
        '<div class="card" style="margin-top:16px">' + (role === 'driver'
          ? info('Minicar', p.vehicle || '') + info('Plaque', p.plate || '') + info('Places', String(p.seats))
          : L.isEmployee(p) ? info('Entreprise', p.entreprise || '') + info('Poste', p.poste || '') + info('Lieu de travail', L.placeName(p))
            : info('Université', p.univOther || L.univ(p.univ).name) + info('Filière', p.filiere) + info('Niveau', p.niveau)) + '</div>' +
        '<h2 class="section-title">Documents envoyés (' + docs.length + ')</h2><div class="docgrid">' +
        docs.map(d => '<button data-act="zoom" data-id="' + d.id + '">' + App.art.doc(d.kind, p) + '<span>' + esc(d.label) + '</span></button>').join('') + '</div>' +
        '<p class="small muted" style="margin-top:12px">Touche un document pour l’agrandir. Vérifie que le nom, la photo et les dates correspondent.</p></div>' +
        '<div class="foot"><button class="btn" data-act="approve">' + icon('check', 20) + 'Valider le compte</button><button class="btn btn--soft" data-act="ask">Demander un nouveau document</button></div>';
    },
    mount(ctx) {
      const id = ctx.params.id, role = ctx.params.role, p = person(id);
      const mine = id === 'me-s' || id === 'me-d';
      const docs = L.docs(role, p);
      const done = msg => { S().queue = S().queue.filter(q => q.id !== id); App.store.save(); ui.toast(msg); App.back(); };

      ctx.on('zoom', btn => {
        const d = U.byId(docs, btn.dataset.id);
        ui.modal('<h2 class="h2" style="margin-bottom:14px">' + esc(d.label) + '</h2><div style="border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px var(--line)">' + App.art.doc(d.kind, p) + '</div>' +
          '<p class="small muted" style="margin-top:10px">Document simulé pour la maquette.</p><button class="btn btn--soft mt" data-close>Fermer</button>');
      });

      ctx.on('approve', () => {
        if (mine) { S()[role].verif = 'approved'; App.notify(role, { icon: 'shieldCheck', tone: 'ok', title: 'Compte validé', body: role === 'student' ? 'Tes documents sont vérifiés. Tu peux t’abonner à une ligne.' : 'Tes documents sont vérifiés. Tu peux publier tes lignes.' }); }
        done('Compte de ' + p.prenom + ' validé');
      });

      ctx.on('ask', () => {
        const reasons = ['Photo floue', 'Document expiré', 'Document incomplet', 'Nom différent'];
        ui.modal('<h2 class="h2">Quel document redemander ?</h2><div class="pills" style="margin:14px 0" id="ask-docs">' +
          docs.map((d, i) => '<button class="pill" data-act="pick" data-id="' + d.id + '" aria-pressed="' + (i === 1) + '">' + esc(d.label) + '</button>').join('') + '</div>' +
          '<span class="small muted" style="font-weight:650">Raison</span><div class="pills" style="margin:8px 0 18px" id="ask-why">' +
          reasons.map((r, i) => '<button class="pill" data-act="why" aria-pressed="' + (i === 0) + '">' + r + '</button>').join('') + '</div>' +
          '<button class="btn" data-act="send">Envoyer la demande</button>', {
          actions: {
            pick(b, m) { m.$$('#ask-docs .pill').forEach(x => x.setAttribute('aria-pressed', x === b)); },
            why(b, m) { m.$$('#ask-why .pill').forEach(x => x.setAttribute('aria-pressed', x === b)); },
            send(b, m) {
              const docId = m.$('#ask-docs [aria-pressed="true"]').dataset.id, d = U.byId(docs, docId);
              if (mine) {
                Object.assign(S()[role], { verif: 'rejected', rejectedDoc: docId, resent: false });
                App.notify(role, { icon: 'alert', tone: 'warn', title: 'Document à renvoyer', body: d.label + ' : ' + m.$('#ask-why [aria-pressed="true"]').textContent.toLowerCase() + '. Reprends la photo pour terminer la vérification.', go: 'kyc.pending' });
              }
              m.close();
              done('Demande envoyée à ' + p.prenom);
            }
          }
        });
      });
    }
  });

  /* ---------- Signalements ---------- */
  App.screen('a.reports', {
    live: true,
    render(ctx) {
      const f = ctx.params.f || 'all';
      const list = S().reports.filter(r => f === 'all' || r.status === f);
      const pill = (v, t) => '<button class="pill" data-act="filter" data-f="' + v + '" aria-pressed="' + (v === f) + '">' + t + '</button>';
      return '<header class="head" style="padding:0 20px"><h1 class="h2">Signalements</h1></header><div class="body">' +
        '<div class="pills pills--scroll">' + pill('all', 'Tous') + pill('new', 'Nouveaux') + pill('progress', 'En cours') + pill('done', 'Résolus') + '</div><div style="margin-top:8px">' +
        (list.length ? list.map(r => ui.row({
          icon: r.status === 'done' ? 'check' : 'flag', tone: REPORT_STATUS[r.status][1], title: esc(r.title),
          sub: esc(r.cat) + ', ' + esc(r.when), right: ui.chip(REPORT_STATUS[r.status][0], REPORT_STATUS[r.status][1]), attrs: 'data-go="a.report" data-id="' + r.id + '"', chevron: false
        })).join('') : '<div class="empty">' + icon('flag', 40) + '<b>Rien à afficher</b><span>Aucun signalement dans cette catégorie.</span></div>') +
        '</div></div>' + tabbar('a.reports');
    },
    mount(ctx) {
      ctx.on('filter', btn => App.router.go('a.reports', { f: btn.dataset.f }, { root: true, anim: 'none' }));
    }
  });

  /* ---------- Détail d'un signalement ---------- */
  App.screen('a.report', {
    render(ctx) {
      const r = U.byId(S().reports, ctx.params.id);
      const by = person(r.by), about = person(r.about), line = L.line(r.lineId);
      const who = (p, id, label) => ui.row({ left: ui.avatar(p || { id: id }, 44), title: esc(fullName(p)), sub: label + (isDriver(id) ? ', chauffeur' : ', ' + L.passengerLabel(p).toLowerCase()) });
      const next = r.status === 'new' ? '<button class="btn" data-act="take">Prendre en charge</button>'
        : r.status === 'progress' ? '<button class="btn" data-act="solve">' + icon('check', 20) + 'Marquer comme résolu</button>' : '';
      return ui.head('Signalement') + '<div class="body"><div class="rowx" style="gap:6px;margin-bottom:10px">' + ui.chip(r.cat, 'dark') + ui.chip(REPORT_STATUS[r.status][0], REPORT_STATUS[r.status][1]) + '</div>' +
        '<h1 class="h2">' + esc(r.title) + '</h1><p class="small muted" style="margin-top:4px">' + esc(r.when) + (line ? ', ligne ' + esc(L.lineName(line)) : '') + '</p>' +
        '<div class="card" style="margin:16px 0"><p>« ' + esc(r.text) + ' »</p></div>' +
        who(by, r.by, 'A signalé') + who(about, r.about, 'Personne concernée') + '</div>' +
        '<div class="foot">' + next + (r.status !== 'done' ? '<button class="btn btn--soft" data-act="warn">Envoyer un avertissement à ' + esc(about ? about.prenom : 'la personne') + '</button>' : ui.note('Signalement traité et clos.', 'ok', 'check')) + '</div>';
    },
    mount(ctx) {
      const r = U.byId(S().reports, ctx.params.id);
      const set = (status, msg) => { r.status = status; App.store.save(); ui.toast(msg); ctx.refresh(); };
      ctx.on('take', () => set('progress', 'Signalement pris en charge'));
      ctx.on('solve', () => set('done', 'Signalement résolu'));
      ctx.on('warn', () => { if (r.status === 'new') r.status = 'progress'; App.store.save(); ui.toast('Avertissement envoyé'); ctx.refresh(); });
    }
  });
})();
