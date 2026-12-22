/* ==========================================================================
   RÉGLAGES DE L'APPLICATION
   Tout ce qui peut changer sans toucher au reste du code est ici :
   le nom, la commission, les règles de départ, les créneaux horaires.
   ========================================================================== */

window.App = { data: {}, screens: {}, ui: {} };

App.config = {
  appName: 'Taama',                          // ← changer le nom ici suffit
  tagline: 'Ta place, chaque jour',
  nameMeaning: '« Le voyage, la marche » en bambara et en dioula',
  brand: '#FFC72C',                          // le jaune soleil du logo

  // Couleurs des lignes sur la carte (ligne 1, ligne 2, …)
  lineColors: ['#F59F00', '#2F6BFF', '#12A36B', '#F0541E', '#8B5CF6', '#E11D74', '#0E9AA7'],

  // Durées simulées, en millisecondes : le minicar rejoint le point relais, puis fait le trajet
  sim: { approach: 20000, ride: 24000 },

  // Modèle économique : part prélevée sur chaque abonnement
  commissionRate: 0.10,
  partner: 'Pendis-CI',       // l'entreprise qui fournit les minicars et leurs chauffeurs (accord à négocier)

  // Les prix : c'est l'application qui les fixe, selon la distance du trajet. Le chauffeur ne choisit pas.
  // Une zone s'applique tant que le trajet fait moins de « under » kilomètres. « month » : le prix de l'abonnement au mois.
  // Prix d'exemple, à confirmer par l'enquête auprès des passagers et des chauffeurs.
  priceZones: [
    { id: 1, under: 10, label: 'Moins de 10 km', month: 15000 },
    { id: 2, under: 25, label: '10 à 25 km', month: 18000 },
    { id: 3, under: 45, label: '25 à 45 km', month: 25000 },
    { id: 4, under: Infinity, label: 'Plus de 45 km', month: 30000 }
  ],

  // Règles de départ et de délai (en minutes)
  rules: {
    confirmBefore: 30,        // confirmer sa présence au plus tard 30 min avant
    reminders: [30, 10],      // rappels envoyés avant le départ
    waitMax: 5,               // attente maximale du chauffeur au point relais
    absencesWarning: 3,       // absences non signalées avant avertissement
    lateNotice: 10,           // retard à partir duquel on prévient les passagers
    lateFlag: 20,             // retard à partir duquel le trajet est noté « retard »
    cancelNotice: 60          // le chauffeur doit annuler au moins 1 h avant
  },

  // Créneaux de ramassage proposés au chauffeur quand il crée sa ligne
  slots: {
    aller: ['06:30', '07:00'],
    midi: ['12:00', '12:30'],
    soir: ['16:30', '18:00']
  },

  // Formules d'abonnement
  plans: [
    { id: 'week', label: 'Semaine', per: 'par semaine', days: 7 },
    { id: 'month', label: 'Mois', per: 'par mois', days: 30, tag: 'Le plus choisi' },
    { id: 'semester', label: 'Semestre', per: 'pour 5 mois', days: 150, tag: '1 mois offert' }
  ],

  // Ticket jour : un trajet à l'unité, réservé la veille (place garantie) ou le jour même (s'il reste des places).
  // Il coûte un peu plus cher qu'un trajet d'abonné.
  ticket: {
    closeAt: '20:00',         // dernière heure pour réserver ou annuler, la veille
    markup: 1.3,              // 1,3 = 30 % de plus que le prix d'un trajet dans l'abonnement au mois
    tripsPerMonth: 44,        // 22 jours × 2 trajets : sert à trouver le prix d'un trajet d'abonné
    day: 'mardi 8 décembre',  // « demain » dans la démo
    today: 'lundi 7 décembre', // « aujourd'hui » dans la démo
    sameDayMin: 30            // le jour même : on réserve au plus tard 30 minutes avant le départ
  },

  // Offre entreprise : remise quand une entreprise abonne plusieurs salariés (exemple pour la maquette)
  company: { minEmployees: 5, discount: 0.10 },

  // Carte physique : prix d'exemple (la carte NFC contient une puce, elle coûte plus cher)
  cardPrices: { nfc: 2000, qr: 1000 },

  // Moyens de paiement Mobile Money (simulés)
  operators: [
    { id: 'orange', name: 'Orange Money', color: '#FF7900', ink: '#fff', short: 'OM' },
    { id: 'mtn', name: 'MTN MoMo', color: '#FFCB05', ink: '#1B1A17', short: 'MTN' },
    { id: 'moov', name: 'Moov Money', color: '#0066B3', ink: '#fff', short: 'Moov' },
    { id: 'wave', name: 'Wave', color: '#1DC8FF', ink: '#1B1A17', short: 'Wave' }
  ],

  // Heure simulée au lancement de la démo (lundi matin, avant le départ de 06:30)
  demoDay: 'Lundi 7 décembre',
  demoClock: '05:52',

  days: [
    { id: 'lun', label: 'Lundi', short: 'L' },
    { id: 'mar', label: 'Mardi', short: 'M' },
    { id: 'mer', label: 'Mercredi', short: 'M' },
    { id: 'jeu', label: 'Jeudi', short: 'J' },
    { id: 'ven', label: 'Vendredi', short: 'V' },
    { id: 'sam', label: 'Samedi', short: 'S' }
  ]
};
