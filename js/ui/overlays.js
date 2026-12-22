/* ==========================================================================
   CE QUI S'AFFICHE PAR-DESSUS LES ÉCRANS
   Fenêtre qui monte du bas, message bref, notification, menu latéral,
   et le comportement du panneau qu'on tire avec le doigt.
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const layer = () => document.getElementById('overlays');
  let opened = [];          // fenêtres et menu ouverts
  let pushEl = null, pushTimer = null, toastEl = null, toastTimer = null;

  /* ---------- Fenêtre qui monte du bas ----------
     opts.actions : { nom: fonction } appelées par les éléments data-act="nom"
     opts.full : plein écran ; opts.dismiss === false : on ne ferme pas en touchant le fond */
  ui.modal = function (html, opts) {
    opts = opts || {};
    const el = document.createElement('div');
    el.className = 'modal' + (opts.full ? ' modal--full' : '') + (opts.cls ? ' ' + opts.cls : '');
    el.innerHTML = '<div class="modal__backdrop" data-close></div><div class="modal__panel" role="dialog" aria-modal="true">' + html + '</div>';
    layer().appendChild(el);
    void el.offsetWidth;
    requestAnimationFrame(() => el.classList.add('is-open'));

    const api = {
      el,
      $: sel => el.querySelector(sel),
      $$: sel => Array.from(el.querySelectorAll(sel)),
      set(newHtml) { el.querySelector('.modal__panel').innerHTML = newHtml; },
      close() {
        if (api.closed) return;
        api.closed = true;
        opened = opened.filter(o => o !== api);
        el.classList.remove('is-open');
        setTimeout(() => el.remove(), 400);
        if (opts.onClose) opts.onClose();
      }
    };
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a && opts.actions && opts.actions[a.dataset.act]) { opts.actions[a.dataset.act](a, api); return; }
      if (e.target.closest('[data-close]') && (opts.dismiss !== false || !e.target.classList.contains('modal__backdrop'))) api.close();
    });
    opened.push(api);
    return api;
  };

  /* Petite fenêtre de confirmation (remplace les « alert » du navigateur) */
  ui.confirm = function (o) {
    return ui.modal(
      '<div class="stack">' + (o.icon ? '<span class="row__icon row__icon--' + (o.tone || 'accent') + '" style="width:52px;height:52px;border-radius:16px">' + icon(o.icon, 26) + '</span>' : '') +
      '<h2 class="h2">' + esc(o.title) + '</h2>' + (o.text ? '<p class="muted">' + o.text + '</p>' : '') + (o.extra || '') +
      '<div class="stack stack--s mt"><button class="btn' + (o.danger ? ' btn--danger' : '') + '" data-act="yes">' + esc(o.yes || 'Confirmer') + '</button>' +
      (o.no === false ? '' : '<button class="btn btn--soft" data-close>' + esc(o.no || 'Annuler') + '</button>') + '</div></div>',
      { actions: { yes(btn, m) { m.close(); if (o.onYes) o.onYes(); } } }
    );
  };

  /* ---------- Message bref en bas de l'écran ---------- */
  ui.toast = function (text, ic) {
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    const el = toastEl = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = icon(ic || 'check', 18) + '<span>' + esc(text) + '</span>';
    layer().appendChild(el);
    void el.offsetWidth;
    requestAnimationFrame(() => el.classList.add('is-open'));
    toastTimer = setTimeout(() => { el.classList.remove('is-open'); setTimeout(() => el.remove(), 350); }, 2600);
  };

  /* ---------- Notification qui descend du haut de l'écran ---------- */
  ui.push = function (n) {
    if (pushEl) pushEl.remove();
    clearTimeout(pushTimer);
    const el = pushEl = document.createElement('button');
    el.className = 'push';
    el.innerHTML = '<span class="push__icon">' + icon(n.icon || 'bell', 20) + '</span>' +
      '<span class="grow"><span class="push__app" style="display:block">' + esc(n.app || App.config.appName) + '</span>' +
      '<span class="push__title" style="display:block">' + esc(n.title) + '</span><span class="push__body" style="display:block">' + esc(n.body || '') + '</span></span>';
    const hide = () => { el.classList.remove('is-open'); setTimeout(() => el.remove(), 450); };
    el.addEventListener('click', () => { hide(); if (n.onTap) n.onTap(); else if (n.go) App.go(n.go, n.params || {}); });
    layer().appendChild(el);
    void el.offsetWidth;
    requestAnimationFrame(() => el.classList.add('is-open'));
    pushTimer = setTimeout(hide, n.stay || 6000);
  };

  /* ---------- Menu latéral ---------- */
  const MENUS = {
    student: [
      ['home', 'Accueil', 's.home', true], ['bus', 'Mon abonnement', 's.sub'], ['route', 'Mes trajets', 's.trips'],
      ['ticket', 'Tickets jour', 's.tickets'], ['card', 'Ma carte', 'card'],
      ['wallet', 'Portefeuille', 's.wallet'], ['bell', 'Notifications', 'notifs'], ['settings', 'Réglages', 'settings'], ['help', 'Aide', 'help']
    ],
    driver: [
      ['home', 'Accueil', 'd.home', true], ['route', 'Mes lignes', 'd.lines'], ['users', 'Passagers', 'd.passengers'],
      ['coins', 'Recettes', 'd.revenue'], ['calendar', 'Calendrier', 'd.calendar'], ['card', 'Ma carte', 'card'], ['bell', 'Notifications', 'notifs'],
      ['settings', 'Réglages', 'settings'], ['help', 'Aide', 'help']
    ]
  };

  /* Trois raccourcis en haut du menu */
  const TILES = {
    student: [['help', 'Aide', 'help'], ['wallet', 'Portefeuille', 's.wallet'], ['route', 'Trajets', 's.trips']],
    driver: [['help', 'Aide', 'help'], ['coins', 'Recettes', 'd.revenue'], ['calendar', 'Calendrier', 'd.calendar']]
  };

  ui.drawer = function () {
    const role = App.state.role, me = App.me();
    const unread = (App.state.notifs[role] || []).filter(n => n.unread).length;
    const el = document.createElement('div');
    el.className = 'drawer';
    el.innerHTML = '<div class="drawer__backdrop" data-close></div><nav class="drawer__panel" aria-label="Menu">' +
      '<div class="drawer__head"><div class="grow"><div class="drawer__name">' + esc(me.prenom + ' ' + me.nom) + '</div><div class="rowx" style="gap:6px;flex-wrap:wrap">' +
      (me.verif === 'approved' ? ui.chip(role === 'driver' ? (me.g === 'f' ? 'Chauffeuse vérifiée' : 'Chauffeur vérifié') : App.logic.passengerLabel(me) + (me.g === 'f' ? ' vérifiée' : ' vérifié'), '', 'shieldCheck')
        : ui.chip(me.verif === 'rejected' ? 'Document à renvoyer' : 'Vérification en cours', 'warn', 'clock')) +
      (me.rating ? ui.chip(String(me.rating).replace('.', ','), '', 'star') : '') +
      '</div></div>' + ui.avatar(me, 64) + '</div>' +
      '<div class="drawer__tiles">' + (TILES[role] || []).map(t => '<button class="drawer__tile" data-nav="' + t[2] + '">' + icon(t[0], 24) + '<span>' + t[1] + '</span></button>').join('') + '</div>' +
      '<div class="drawer__nav">' +
      (MENUS[role] || []).map(m => '<button class="drawer__item" data-nav="' + m[2] + '"' + (m[3] ? ' data-root="1"' : '') + '>' + icon(m[0]) + '<span>' + m[1] + '</span>' +
        (m[2] === 'notifs' && unread ? '<span class="chip chip--danger">' + unread + '</span>' : '') + '</button>').join('') +
      '<div class="drawer__sep"></div><button class="drawer__item drawer__item--out" data-nav="logout">' + icon('logout') + '<span>Déconnexion</span></button>' +
      '</div><div class="drawer__foot">' + esc(App.config.appName) + ', maquette de démonstration</div></nav>';
    layer().appendChild(el);
    void el.offsetWidth;
    requestAnimationFrame(() => el.classList.add('is-open'));

    const api = {
      close() {
        if (api.closed) return;
        api.closed = true;
        opened = opened.filter(o => o !== api);
        el.classList.remove('is-open');
        setTimeout(() => el.remove(), 400);
      }
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { api.close(); return; }
      const item = e.target.closest('[data-nav]');
      if (!item) return;
      const to = item.dataset.nav;
      api.close();
      if (to === 'logout') {
        ui.confirm({ title: 'Se déconnecter ?', text: 'Tu pourras te reconnecter avec ton numéro ou ton e-mail.', yes: 'Me déconnecter', icon: 'logout', onYes: App.logout });
      } else if (item.dataset.root) {
        if (App.router.current.name !== to) App.go(to, {}, { root: true });
      } else App.go(to);
    });
    opened.push(api);
    return api;
  };

  ui.closeAll = function () { opened.slice().forEach(o => o.close()); };

  /* ---------- Panneau du bas : on peut le tirer vers le bas pour voir la carte ----------
     opts.peek : hauteur visible quand il est replié ; opts.onMove(hauteurVisible) */
  ui.sheet = function (el, opts) {
    opts = opts || {};
    const handle = el.querySelector('.sheet__handle');
    let open = !!opts.open, startY = null;
    // hauteur de carte cachée par le panneau (pour cadrer la carte au-dessus)
    const visible = () => (el.offsetParent ? el.offsetParent.clientHeight - el.offsetTop : el.offsetHeight);
    function apply() {
      el.classList.toggle('is-open', open);
      if (handle) handle.setAttribute('aria-expanded', open);
      if (opts.onMove) { opts.onMove(visible()); setTimeout(() => opts.onMove(visible()), 460); }
    }
    const toggle = () => { open = !open; apply(); };

    if (handle) {
      handle.addEventListener('pointerdown', e => { startY = e.clientY; });
      handle.addEventListener('pointerup', e => {
        if (startY === null) return;
        const dy = (e.clientY - startY) / App.scale();
        startY = null;
        if (Math.abs(dy) < 8) toggle(); else { open = dy < 0; apply(); }
      });
      handle.addEventListener('pointercancel', () => { startY = null; });
    }
    // Toucher le résumé (hors boutons) ouvre ou referme le détail
    el.addEventListener('click', e => {
      if (e.target.closest('.sheet__sum') && !e.target.closest('button, a, [data-go], [data-act]')) toggle();
    });
    requestAnimationFrame(apply);
    return {
      update: apply,
      expand() { open = true; apply(); },
      collapse() { open = false; apply(); },
      visible
    };
  };
})();
