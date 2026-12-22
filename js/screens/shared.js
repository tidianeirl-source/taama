/* ==========================================================================
   ÉCRANS COMMUNS À TOUS LES COMPTES
   - notifs    notifications
   - settings  réglages
   - help      aide et règles du service
   - chat      messagerie avec le chauffeur (numéro masqué)
   - call      appel via l'application (simulé)
   + deux fenêtres de sécurité : partage du trajet et bouton d'urgence
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const R = App.config.rules;

  /* Numéros d'urgence affichés dans la maquette. À VÉRIFIER avant la vraie application. */
  const EMERGENCY = [['Police secours', '110 ou 111'], ['Pompiers', '180'], ['SAMU', '185']];

  /* Le chauffeur avec qui l'étudiant échange : celui de sa ligne */
  function myDriver() {
    const sub = S().student.sub;
    return L.driver(sub ? L.line(sub.lineId).driverId : 'd1');
  }

  /* ---------- Notifications ---------- */
  App.screen('notifs', {
    live: true,
    render() {
      const list = S().notifs[S().role] || [];
      return ui.head('Notifications') + '<div class="body">' +
        (list.length ? list.map(n => ui.row({
          icon: n.icon, tone: n.tone,
          title: esc(n.title) + (n.unread ? ' <i class="newdot" aria-label="Nouveau"></i>' : ''),
          sub: esc(n.body), right: '<span class="small">' + esc(n.when) + '</span>',
          attrs: n.go ? 'data-go="' + n.go + '"' : '', chevron: false
        })).join('')
          : '<div class="empty">' + icon('bell', 40) + '<b>Aucune notification</b><span>Les rappels de départ et les messages importants arrivent ici.</span></div>') +
        '</div>';
    },
    mount(ctx) {
      // Une fois l'écran vu, les notifications ne sont plus « nouvelles »
      ctx.onLeave(() => { (S().notifs[S().role] || []).forEach(n => { n.unread = false; }); App.store.save(); });
    }
  });

  /* ---------- Réglages ---------- */
  App.screen('settings', {
    render() {
      const role = S().role, me = App.me(), st = S().student;
      const line = (ic, title, sub, right, attrs) => ui.row({ icon: ic, title: title, sub: sub, right: right, attrs: attrs, chevron: !right });
      const state = role === 'admin' ? 'Administrateur'
        : me.verif === 'approved' ? 'Compte vérifié' : me.verif === 'rejected' ? 'Document à renvoyer' : me.verif === 'pending' ? 'Vérification en cours' : 'Documents à envoyer';

      return ui.head('Réglages') + '<div class="body">' +
        '<div class="card rowx" style="gap:14px">' + ui.avatar(me, 58) + '<div class="grow"><b style="font-size:17px">' + esc(me.prenom + ' ' + me.nom) + '</b>' +
        '<div class="small muted">' + state + '</div></div>' + (role !== 'admin' && me.verif !== 'approved' ? '<button class="btn btn--s btn--dark" data-go="kyc.pending">Voir</button>' : '') + '</div>' +

        '<h2 class="section-title">Affichage</h2>' +
        line('moon', 'Mode sombre', 'Plus reposant le soir', ui.switch('dark', S().theme === 'dark', 'Mode sombre')) +

        (role === 'student' ? '<h2 class="section-title">Rappels avant le départ</h2>' +
          line('bell', R.reminders[0] + ' minutes avant', 'Avec le temps de marche jusqu’au point relais', ui.switch('r30', st.reminders.r30, 'Rappel 30 minutes avant')) +
          line('bell', R.reminders[1] + ' minutes avant', 'Dernier rappel pour partir', ui.switch('r10', st.reminders.r10, 'Rappel 10 minutes avant')) : '') +

        (role === 'admin' ? '' : '<h2 class="section-title">Le service</h2>' +
          line('shieldCheck', 'Les consignes', role === 'driver' ? 'Retard, attente, QR code, annulation' : 'Présence, attente, QR code, absences', '', 'data-go="rules"') +
          line('card', 'Ma carte', 'Carte virtuelle, carte physique NFC ou QR code', '', 'data-go="card"') +
          (role === 'student' ? line('ticket', 'Mes tickets jour', 'Un trajet à l’unité, la veille ou le jour même', '', 'data-go="s.tickets"') : '') +
          (role === 'student' && App.logic.isEmployee(st) ? line('brief', 'Offre entreprise', 'Ton employeur paie les abonnements de l’équipe', '', 'data-go="biz.offer"') : '')) +

        '<h2 class="section-title">Sécurité</h2>' +
        (role === 'student' ? line('share', 'Proche de confiance', esc(st.contact.name) + ', ' + esc(st.contact.phone), '', 'data-act="contact"') : '') +
        line('lock', 'Changer le mot de passe', '', '', 'data-go="auth.reset" data-from="settings"') +

        '<h2 class="section-title">Maquette</h2>' +
        line('swap', 'Changer de compte', 'Étudiant, employé, chauffeur ou administrateur', '', 'data-act="demo"') +
        line('doc', 'À propos du projet', 'Problème, solution, modèle économique', '', 'data-act="pitch"') +

        '<button class="btn btn--soft" data-act="logout" style="margin-top:22px;color:var(--danger)">' + icon('logout', 20) + 'Déconnexion</button>' +
        '<p class="small muted center" style="margin-top:14px">' + esc(App.config.appName) + ', maquette de démonstration<br>Carte : © les contributeurs d’OpenStreetMap</p></div>';
    },
    mount(ctx) {
      const flip = (btn, on) => btn.setAttribute('aria-checked', on ? 'true' : 'false');
      ctx.on('dark', btn => { const on = S().theme !== 'dark'; App.setTheme(on ? 'dark' : 'light'); flip(btn, on); });
      ['r30', 'r10'].forEach(k => ctx.on(k, btn => { const r = S().student.reminders; r[k] = !r[k]; App.store.save(); flip(btn, r[k]); }));
      ctx.on('demo', () => App.demo.open());
      ctx.on('pitch', () => App.pitch.open());
      ctx.on('logout', () => ui.confirm({ title: 'Se déconnecter ?', text: 'Tu pourras te reconnecter avec ton numéro ou ton e-mail.', yes: 'Me déconnecter', icon: 'logout', onYes: App.logout }));
      ctx.on('contact', () => {
        const c = S().student.contact;
        ui.modal('<h2 class="h2">Proche de confiance</h2><p class="muted" style="margin:6px 0 16px">Cette personne reçoit le lien de ton trajet quand tu le partages, et ton alerte en cas d’urgence.</p>' +
          ui.field({ label: 'Nom', id: 'c-name', value: c.name }) +
          '<button class="btn mt" data-act="save">Enregistrer</button>', {
          actions: { save(b, m) { c.name = m.$('#c-name').value.trim() || c.name; App.store.save(); m.close(); ui.toast('Proche de confiance enregistré'); ctx.refresh(); } }
        });
      });
    }
  });

  /* ---------- Aide : les règles du service et les questions fréquentes ---------- */
  App.screen('help', {
    render() {
      const rules = [
        ['check', 'Je confirme ma présence', 'Au moins ' + R.confirmBefore + ' minutes avant chaque départ. Pour l’aller du matin, les jours où tu as cours, tu es compté présent par défaut. Le chauffeur voit le nombre exact de passagers confirmés.'],
        ['bell', 'Deux rappels avant le départ', R.reminders[0] + ' minutes puis ' + R.reminders[1] + ' minutes avant, avec ton temps de marche jusqu’au point relais.'],
        ['clock', 'Le minicar attend ' + R.waitMax + ' minutes', 'Passé ce délai, le chauffeur part pour ne pas mettre les autres en retard.'],
        ['alert', R.absencesWarning + ' absences non signalées', 'Dans le même mois, tu reçois un avertissement et le chauffeur peut libérer ta place.'],
        ['route', 'Si le chauffeur est en retard', 'Plus de ' + R.lateNotice + ' minutes : tous les passagers sont prévenus. Plus de ' + R.lateFlag + ' minutes : le trajet est marqué « retard » et compte dans la note du chauffeur.'],
        ['calendar', 'Si le chauffeur annule', 'Il doit prévenir au moins 1 heure avant. Les jours annulés sont déduits de ton prochain abonnement.'],
        ['qr', 'Mon QR code à la montée', 'Chaque étudiant a un QR code personnel. Le chauffeur le scanne quand tu montes.']
      ];
      const faq = [
        ['Je finis les cours en dehors des horaires, comment je rentre ?', 'Tu prends le ramassage suivant. Exemple : tu finis le jeudi à 11 h, tu rentres avec le départ de 12 h ou de 12 h 30. Remplis ton emploi du temps dans « Mon abonnement » : l’application te propose le bon retour chaque jour.'],
        ['Quels sont les horaires ?', 'Aller le matin à ' + App.config.slots.aller.join(' ou ') + '. Retour le midi à ' + App.config.slots.midi.join(' ou ') + '. Retour le soir à ' + App.config.slots.soir.join(' ou ') + '. Chaque chauffeur choisit ses horaires parmi ces créneaux.'],
        ['Comment je paie ?', 'Par Mobile Money : Orange Money, MTN, Moov ou Wave. Tu choisis un abonnement à la semaine, au mois ou au semestre.'],
        ['Le chauffeur voit-il mon numéro ?', 'Non. Les messages et les appels passent par l’application. Ton numéro et le sien restent masqués.'],
        ['Pourquoi vérifier mon compte ?', 'Pour la sécurité de tous : chaque passager (étudiant ou employé) et chaque chauffeur envoie ses documents. Un badge « Vérifié » s’affiche quand tout est validé.']
      ];
      const item = (q, a, ic) => '<details class="faq"><summary>' + (ic ? '<span class="row__icon">' + icon(ic) + '</span>' : '') + '<span class="grow">' + esc(q) + '</span>' + icon('chevron', 18) + '</summary><p>' + esc(a) + '</p></details>';
      return ui.head('Aide') + '<div class="body"><h2 class="section-title" style="margin-top:0">Les règles du service</h2>' +
        rules.map(r => item(r[1], r[2], r[0])).join('') +
        '<h2 class="section-title">Questions fréquentes</h2>' + faq.map(f => item(f[0], f[1])).join('') +
        '<h2 class="section-title">Besoin de nous parler ?</h2><div class="card stack stack--s"><p class="muted">L’équipe répond tous les jours de 6 h à 20 h.</p>' +
        '<button class="btn btn--dark" data-act="support">' + icon('chat', 20) + 'Écrire à l’équipe</button></div></div>';
    },
    mount(ctx) {
      ctx.on('support', () => {
        ui.modal('<h2 class="h2">Écrire à l’équipe</h2><label class="field" style="margin-top:14px"><span class="field__label">Ton message</span>' +
          '<textarea class="textarea" id="sup-text" rows="4" placeholder="Explique ton problème en quelques mots"></textarea></label>' +
          '<button class="btn mt" data-act="send">Envoyer</button>', {
          actions: { send(b, m) { m.close(); ui.toast('Message envoyé. Réponse sous 2 heures.'); } }
        });
      });
    }
  });

  /* ---------- Messagerie avec le chauffeur ---------- */
  App.screen('chat', {
    cls: 'screen--chat',
    render() {
      const d = myDriver();
      const quick = ['J’arrive dans 2 minutes', 'Je serai en retard', 'Je ne viens pas aujourd’hui', 'Où es-tu ?'];
      return '<header class="head"><button class="iconbtn iconbtn--flat" data-back aria-label="Retour">' + icon('back', 24) + '</button>' +
        '<span class="rowx grow" style="gap:10px;min-width:0">' + ui.avatar(d, 38) + '<span style="min-width:0"><b style="display:block;line-height:1.2">' + esc(d.prenom + ' ' + d.nom) + '</b>' +
        '<span class="small muted">Chauffeur vérifié</span></span></span>' +
        '<button class="iconbtn iconbtn--flat" data-go="call" aria-label="Appeler via l’application">' + icon('phone') + '</button></header>' +
        '<div class="body chat" id="chat-list"></div>' +
        '<div class="chat__bar"><div class="pills pills--scroll" style="margin:0 -16px 10px;padding:0 16px">' + quick.map(q => '<button class="pill" data-act="quick">' + q + '</button>').join('') + '</div>' +
        '<form class="chat__form" id="chat-form"><input class="input" id="chat-input" placeholder="Écris un message" autocomplete="off" aria-label="Message">' +
        '<button class="iconbtn iconbtn--accent" type="submit" aria-label="Envoyer">' + icon('send') + '</button></form></div>';
    },
    mount(ctx) {
      const list = ctx.$('#chat-list'), input = ctx.$('#chat-input');
      let typing = false;

      function draw() {
        list.innerHTML = '<div class="note" style="margin-bottom:6px">' + icon('lock', 18) + '<span>Ton numéro reste masqué. Les messages passent par ' + esc(App.config.appName) + '.</span></div>' +
          S().chat.map(m => '<div class="bubble bubble--' + (m.from === 'me' ? 'me' : 'them') + '"><span>' + esc(m.text) + '</span><i>' + esc(m.when) + '</i></div>').join('') +
          (typing ? '<div class="bubble bubble--them bubble--typing" aria-label="Le chauffeur écrit"><b></b><b></b><b></b></div>' : '');
        list.scrollTop = list.scrollHeight;
      }

      function send(text) {
        text = text.trim();
        if (!text) return;
        S().chat.push({ from: 'me', text: text, when: U.fromMin(S().clock) });
        App.store.save();
        input.value = '';
        typing = true;
        draw();
        // Le faux serveur répond à la place du chauffeur
        App.api.driverReply(text).then(reply => {
          S().chat.push(reply);
          App.store.save();
          typing = false;
          if (list.isConnected) draw();
        });
      }

      ctx.on('quick', btn => send(btn.textContent));
      ctx.$('#chat-form').addEventListener('submit', e => { e.preventDefault(); send(input.value); });
      draw();
    }
  });

  /* ---------- Appel via l'application ---------- */
  App.screen('call', {
    cls: 'screen--call',
    render() {
      const d = myDriver();
      return '<div class="call"><div class="call__who">' + ui.avatar(d, 112) + '<h1 class="h1" style="margin-top:18px">' + esc(d.prenom + ' ' + d.nom) + '</h1>' +
        '<p class="call__state" id="call-state">Appel en cours de connexion…</p>' +
        '<p class="call__hint">' + icon('lock', 16) + 'Appel via ' + esc(App.config.appName) + ', numéros masqués</p></div>' +
        '<div class="call__btns"><button class="call__btn" data-act="mute" aria-pressed="false">' + icon('mic', 26) + '<span>Micro</span></button>' +
        '<button class="call__btn call__btn--end" data-back aria-label="Raccrocher">' + icon('phone', 30) + '</button>' +
        '<button class="call__btn" data-act="speaker" aria-pressed="false">' + icon('volume', 26) + '<span>Haut-parleur</span></button></div></div>';
    },
    mount(ctx) {
      const state = ctx.$('#call-state');
      let sec = 0;
      ctx.timeout(() => {
        state.textContent = '00:00';
        ctx.interval(() => { sec++; state.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }, 1000);   // mm:ss
      }, 2200);
      const toggle = btn => btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true');
      ctx.on('mute', toggle);
      ctx.on('speaker', toggle);
    }
  });

  /* ---------- Sécurité : partager son trajet avec un proche ---------- */
  ui.shareTrip = function (onChange) {
    const st = S().student;
    const body = () => '<span class="row__icon row__icon--info" style="width:52px;height:52px;border-radius:16px">' + icon('share', 26) + '</span>' +
      '<h2 class="h2" style="margin-top:12px">Partager mon trajet</h2>' +
      '<p class="muted" style="margin:6px 0 14px">Ton proche suit le minicar en direct sur une carte, jusqu’à ton arrivée.</p>' +
      ui.row({ left: ui.avatar({ id: 'contact', prenom: st.contact.name, nom: '' }, 44), title: esc(st.contact.name), sub: esc(st.contact.phone), right: ui.switch('toggle', st.share, 'Partager avec ' + st.contact.name) }) +
      (st.share ? ui.note('<strong>Partage actif.</strong> ' + esc(st.contact.name) + ' a reçu le lien par SMS.', 'ok', 'check') : '') +
      '<div class="stack stack--s mt"><button class="btn btn--soft" data-act="copy">' + icon('doc', 20) + 'Copier le lien du trajet</button><button class="btn" data-close>Terminé</button></div>';
    ui.modal(body(), {
      actions: {
        toggle(b, m) {
          st.share = !st.share;
          App.store.save();
          m.set(body());
          ui.toast(st.share ? 'Trajet partagé avec ' + st.contact.name : 'Partage arrêté', st.share ? 'share' : 'close');
          if (onChange) onChange();
        },
        copy() {
          try { navigator.clipboard.writeText('https://taama.example/suivi/AYA-4821').catch(() => {}); } catch (e) { /* presse-papiers indisponible */ }
          ui.toast('Lien copié');
        }
      }
    });
  };

  /* ---------- Sécurité : bouton d'urgence ---------- */
  ui.emergency = function () {
    const role = S().role;
    const who = role === 'student' ? S().student.contact.name + ' et l’équipe ' + App.config.appName : 'l’équipe ' + App.config.appName;
    const numbers = '<div class="card" style="margin-top:14px">' + EMERGENCY.map(n => '<div class="rowx rowx--between" style="padding:6px 0"><span>' + n[0] + '</span><b class="num" style="font-size:18px">' + n[1] + '</b></div>').join('') + '</div>';
    ui.modal('<span class="row__icon row__icon--danger" style="width:52px;height:52px;border-radius:16px">' + icon('sos', 26) + '</span>' +
      '<h2 class="h2" style="margin-top:12px">Urgence</h2><p class="muted" style="margin-top:6px">Envoie ta position à ' + esc(who) + '. Si tu es en danger, appelle tout de suite les secours.</p>' + numbers +
      '<div class="stack stack--s mt"><button class="btn btn--danger" data-act="alert">' + icon('alert', 20) + 'Envoyer une alerte</button><button class="btn btn--soft" data-close>Annuler</button></div>', {
      actions: {
        alert(b, m) {
          m.set('<div class="center stack" style="align-items:center;padding:10px 0"><span class="row__icon row__icon--ok pop" style="width:64px;height:64px;border-radius:50%">' + icon('check', 32) + '</span>' +
            '<h2 class="h2">Alerte envoyée</h2><p class="muted">' + esc(who.charAt(0).toUpperCase() + who.slice(1)) + ' ' + (role === 'student' ? 'ont' : 'a') + ' reçu ta position et les informations du minicar. Quelqu’un te rappelle dans la minute.</p></div>' +
            numbers + '<button class="btn mt" data-close>Fermer</button>');
        }
      }
    });
  };
})();
