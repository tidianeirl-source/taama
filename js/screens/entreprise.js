/* ==========================================================================
   OFFRE ENTREPRISE
   Une entreprise paie les abonnements de plusieurs salariés en une fois.
   - biz.offer  la présentation de l'offre, avec un petit calcul du prix
   - biz.dash   le tableau de bord : la liste des salariés, la facture du mois
   L'entreprise d'exemple (Nimba Conseil) est dans js/data/people.js, et son
   état (qui est abonné, facture payée ou non) dans App.state.company.
   La remise vient de js/config.js (company) : c'est un exemple pour la maquette.
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const C = App.config.company;
  const pct = Math.round(C.discount * 100);

  /* La facture du mois : la somme des abonnements des salariés actifs, moins la remise à partir de 5 salariés */
  function bill(co) {
    const active = co.employees.filter(e => e.active);
    const gross = active.reduce((sum, e) => sum + ((L.line(e.lineId) || {}).month || 0), 0);
    const discount = active.length >= C.minEmployees ? Math.round(gross * C.discount) : 0;
    return { n: active.length, gross, discount, net: gross - discount };
  }

  /* ---------- Présentation de l'offre ---------- */
  App.screen('biz.offer', {
    render() {
      const avg = 17000;
      return ui.head('Offre entreprise') +
        '<div class="body"><h1 class="h1">Le transport de tes équipes, en une seule facture</h1>' +
        '<p class="lead" style="margin:8px 0 18px">L’entreprise paie les abonnements. Les salariés montent dans le minicar de leur quartier, avec leur carte ou leur téléphone.</p>' +
        ui.row({ icon: 'doc', title: 'Une facture par mois', sub: 'Tous les abonnements réunis, payés en une fois.' }) +
        ui.row({ icon: 'users', title: 'Un tableau de bord', sub: 'Ajouter un salarié, en retirer un, suivre les places.' }) +
        ui.row({ icon: 'card', title: 'Des cartes au logo de l’entreprise', sub: 'Carte premium NFC pour chaque salarié.' }) +
        ui.row({ icon: 'coins', title: pct + ' % de remise dès ' + C.minEmployees + ' salariés', sub: 'Exemple pour la maquette, à fixer avec les chauffeurs.' }) +
        '<h2 class="section-title">Estimer le prix</h2><div class="card"><div class="rowx rowx--between"><span class="muted">Nombre de salariés</span><div class="stepper">' +
        '<button class="iconbtn iconbtn--soft" data-act="less" aria-label="Moins de salariés">' + icon('minus') + '</button><span class="stepper__val" id="bz-n">8</span>' +
        '<button class="iconbtn iconbtn--soft" data-act="more" aria-label="Plus de salariés">' + icon('plus') + '</button></div></div>' +
        '<div class="rowx rowx--between" style="margin-top:14px"><span class="muted" id="bz-detail"></span><b class="num" id="bz-total" style="font-size:22px"></b></div>' +
        '<p class="small muted" style="margin-top:8px">Calcul avec un abonnement moyen de ' + U.money(avg) + ' par mois et par salarié.</p></div></div>' +
        '<div class="foot"><button class="btn" data-go="biz.dash">Voir le tableau de bord d’exemple</button><button class="btn btn--soft" data-act="quote">Demander un devis</button></div>';
    },
    mount(ctx) {
      const avg = 17000, el = ctx.$('#bz-n');
      const paint = () => {
        const n = Number(el.textContent), gross = n * avg, cut = n >= C.minEmployees ? Math.round(gross * C.discount) : 0;
        ctx.$('#bz-total').textContent = U.money(gross - cut) + ' par mois';
        ctx.$('#bz-detail').textContent = cut ? 'Remise de ' + pct + ' % comprise' : 'Remise à partir de ' + C.minEmployees;
      };
      const step = d => { el.textContent = U.clamp(Number(el.textContent) + d, 2, 60); paint(); };
      ctx.on('less', () => step(-1));
      ctx.on('more', () => step(1));
      ctx.on('quote', () => ui.modal('<h2 class="h2">Demander un devis</h2><p class="muted" style="margin:6px 0 16px">On te rappelle sous 48 heures. Dans la maquette, rien n’est envoyé.</p><div class="stack">' +
        ui.field({ label: 'Entreprise', id: 'q-name', value: '', placeholder: 'Nom de l’entreprise' }) +
        ui.field({ label: 'Personne à contacter', id: 'q-who', value: '', placeholder: 'Nom et fonction' }) +
        ui.field({ label: 'Téléphone', id: 'q-tel', type: 'tel', value: '', placeholder: '07 00 00 00 00' }) + '</div>' +
        '<button class="btn mt" data-act="send">Envoyer la demande</button>', {
        actions: {
          send(b, m) {
            if (!m.$('#q-name').value.trim()) return ui.toast('Indique le nom de l’entreprise', 'alert');
            m.close(); ui.toast('Demande de devis envoyée');
          }
        }
      }));
      paint();
    }
  });

  /* ---------- Tableau de bord de l'entreprise ---------- */
  App.screen('biz.dash', {
    live: true,
    render() {
      const co = S().company, b = bill(co), place = L.univ(co.place);
      return ui.head('Espace entreprise') +
        '<div class="body"><div class="rowx" style="gap:14px"><span class="bizlogo">' + esc(co.name.split(/\s+/).slice(0, 2).map(w => w[0]).join('')) + '</span>' +
        '<div class="grow" style="min-width:0"><h1 class="h2">' + esc(co.name) + '</h1><p class="small muted">' + esc(co.sector) + (place ? ', ' + esc(place.short) : '') + '<br>' + esc(co.contact) + '</p></div></div>' +
        '<div class="stats" style="margin-top:16px"><div class="stat stat--accent"><div class="stat__val">' + b.n + '</div><div class="stat__label">salarié' + (b.n > 1 ? 's' : '') + ' abonné' + (b.n > 1 ? 's' : '') + ' sur ' + co.employees.length + '</div></div>' +
        '<div class="stat"><div class="stat__val" style="font-size:22px">' + U.money(b.net) + '</div><div class="stat__label">par mois' + (b.discount ? ', remise de ' + pct + ' % comprise' : '') + '</div></div></div>' +
        '<div class="card" style="margin-top:10px"><div class="rowx rowx--between"><span><b>Facture de décembre</b><span class="small muted" style="display:block">' +
        (co.paid ? 'Payée, abonnements actifs jusqu’au ' + esc(co.paidUntil) : 'À payer : la liste des salariés a changé') + '</span></span>' + (co.paid ? ui.chip('Payée', 'ok', 'check') : ui.chip('À payer', 'warn')) + '</div>' +
        (co.paid ? '' : '<button class="btn" data-act="pay" style="margin-top:12px">Payer ' + U.money(b.net) + '</button>') + '</div>' +
        '<h2 class="section-title">Salariés</h2>' +
        co.employees.map(e => {
          const line = L.line(e.lineId);
          return '<div class="pax"><div class="rowx">' + ui.avatar(e, 44) + '<div class="grow" style="min-width:0"><b>' + esc(e.prenom + ' ' + e.nom) + '</b>' +
            '<span class="small muted" style="display:block">' + esc(e.poste) + (line ? ', ' + esc(L.lineName(line)) : '') + '</span></div>' +
            ui.switch('emp-' + e.id, e.active, 'Abonnement de ' + e.prenom).replace('data-act="emp-' + e.id + '"', 'data-act="toggle" data-id="' + e.id + '"') + '</div></div>';
        }).join('') +
        '<p class="small muted" style="margin-top:10px">Le bouton à droite active ou suspend l’abonnement d’un salarié. Le changement compte sur la prochaine facture.</p></div>' +
        '<div class="foot"><button class="btn" data-act="add">' + icon('plus', 20) + 'Ajouter un salarié</button><button class="btn btn--soft" data-act="cards">' + icon('card', 20) + 'Voir la carte entreprise</button></div>';
    },
    mount(ctx) {
      const co = S().company;
      const changed = msg => { co.paid = false; App.store.save(); ui.toast(msg); ctx.refresh(); };
      ctx.on('toggle', btn => {
        const e = U.byId(co.employees, btn.dataset.id);
        e.active = !e.active;
        changed(e.active ? 'Abonnement de ' + e.prenom + ' activé' : 'Abonnement de ' + e.prenom + ' suspendu');
      });
      ctx.on('cards', () => App.cardsPage.open());
      ctx.on('pay', () => {
        const b = bill(co);
        const m = ui.modal('<div class="center stack" style="padding:10px 0 6px"><h2 class="h2">Paiement de la facture</h2><p class="muted">' + b.n + ' abonnements, ' + U.money(b.net) + '. Paiement simulé : rien n’est débité.</p>' +
          '<div class="spinner" style="margin:8px auto"></div></div>', { dismiss: false });
        App.api.pay(b.net, 'entreprise').then(() => { co.paid = true; App.store.save(); m.close(); ui.toast('Facture payée'); ctx.refresh(); });
      });
      ctx.on('add', () => {
        const lines = S().lines.filter(l => l.status === 'published');
        ui.modal('<h2 class="h2">Ajouter un salarié</h2><div class="stack" style="margin-top:14px">' +
          ui.field({ label: 'Prénom', id: 'e-prenom', value: '' }) + ui.field({ label: 'Nom', id: 'e-nom', value: '' }) +
          ui.field({ label: 'Poste', id: 'e-poste', value: '', placeholder: 'Exemple : Commercial' }) +
          ui.select({ label: 'Ligne', id: 'e-line', value: 'L6', options: lines.map(l => ({ v: l.id, t: L.lineName(l) + ', ' + U.money(l.month) })) }) + '</div>' +
          '<button class="btn mt" data-act="save">Ajouter</button>', {
          actions: {
            save(b, m) {
              const prenom = m.$('#e-prenom').value.trim(), nom = m.$('#e-nom').value.trim();
              if (!prenom || !nom) return ui.toast('Indique le prénom et le nom', 'alert');
              co.employees.push({ id: 'c' + Date.now(), prenom, nom, poste: m.$('#e-poste').value.trim() || 'Salarié', lineId: m.$('#e-line').value, active: true });
              m.close();
              changed(prenom + ' est ajouté à la prochaine facture');
            }
          }
        });
      });
    }
  });
})();
