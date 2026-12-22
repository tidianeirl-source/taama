/* ==========================================================================
   L'ÉTAT DE L'APPLICATION
   Tout ce qui change pendant qu'on utilise la maquette est rangé dans un seul
   objet : App.state. Il est sauvegardé dans le navigateur pour survivre à un
   rechargement de la page. Dans la vraie application, ces informations
   viendront du serveur.
   ========================================================================== */

(function () {
  const U = App.util;
  const KEY = 'taama-maquette-v2';      // v2 : la démonstration se passe à Grand-Bassam (les anciennes sauvegardes ne sont plus lues)

  /* Compte étudiant de démonstration : Aya, déjà vérifiée et abonnée */
  function demoStudent() {
    return {
      id: 'e01', kind: 'student', isNew: false, verif: 'approved', rejectedDoc: null, resent: false,
      prenom: 'Aya', nom: 'Kouamé', g: 'f', birth: '2006-03-14',
      univ: 'iit', filiere: 'Génie logiciel', niveau: 'Licence 2',
      quartier: 'Grand-Bassam', home: App.data.demoHome.pos.slice(), walkMin: App.data.demoHome.walkMin,
      sub: { lineId: 'L1', plan: 'month', until: '31 décembre 2026', amount: 15000, daysLeft: 24, daysTotal: 31 },
      presence: { aller: 'default', retour: 'none' },     // default | confirmed | absent | none
      absences: 1,
      schedule: {
        lun: { on: true, start: '08:00', end: '15:30' },
        mar: { on: true, start: '08:00', end: '17:00' },
        mer: { on: true, start: '08:00', end: '12:00' },
        jeu: { on: true, start: '08:00', end: '11:00' },
        ven: { on: true, start: '08:00', end: '16:00' },
        sam: { on: false, start: '08:00', end: '12:00' }
      },
      trip: { phase: 'idle', t0: 0, lateMin: 0 },           // idle | approach | arrived | onboard | done
      share: false, contact: { name: 'Maman', phone: '07 •• •• •• 12' },
      reminders: { r30: true, r10: true }
    };
  }

  /* Compte employé de démonstration : Adama, comptable au Plateau, abonné à la ligne L6.
     C'est le même compte « passager » que l'étudiant, avec kind: 'employee' :
     une entreprise et un poste à la place de l'université et de la filière. */
  function demoEmployee() {
    const relay = U.byId(App.data.relays, 'r2');
    const day = on => ({ on, start: '08:00', end: '17:30' });
    return Object.assign(demoStudent(), {
      id: 'm01', kind: 'employee', prenom: 'Adama', nom: 'Bamba', g: 'm', birth: '1994-09-02',
      univ: 'plateau', entreprise: 'Nimba Conseil', poste: 'Comptable', filiere: '', niveau: '',
      commune: 'Yopougon', quartier: 'Yopougon Siporex', home: [relay.pos[0] - 260, relay.pos[1] + 190], walkMin: 6,
      sub: { lineId: 'L6', plan: 'month', until: '31 décembre 2026', amount: 17000, daysLeft: 24, daysTotal: 31 },
      absences: 0,
      schedule: { lun: day(true), mar: day(true), mer: day(true), jeu: day(true), ven: day(true), sam: day(false) },
      contact: { name: 'Mariam', phone: '05 •• •• •• 77' }
    });
  }

  /* Compte chauffeur de démonstration : Ibrahim, vérifié, une ligne publiée */
  function demoDriver() {
    return {
      id: 'd1', isNew: false, verif: 'approved', rejectedDoc: null, resent: false,
      prenom: 'Ibrahim', nom: 'Koné', g: 'm',
      vehicle: 'Toyota HiAce', plate: '4821 HK 01', seats: 14,
      run: { phase: 'idle', t0: 0, waitEnd: 0, boarded: [] },  // idle | toRelay | atRelay | toUniv | done
      cancelled: []
    };
  }

  function fresh() {
    return {
      theme: 'light',
      seenIntro: false,
      role: null,                         // student | driver | admin
      clock: U.toMin(App.config.demoClock),
      demoOutcome: 'approved',            // résultat de la vérification simulée : approved | rejected
      signup: null,                       // inscription en cours
      student: demoStudent(),
      driver: demoDriver(),
      lines: U.clone(App.data.lines),
      released: [],                       // places libérées par le chauffeur (identifiants d'étudiants)
      queue: [                            // comptes à valider par l'administrateur
        { id: 'e19', role: 'student', when: 'Aujourd’hui, 05:12' },
        { id: 'd5', role: 'driver', when: 'Hier, 21:40' },
        { id: 'm07', role: 'student', when: 'Hier, 19:20' },
        { id: 'e20', role: 'student', when: 'Hier, 18:03' }
      ],
      reports: U.clone(App.data.reports),
      notifs: U.clone(App.data.notifs),
      chat: U.clone(App.data.chat),
      payments: U.clone(App.data.payments),
      trips: U.clone(App.data.trips),
      tickets: [],                        // mes tickets jour : { id, lineId, times, amount, status, ref }
      credit: 0,                          // crédit gagné en annulant un ticket à temps : il paie le ticket suivant
      waits: [],                          // mes listes d'attente : { id, lineId, time, status: waiting | offered | done }
      company: U.clone(App.data.company), // l'entreprise d'exemple de l'offre entreprise
      placeRequests: []                   // établissements demandés (« pas dans la liste »)
    };
  }

  App.store = {
    demoStudent, demoDriver, demoEmployee,

    /* Ouvre le compte passager d'exemple : 'student' (Aya) ou 'employee' (Adama), avec son historique */
    usePassenger(kind) {
      const s = App.state, d = kind === 'employee' ? App.data.employeeDemo : App.data;
      s.student = kind === 'employee' ? demoEmployee() : demoStudent();
      s.trips = U.clone(d.trips);
      s.payments = U.clone(d.payments);
      s.notifs.student = U.clone(kind === 'employee' ? d.notifs : d.notifs.student);
      s.tickets = []; s.credit = 0; s.waits = [];
    },

    load() {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* stockage indisponible : on continue sans */ }
      App.state = Object.assign(fresh(), saved || {});
      // Une ligne d'exemple ajoutée depuis la dernière visite apparaît quand même.
      App.data.lines.forEach(l => {
        if (!App.state.lines.some(s => s.id === l.id)) App.state.lines.push(U.clone(l));
      });
      // Les prix sont fixés par l'application : une ligne enregistrée avec un ancien prix reprend celui de sa zone.
      if (App.logic) App.state.lines.forEach(l => { l.month = App.logic.fixedPrice(l.relayId, l.univId); });
    },

    save() {
      try { localStorage.setItem(KEY, JSON.stringify(App.state)); } catch (e) { /* idem */ }
    },

    reset() {
      try { localStorage.removeItem(KEY); } catch (e) { /* idem */ }
      App.state = fresh();
    }
  };

  /* Raccourcis pratiques */
  App.me = function () {
    const s = App.state;
    if (s.role === 'admin') return App.data.admin;
    return s[s.role] || s.student;
  };
  App.isVerified = function () {
    return App.state.role === 'admin' || App.me().verif === 'approved';
  };
  App.homeScreen = function (role) {
    return { student: 's.home', driver: 'd.home', admin: 'a.home' }[role || App.state.role] || 'role';
  };
})();
