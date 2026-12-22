/* ==========================================================================
   LE FAUX SERVEUR
   Dans la maquette, rien ne part sur Internet : chaque fonction attend un
   court instant puis répond comme le ferait un vrai serveur.
   Pour passer à la vraie application, c'est CE fichier qu'on remplace par de
   vrais appels (envoi de SMS, vérification des documents, paiement Mobile
   Money, messagerie). Le reste du code ne change pas.
   ========================================================================== */

(function () {
  const S = () => App.state;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let verifTimer = null;

  App.api = {

    /* Envoi du code par SMS (simulé : le code est toujours 4821) */
    sendCode(phone) {
      return wait(1400).then(() => ({ code: '4821' }));
    },

    /* Connexion ou création de compte */
    checkPassword() { return wait(700).then(() => ({ ok: true })); },

    /* Envoi des documents : le compte passe « en cours de vérification » */
    submitKyc(role) {
      const acc = S()[role];
      acc.verif = 'pending';
      if (acc.rejectedDoc) { acc.resent = true; acc.rejectedDoc = null; }
      if (!S().queue.some(q => q.id === acc.id)) S().queue.unshift({ id: acc.id, role, when: 'À l’instant' });
      App.store.save();
      App.api.startVerification(role);
      return wait(600);
    },

    /* La vérification « prend » quelques secondes, puis le résultat tombe */
    startVerification(role, delay) {
      clearTimeout(verifTimer);
      verifTimer = setTimeout(() => App.api.finishVerification(role), delay || 9000);
    },

    finishVerification(role, outcome) {
      const acc = S()[role];
      if (!acc || acc.verif !== 'pending') return;
      clearTimeout(verifTimer);
      const result = outcome || S().demoOutcome;

      if (result === 'rejected' && !acc.resent) {
        const docs = App.logic.docs(role, acc);
        const doc = docs.find(d => d.id === 'carte_verso' || d.id === 'assurance' || d.id === 'badge');
        acc.verif = 'rejected';
        acc.rejectedDoc = doc.id;
        App.notify(role, {
          icon: 'alert', tone: 'warn', title: 'Document à renvoyer',
          body: doc.label + ' : la photo est floue. Reprends-la pour terminer la vérification.', go: 'kyc.pending'
        });
      } else {
        acc.verif = 'approved';
        S().queue = S().queue.filter(q => q.id !== acc.id);
        App.notify(role, {
          icon: 'shieldCheck', tone: 'ok', title: 'Compte validé',
          body: role === 'student' ? 'Tes documents sont vérifiés. Tu peux t’abonner à une ligne.' : 'Tes documents sont vérifiés. Tu peux publier tes lignes.'
        });
      }
      App.store.save();
      App.router.refreshLive();
    },

    /* Paiement Mobile Money (simulé) */
    pay(amount, operatorId) {
      return wait(2800).then(() => ({ ok: true, ref: 'TM-' + String(Date.now()).slice(-8) }));
    },

    /* Réponse automatique du chauffeur dans la messagerie */
    driverReply(text) {
      const t = text.toLowerCase();
      let reply = 'Bien reçu, merci.';
      if (t.includes('retard') || t.includes('minute') || t.includes('arrive')) reply = 'D’accord, je t’attends. Je pars au plus tard 5 minutes après l’heure prévue.';
      else if (t.includes('viens pas') || t.includes('absent')) reply = 'C’est noté, merci d’avoir prévenu.';
      else if (t.includes('où') || t.includes('ou es')) reply = 'J’arrive au point relais dans quelques minutes.';
      return wait(1700).then(() => ({ from: 'driver', text: reply, when: App.util.fromMin(S().clock) }));
    }
  };

  /* Ajoute une notification à un compte, et l'affiche tout de suite si c'est le compte ouvert */
  App.notify = function (role, n) {
    const item = Object.assign({ id: 'n' + Date.now(), when: 'À l’instant', unread: true }, n);
    S().notifs[role].unshift(item);
    App.store.save();
    if (S().role === role) App.ui.push(item);
  };
})();
