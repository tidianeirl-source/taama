/* ==========================================================================
   INSCRIPTION ET CONNEXION
   Numéro de téléphone + code SMS (simulé), ou e-mail + mot de passe.
   Écrans « Mot de passe oublié » et « Changer le mot de passe ».
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;

  /* Crée un compte tout neuf (non vérifié) pour la personne qui s'inscrit */
  App.startSignup = function (contact) {
    const role = (S().signup && S().signup.role) || 'student';
    if (role === 'student') {
      const demo = App.store.demoStudent();
      S().student = Object.assign(demo, {
        id: 'me-s', isNew: true, verif: 'none', prenom: 'Fatou', nom: 'Diabaté', g: 'f', birth: '2007-05-22',
        univ: 'ufhb', filiere: 'Informatique', niveau: 'Licence 1', quartier: 'Riviera Palmeraie',
        sub: null, absences: 0, docs: {}, contact: { name: 'Papa', phone: '05 •• •• •• 40' }
      }, contact);
      // Un nouveau compte n'a encore ni trajet, ni paiement, ni notification
      S().trips = []; S().payments = []; S().notifs.student = []; S().tickets = [];
      // Un employé : mêmes écrans, mais une entreprise et un poste à la place des études
      if (S().signup && S().signup.kind === 'employee') Object.assign(S().student, {
        kind: 'employee', prenom: 'Rachelle', nom: 'Ettien', birth: '1996-02-11', univ: 'plateau', entreprise: '', poste: '', filiere: '', niveau: '',
        commune: 'Yopougon', quartier: 'Yopougon Siporex', home: App.store.demoEmployee().home, walkMin: 6
      });
    } else {
      S().driver = Object.assign(App.store.demoDriver(), {
        id: 'me-d', isNew: true, verif: 'none', prenom: 'Seydou', nom: 'Traoré', g: 'm',
        vehicle: 'Toyota HiAce', plate: '5512 KG 01', seats: 14, docs: {}
      }, contact);
    }
    S().role = role;
    S().signup = null;
    App.store.save();
    App.go('kyc', { step: 0 }, { root: true, anim: 'push' });
  };

  /* ---------- Numéro de téléphone ---------- */
  App.screen('auth.phone', {
    cls: 'screen--hero',
    render() {
      const driver = S().signup && S().signup.role === 'driver';
      return '<div class="authhero"><div id="authmap"></div><button class="iconbtn" data-back aria-label="Retour">' + icon('back', 22) + '</button></div>' +
        '<div class="body" style="padding-top:20px"><h1 class="h1">Ton numéro de téléphone</h1>' +
        '<p class="lead" style="margin:6px 0 18px">On t’envoie un code par SMS pour vérifier que c’est bien toi.</p>' +
        '<div class="input-group"><span class="input-prefix"><i class="flag-ci"></i>+225</span>' +
        '<input class="input" id="phone-input" type="tel" inputmode="numeric" autocomplete="tel-national" value="07 08 45 12 30" placeholder="07 00 00 00 00" aria-label="Numéro de téléphone"></div>' +
        '<button class="btn" data-act="send" style="margin-top:12px">Recevoir le code</button>' +
        '<div class="or"><span>ou</span></div>' +
        '<button class="btn btn--soft" data-go="auth.email">' + icon('mail', 20) + 'Continuer avec un e-mail</button>' +
        '<p class="legal">Compte ' + (driver ? 'chauffeur' : S().signup && S().signup.kind === 'employee' ? 'employé' : 'étudiant') + '. <button class="linklike" data-back>Changer de profil</button><br>' +
        'En continuant, tu acceptes de recevoir un SMS de vérification. Dans cette maquette, aucun SMS ne part vraiment.</p></div>';
    },
    mount(ctx) {
      // Le plan du réseau, en haut de l'écran. On laisse libre la place de l'heure (en haut) et du bouton retour (à gauche).
      const hero = ctx.$('.authhero');
      ctx.onLeave(App.Map.network(ctx.$('#authmap'), { top: Math.min(54, hero.clientHeight * .26), bottom: 18, left: Math.min(64, hero.clientWidth * .16), right: 22 }).destroy);
      ctx.on('send', btn => {
        const phone = ctx.$('#phone-input').value.trim();
        if (phone.replace(/\D/g, '').length < 8) { ui.toast('Entre un numéro à 10 chiffres', 'alert'); return; }
        btn.disabled = true; btn.textContent = 'Envoi du code…';
        App.api.sendCode(phone).then(r => App.go('auth.otp', { phone, code: r.code, len: r.len }))
          .catch(e => { ui.toast(e.message, 'alert'); btn.disabled = false; btn.textContent = 'Recevoir le code'; });
      });
    }
  });

  /* ---------- Code reçu par SMS, avec clavier numérique ---------- */
  App.screen('auth.otp', {
    render(ctx) {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
      return ui.head('') +
        '<div class="body"><h1 class="h1">Entre le code reçu</h1>' +
        '<p class="lead" style="margin:8px 0 28px">Envoyé par SMS au +225 ' + esc(ctx.params.phone || '07 08 45 12 30') + '</p>' +
        '<div class="otp" aria-label="Code à ' + (ctx.params.len || 4) + ' chiffres">' + Array.from({ length: ctx.params.len || 4 }, () => '<span class="otp__box"></span>').join('') + '</div>' +
        '<p class="small muted" style="margin-top:20px" id="otp-status">Tu n’as rien reçu ? <button class="linklike" data-act="resend">Renvoyer le code</button></p></div>' +
        '<div class="keypad">' + keys.map(k => k === '' ? '<span></span>'
          : '<button data-act="key" data-k="' + k + '"' + (k === 'del' ? ' class="is-ghost" aria-label="Effacer"' : '') + '>' + (k === 'del' ? icon('back', 24) : k) + '</button>').join('') + '</div>';
    },
    mount(ctx) {
      let code = '', verified = false;
      const LEN = ctx.params.len || 4, envoye = ctx.params.code || '4821';          // avec le vrai serveur : 6 chiffres, vérifiés par lui
      const boxes = ctx.$$('.otp__box');
      const paint = () => boxes.forEach((b, i) => {
        b.textContent = code[i] || '';
        b.classList.toggle('is-filled', i < code.length);
        b.classList.toggle('is-active', i === code.length);
      });
      const check = () => {
        if (code.length < LEN || verified) return;
        verified = true;
        App.api.verifyCode(ctx.params.phone, code).then(() => {
          ctx.$('#otp-status').innerHTML = '<span class="chip chip--ok">' + icon('check', 14) + 'Code vérifié</span>';
          ctx.timeout(() => App.startSignup({ phone: ctx.params.phone }), 800);
        }).catch(e => { verified = false; code = ''; paint(); ui.toast(e.message, 'alert'); });
      };
      const sms = () => ctx.timeout(() => ui.push({
        app: 'Messages', icon: 'chat', title: 'Nouveau SMS', body: 'Ton code ' + App.config.appName + ' est ' + envoye + '. Ne le partage avec personne.',
        onTap() { code = envoye; paint(); check(); }
      }), 1300);

      ctx.on('key', btn => {
        if (code.length >= LEN && btn.dataset.k !== 'del') return;
        code = btn.dataset.k === 'del' ? code.slice(0, -1) : code + btn.dataset.k;
        paint(); check();
      });
      ctx.on('resend', () => { ui.toast('Code renvoyé'); sms(); });
      paint();
      sms();
    }
  });

  /* ---------- Inscription par e-mail ---------- */
  App.screen('auth.email', {
    render() {
      return ui.head('') +
        '<div class="body"><h1 class="h1">Crée ton compte</h1><p class="lead" style="margin:8px 0 24px">Avec ton e-mail et un mot de passe.</p>' +
        '<div class="stack">' +
        ui.field({ label: 'E-mail', id: 'em', type: 'email', value: 'fatou.diabate@exemple.ci', attrs: 'autocomplete="email"' }) +
        ui.field({ label: 'Mot de passe', id: 'pw1', type: 'password', value: 'campus2026', attrs: 'autocomplete="new-password"' }) +
        ui.field({ label: 'Confirme le mot de passe', id: 'pw2', type: 'password', value: 'campus2026', attrs: 'autocomplete="new-password"' }) +
        '</div><p class="small muted" style="margin-top:14px">8 caractères au minimum.</p></div>' +
        '<div class="foot"><button class="btn" data-act="create">Créer mon compte</button></div>';
    },
    mount(ctx) {
      ctx.on('create', btn => {
        const em = ctx.$('#em').value.trim(), p1 = ctx.$('#pw1').value, p2 = ctx.$('#pw2').value;
        if (!/.+@.+\..+/.test(em)) return ui.toast('Vérifie ton adresse e-mail', 'alert');
        if (p1.length < 8) return ui.toast('Mot de passe trop court : 8 caractères au minimum', 'alert');
        if (p1 !== p2) return ui.toast('Les deux mots de passe sont différents', 'alert');
        btn.disabled = true; btn.textContent = 'Création du compte…';
        App.api.checkPassword().then(() => App.startSignup({ email: em }));
      });
    }
  });

  /* ---------- Connexion ---------- */
  App.screen('auth.login', {
    render(ctx) {
      const role = ctx.params.role || 'student';
      return ui.head('') +
        '<div class="body"><h1 class="h1">Content de te revoir</h1><p class="lead" style="margin:8px 0 22px">Connecte-toi à ton compte.</p>' +
        '<div class="tabs" role="tablist" style="margin-bottom:18px">' +
        '<button role="tab" data-act="role" data-role="student" aria-selected="' + (role === 'student') + '">Étudiant</button>' +
        '<button role="tab" data-act="role" data-role="employee" aria-selected="' + (role === 'employee') + '">Employé</button>' +
        '<button role="tab" data-act="role" data-role="driver" aria-selected="' + (role === 'driver') + '">Chauffeur</button></div>' +
        '<div class="stack">' +
        ui.field({ label: 'E-mail ou téléphone', id: 'lg-id', value: role === 'driver' ? '05 44 21 87 09' : role === 'employee' ? 'adama.bamba@exemple.ci' : 'aya.kouame@exemple.ci', attrs: 'autocomplete="username"' }) +
        ui.field({ label: 'Mot de passe', id: 'lg-pw', type: 'password', value: 'campus2026', attrs: 'autocomplete="current-password"' }) +
        '</div><button class="btn btn--text" data-go="auth.forgot" style="width:auto;margin-top:6px">Mot de passe oublié ?</button></div>' +
        '<div class="foot"><button class="btn" data-act="login">Me connecter</button>' +
        '<button class="btn btn--text" data-act="admin">Connexion administrateur</button></div>';
    },
    mount(ctx) {
      let role = ctx.params.role || 'student';
      ctx.on('role', btn => { App.router.go('auth.login', { role: btn.dataset.role }, { replace: true, anim: 'none' }); });
      ctx.on('login', btn => {
        if (!ctx.$('#lg-pw').value) return ui.toast('Entre ton mot de passe', 'alert');
        btn.disabled = true; btn.textContent = 'Connexion…';
        App.api.checkPassword().then(() => App.useDemoAccount(role));
      });
      ctx.on('admin', () => App.login('admin'));
    }
  });

  /* ---------- Mot de passe oublié ---------- */
  App.screen('auth.forgot', {
    render() {
      return ui.head('') +
        '<div class="body" id="fg-body"><h1 class="h1">Mot de passe oublié</h1>' +
        '<p class="lead" style="margin:8px 0 24px">Indique ton e-mail : on t’envoie un lien pour choisir un nouveau mot de passe.</p>' +
        ui.field({ label: 'E-mail', id: 'fg-em', type: 'email', value: 'aya.kouame@exemple.ci', attrs: 'autocomplete="email"' }) + '</div>' +
        '<div class="foot" id="fg-foot"><button class="btn" data-act="send">Recevoir le lien</button></div>';
    },
    mount(ctx) {
      ctx.on('send', btn => {
        const em = ctx.$('#fg-em').value.trim();
        if (!/.+@.+\..+/.test(em)) return ui.toast('Vérifie ton adresse e-mail', 'alert');
        btn.disabled = true; btn.textContent = 'Envoi…';
        ctx.timeout(() => {
          ctx.$('#fg-body').innerHTML = '<div class="fade-up" style="padding-top:30px"><span class="row__icon row__icon--accent" style="width:64px;height:64px;border-radius:20px">' + icon('mail', 30) + '</span>' +
            '<h1 class="h1" style="margin-top:20px">Regarde tes e-mails</h1><p class="lead" style="margin-top:8px">Un lien a été envoyé à <b>' + esc(em) + '</b>. Il reste valable 30 minutes.</p>' +
            '<p class="small muted" style="margin-top:16px">Dans la maquette, aucun e-mail ne part vraiment : le bouton ci-dessous joue le rôle du lien.</p></div>';
          ctx.$('#fg-foot').innerHTML = '<button class="btn" data-go="auth.reset" data-from="link">Ouvrir le lien reçu</button><button class="btn btn--text" data-back>Retour à la connexion</button>';
        }, 1100);
      });
    }
  });

  /* ---------- Changer le mot de passe ---------- */
  App.screen('auth.reset', {
    render(ctx) {
      const fromSettings = ctx.params.from === 'settings';
      return ui.head('') +
        '<div class="body"><h1 class="h1">Changer le mot de passe</h1><p class="lead" style="margin:8px 0 24px">Choisis un mot de passe que tu n’utilises nulle part ailleurs.</p>' +
        '<div class="stack">' +
        (fromSettings ? ui.field({ label: 'Mot de passe actuel', id: 'rs-old', type: 'password', value: 'campus2026', attrs: 'autocomplete="current-password"' }) : '') +
        ui.field({ label: 'Nouveau mot de passe', id: 'rs-1', type: 'password', value: '', placeholder: '8 caractères au minimum', attrs: 'autocomplete="new-password"' }) +
        ui.field({ label: 'Confirme le nouveau mot de passe', id: 'rs-2', type: 'password', value: '', attrs: 'autocomplete="new-password"' }) +
        '</div><ul class="checks" id="rs-rules"><li data-r="len">8 caractères au minimum</li><li data-r="num">Au moins un chiffre</li><li data-r="same">Les deux mots de passe sont identiques</li></ul></div>' +
        '<div class="foot"><button class="btn" data-act="save" disabled>Changer le mot de passe</button></div>';
    },
    mount(ctx) {
      const a = ctx.$('#rs-1'), b = ctx.$('#rs-2'), btn = ctx.$('[data-act="save"]');
      const rules = () => ({ len: a.value.length >= 8, num: /\d/.test(a.value), same: a.value.length > 0 && a.value === b.value });
      const paint = () => {
        const r = rules();
        ctx.$$('#rs-rules li').forEach(li => li.classList.toggle('is-ok', r[li.dataset.r]));
        btn.disabled = !(r.len && r.num && r.same);
      };
      a.addEventListener('input', paint); b.addEventListener('input', paint);
      ctx.on('save', () => {
        btn.disabled = true; btn.textContent = 'Enregistrement…';
        App.api.checkPassword().then(() => {
          ui.toast('Mot de passe changé');
          if (ctx.params.from === 'settings') App.back();
          else App.go('auth.login', {}, { root: true });
        });
      });
    }
  });
})();
