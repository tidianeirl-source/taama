/* ==========================================================================
   DONNÉES D'EXEMPLE : L'ACTIVITÉ
   Trajets passés, paiements, notifications, signalements, messages, revenus.
   ========================================================================== */

/* Historique des trajets de l'étudiante de démonstration (Aya) */
App.data.trips = [
  { id: 't6', date: 'Ven. 4 déc.', dir: 'Retour', time: '16:30', arrive: '16:58', status: 'ok', stars: 5 },
  { id: 't5', date: 'Ven. 4 déc.', dir: 'Aller', time: '06:30', arrive: '06:56', status: 'ok', stars: 0 },
  { id: 't4', date: 'Jeu. 3 déc.', dir: 'Retour', time: '12:00', arrive: '12:31', status: 'late', lateMin: 22, stars: 3 },
  { id: 't3', date: 'Jeu. 3 déc.', dir: 'Aller', time: '06:30', arrive: '06:54', status: 'ok', stars: 5 },
  { id: 't2', date: 'Mer. 2 déc.', dir: 'Aller', time: '06:30', arrive: '06:55', status: 'ok', stars: 4 },
  { id: 't1', date: 'Mar. 18 nov.', dir: 'Aller', time: '06:30', arrive: '', status: 'cancelled', stars: 0 }
];

/* Paiements de l'étudiante de démonstration */
App.data.payments = [
  { id: 'p3', date: '1 déc. 2026', label: 'Abonnement mensuel', detail: '15 000 F moins 1 jour annulé (700 F)', amount: 14300, operator: 'Orange Money', ref: 'TM-120126-4471' },
  { id: 'p2', date: '2 nov. 2026', label: 'Abonnement mensuel', detail: 'Riviera Palmeraie → UFHB', amount: 15000, operator: 'Orange Money', ref: 'TM-110226-3120' },
  { id: 'p1', date: '26 oct. 2026', label: 'Abonnement à la semaine', detail: 'Semaine d’essai', amount: 4500, operator: 'Wave', ref: 'TM-102626-2054' }
];

App.data.notifs = {
  student: [
    { id: 'n1', icon: 'check', tone: 'ok', title: 'Paiement reçu', body: 'Ton abonnement de décembre est actif jusqu’au 31 décembre.', when: '1 déc.' },
    { id: 'n2', icon: 'clock', tone: 'warn', title: 'Retard signalé', body: 'Jeudi, le retour de 12:00 a eu 22 min de retard. Il compte dans la note du chauffeur.', when: '3 déc.' },
    { id: 'n3', icon: 'calendar', tone: 'info', title: 'Tournée annulée le 18 novembre', body: 'Ton chauffeur a prévenu la veille. 1 jour a été déduit de ton abonnement de décembre.', when: '17 nov.' },
    { id: 'n4', icon: 'shieldCheck', tone: 'ok', title: 'Compte validé', body: 'Tes documents sont vérifiés. Tu peux t’abonner à une ligne.', when: '24 oct.' }
  ],
  driver: [
    { id: 'm1', icon: 'users', tone: 'info', title: '6 passagers confirmés', body: 'Départ de 06:30 à Riviera Palmeraie. 1 absence signalée.', when: '05:45' },
    { id: 'm2', icon: 'coins', tone: 'ok', title: 'Versement reçu', body: '121 500 F pour les abonnements de novembre.', when: '1 déc.' },
    { id: 'm3', icon: 'user', tone: 'info', title: 'Nouvelle abonnée', body: 'Rokia Ouattara a rejoint ta ligne Riviera Palmeraie → UFHB.', when: '28 nov.' },
    { id: 'm4', icon: 'star', tone: 'ok', title: 'Nouvel avis : 5 étoiles', body: '« Toujours à l’heure, même quand il pleut. »', when: '26 nov.' }
  ],
  admin: []
};

