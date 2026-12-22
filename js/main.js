/* ==========================================================================
   DÉMARRAGE DE L'APPLICATION
   Ce fichier est chargé en dernier : il règle la taille du téléphone à
   l'écran, branche les clics communs à tous les écrans, puis ouvre le
   premier écran.
   ========================================================================== */

(function () {
  const U = App.util;
  const S = () => App.state;
  let k = 1;

  /* Échelle du cadre de téléphone sur ordinateur (1 = taille réelle) */
  App.scale = () => k;
  function fitPhone() {
    const mobile = window.matchMedia('(max-width: 600px)').matches;
    k = mobile ? 1 : U.clamp(Math.min((window.innerHeight - 60) / 844, (window.innerWidth - 40) / 390), .4, 1);
    document.documentElement.style.setProperty('--k', k);
  }

  /* ---------- Thème et barre d'état ---------- */
  App.applyTheme = function () { document.documentElement.dataset.mode = S().theme; };
  App.setTheme = function (mode) { S().theme = mode; App.store.save(); App.applyTheme(); };

  App.statusbar = function () {
    document.getElementById('statusbar').innerHTML = '<span>' + U.fromMin(S().clock) + '</span><span class="sb-icons">' +
      '<svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2.500" width="3" height="9.500" rx="1"/><rect x="15" width="3" height="12" rx="1"/></svg>' +
      '<svg width="26" height="12" viewBox="0 0 26 12" fill="none"><rect x=".7" y=".7" width="21.600" height="10.600" rx="3.300" stroke="currentColor" stroke-width="1.400" opacity=".5"/><rect x="2.500" y="2.500" width="15" height="7" rx="1.800" fill="currentColor"/><rect x="23.500" y="4" width="2" height="4" rx="1" fill="currentColor" opacity=".5"/></svg></span>';
  };

  /* L'heure est simulée : on la change depuis le menu Démo pour jouer un scénario */
  App.setClock = function (time) {
    S().clock = typeof time === 'string' ? U.toMin(time) : time;
    App.store.save();
    App.statusbar();
  };

  /* ---------- Comptes ---------- */
  App.login = function (role) {
    S().role = role;
    App.store.save();
    App.go(App.homeScreen(role), {}, { root: true });
  };

  App.logout = function () {
    S().role = null;
    App.store.save();
    App.go('role', {}, { root: true });
  };

  /* Ouvre un des comptes de démonstration déjà remplis */
  App.useDemoAccount = function (who) {
    // « employee » n'est pas un rôle à part : c'est le compte passager, avec kind: 'employee'
    const role = who === 'employee' ? 'student' : who;
    if (role === 'student') {
      const cur = S().student;
      if (cur.isNew || (cur.kind || 'student') !== who) App.store.usePassenger(who);
    }
    if (role === 'driver' && S().driver.isNew) S().driver = App.store.demoDriver();
    S().queue = S().queue.filter(q => !(q.id === 'me-s' && role === 'student') && !(q.id === 'me-d' && role === 'driver'));
    App.login(role);
  };

  /* ---------- Colonne de gauche, sur ordinateur ---------- */
  function side() {
    document.getElementById('side').innerHTML =
      '<div class="side__brand">' + App.art.logo(54) + '<span class="side__name">' + U.esc(App.config.appName) + '</span></div>' +
      '<h2 class="side__title">Ta place dans le minicar, chaque jour.</h2>' +
      '<p class="side__text">Maquette cliquable du projet. Comptes, SMS, paiements et suivi du minicar sont simulés.</p>' +
      '<div class="side__actions"><button class="side__link" id="open-pitch">' + App.icon('doc', 19) + 'Présentation du projet</button>' +
      '<button class="side__link side__link--ghost" id="open-cards">' + App.icon('card', 19) + 'Cartes NFC et QR code</button>' +
      '<button class="side__link side__link--ghost" id="open-scan">' + App.icon('nfc', 19) + 'Tester la lecture des cartes</button></div>';
    document.getElementById('open-pitch').addEventListener('click', () => App.pitch.open());
    document.getElementById('open-cards').addEventListener('click', () => App.cardsPage.open());
    document.getElementById('open-scan').addEventListener('click', () => App.demo.scanTest());
  }

  /* ---------- Clics communs à tous les écrans ----------
     data-go="écran"  ouvre un écran (les autres data-xxx deviennent ses paramètres)
     data-back        revient en arrière */
  function wireClicks() {
    document.getElementById('phone').addEventListener('click', e => {
      const back = e.target.closest('[data-back]');
      if (back) { App.back(); return; }
      const go = e.target.closest('[data-go]');
      if (go) {
        const params = Object.assign({}, go.dataset);
        const name = params.go; delete params.go;
        const opts = { root: 'root' in params, replace: 'replace' in params, anim: params.anim };
        delete params.root; delete params.replace; delete params.anim; delete params.act;
        App.go(name, params, opts);
      }
    });

    // Menu Démo : touche D, petit point en bas à droite, ou 3 appuis rapides en haut à gauche du téléphone
    document.addEventListener('keydown', e => {
      if (/input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'd' || e.key === 'D') App.demo.toggle();
      if (e.key === 'Escape') { App.ui.closeAll(); App.pitch.close(); }
    });
    document.getElementById('demo-btn').addEventListener('click', () => App.demo.toggle());
    let taps = 0, tapTimer = null;
    document.getElementById('demo-hotzone').addEventListener('click', () => {
      taps++;
      clearTimeout(tapTimer);
      if (taps >= 3) { taps = 0; App.demo.toggle(); } else tapTimer = setTimeout(() => { taps = 0; }, 600);
    });
  }

  /* ---------- Démarrage ---------- */
  App.store.load();
  App.applyTheme();
  fitPhone();
  window.addEventListener('resize', fitPhone);
  App.statusbar();
  side();
  wireClicks();

  const role = S().role;
  if (role) {
    App.go(App.homeScreen(role), {}, { root: true });
    // Une vérification était en cours avant le rechargement : on la relance
    if (role !== 'admin' && S()[role].verif === 'pending') App.api.startVerification(role);
  } else {
    App.go('splash', {}, { root: true });
  }
  App.serveur.demarrer();

  /* ---------- Appli installable ----------
     Sur une page en https (ou en localhost), le navigateur peut installer la maquette comme une appli : icône, plein écran, marche sans connexion.
     Pas dans une page intégrée (l'aperçu en ligne), où le navigateur l'interdit. */
  if ('serviceWorker' in navigator && window.top === window && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', e => {          // Chrome et Edge : on propose l'installation par un bouton
      e.preventDefault();
      const b = document.createElement('button');
      b.id = 'installer'; b.textContent = 'Installer l’appli Taama';
      b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom, 0px));z-index:60;font:600 14px/1 system-ui,sans-serif;padding:12px 18px;border-radius:999px;border:0;color:#000;background:#FFC72C;box-shadow:0 6px 20px rgba(0,0,0,.25)';
      b.addEventListener('click', () => { b.remove(); e.prompt(); });
      document.body.appendChild(b);
      setTimeout(() => b.remove(), 20000);          // il ne reste pas en travers de l'écran
    });
    window.addEventListener('appinstalled', () => { const b = document.getElementById('installer'); if (b) b.remove(); });
  }          // si le vrai serveur répond, la maquette s'en sert ; sinon tout reste simulé
})();