/* Signalements à traiter par l'administrateur */
App.data.reports = [
  { id: 's1', status: 'new', cat: 'Retard', title: 'Retour de 18:00 parti avec 25 min de retard', by: 'e10', about: 'd2', lineId: 'L2', when: 'Ven. 4 déc., 18:41', text: 'Le minicar est arrivé à 18:25 au lieu de 18:00. Personne ne nous a prévenus.' },
  { id: 's2', status: 'new', cat: 'Absences', title: '3 absences non signalées ce mois', by: 'd1', about: 'e08', lineId: 'L1', when: 'Jeu. 3 déc., 07:02', text: 'Jean-Marc n’est pas venu trois matins sans prévenir. Je demande à libérer sa place.' },
  { id: 's3', status: 'progress', cat: 'Objet oublié', title: 'Sac oublié dans le minicar', by: 'e16', about: 'd4', lineId: 'L4', when: 'Mer. 2 déc., 13:15', text: 'J’ai oublié un sac bleu sous le siège, au retour de 12:30.' },
  { id: 's4', status: 'done', cat: 'Conduite', title: 'Vitesse trop élevée sur le boulevard', by: 'e12', about: 'd2', lineId: 'L2', when: 'Lun. 23 nov., 07:20', text: 'Le chauffeur roulait trop vite ce matin. Il a été rappelé à l’ordre.' }
];

/* Conversation entre l'étudiante et son chauffeur */
App.data.chat = [
  { from: 'driver', text: 'Bonjour à tous. Départ à 06:30 comme d’habitude.', when: '05:40' },
  { from: 'me', text: 'Bonjour ! Je serai au point relais.', when: '05:44' },
  { from: 'driver', text: 'Parfait. Je vous préviens quand je suis à 5 minutes.', when: '05:45' }
];

/* Revenus nets du chauffeur de démonstration, sur 6 mois */
App.data.revenue = [
  { m: 'Juil.', net: 40500 }, { m: 'Août', net: 27000 }, { m: 'Sept.', net: 94500 },
  { m: 'Oct.', net: 108000 }, { m: 'Nov.', net: 121500 }, { m: 'Déc.', net: 121500 }
];

App.data.payouts = [
  { date: '1 déc. 2026', label: 'Abonnements de novembre', amount: 121500 },
  { date: '2 nov. 2026', label: 'Abonnements d’octobre', amount: 108000 },
  { date: '1 oct. 2026', label: 'Abonnements de septembre', amount: 94500 }
];

/* Trajets par semaine sur toute la plateforme (pour les statistiques admin) */
App.data.weeklyTrips = [
  { w: 'S45', n: 58 }, { w: 'S46', n: 64 }, { w: 'S47', n: 61 }, { w: 'S48', n: 72 }, { w: 'S49', n: 76 }
];

/* L'activité du compte employé de démonstration (Adama, ligne Yopougon Siporex → Plateau) */
App.data.employeeDemo = {
  trips: [
    { id: 't6', date: 'Ven. 4 déc.', dir: 'Retour', time: '18:00', arrive: '18:38', status: 'ok', stars: 5 },
    { id: 't5', date: 'Ven. 4 déc.', dir: 'Aller', time: '06:30', arrive: '07:04', status: 'ok', stars: 0 },
    { id: 't4', date: 'Jeu. 3 déc.', dir: 'Retour', time: '18:00', arrive: '18:59', status: 'late', lateMin: 22, stars: 3 },
    { id: 't3', date: 'Jeu. 3 déc.', dir: 'Aller', time: '06:30', arrive: '07:03', status: 'ok', stars: 5 }
  ],
  payments: [
    { id: 'p2', date: '1 déc. 2026', label: 'Abonnement mensuel', detail: 'Yopougon Siporex → Plateau', amount: 17000, operator: 'Wave', ref: 'TM-120126-5108' },
    { id: 'p1', date: '23 nov. 2026', label: 'Abonnement à la semaine', detail: 'Semaine d’essai', amount: 5000, operator: 'Wave', ref: 'TM-112326-4410' }
  ],
  notifs: [
    { id: 'n1', icon: 'check', tone: 'ok', title: 'Paiement reçu', body: 'Ton abonnement de décembre est actif jusqu’au 31 décembre.', when: '1 déc.' },
    { id: 'n2', icon: 'clock', tone: 'warn', title: 'Retard signalé', body: 'Jeudi, le retour de 18:00 a eu 22 min de retard. Il compte dans la note du chauffeur.', when: '3 déc.' },
    { id: 'n4', icon: 'shieldCheck', tone: 'ok', title: 'Compte validé', body: 'Ton badge est vérifié. Tu peux t’abonner à une ligne.', when: '20 nov.' }
  ]
};
