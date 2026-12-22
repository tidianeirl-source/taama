/* ==========================================================================
   DONNÉES D'EXEMPLE : LES LIEUX
   Destinations (universités, grandes écoles, zones de travail), points relais et lignes.
   Les positions et les trajets sont réels : ils viennent d'OpenStreetMap, par
   le fichier js/data/trajets.js (fabriqué par outils/carte). Ici, on ajoute
   ce qui se lit : les noms, les horaires, les prix.
   Une position = [mètres vers l'est, mètres vers le sud] depuis l'origine de
   la carte. Dans la vraie application, ces données viendront du serveur.
   ========================================================================== */

(function () {
  const G = App.data.geo;

  /* Ajout à la main, relevé sur la même carte (ces lieux ne sont pas dans trajets.js) :
     un point relais au centre de Grand-Bassam, le trajet jusqu'à l'IIT (au VITIB), et la maison de l'étudiante d'exemple.
     Le trajet reprend, à l'envers, la fin de la route Abidjan → IUGB, puis s'arrête devant l'IIT.
     La démonstration suit donc quelqu'un qui habite Grand-Bassam et étudie à l'IIT. */
  const BASSAM = [[25844, 12628], [25854, 12622], [25895, 12698], [26030, 12616], [26115, 12573], [26923, 12215]];      // l'arrivée du minicar, depuis le quartier de l'IUGB
  const VERS_IIT = [[26923, 12215], [26715, 11724], [26714, 11706], [26778, 11469], [26215, 11322], [24700, 10943], [24567, 10905]];
  G.lignes.L7 = G.lignes.L1;                        // l'ancienne première ligne (Riviera Palmeraie → UFHB) devient L7
  G.relais.r9 = { pos: [26923, 12215], repere: 'Clinique Siloé', type: 'p', rue: '', approach: BASSAM };
  G.lignes.L1 = { route: VERS_IIT, approach: BASSAM, km: 3.1, minutes: 8 };
  G.trajets['r9-iit'] = { route: VERS_IIT, km: 3.1, minutes: 8 };
  G.domicile = { pos: [27150, 12360], marche: [[27150, 12360], [27034, 12270], [26923, 12215]] };

  /* Les universités et grandes écoles d'Abidjan à Grand-Bassam.
     Il en existe plus de 500 (surtout des écoles privées) : on garde ici les plus connues, celles qui sont sur la carte.
     Pour en ajouter une : copier une ligne, changer l'identifiant, le nom et la position.
     « pos » : la position relevée dans OpenStreetMap, en [mètres vers l'est, mètres vers le sud].
     UFHB, UNA, IUGB et IIT ont aussi leurs vrais trajets dans js/data/trajets.js (G.univ) :
     leur position vient de là. */
  App.data.universities = [
    // Publiques
    { id: 'ufhb', short: 'UFHB', name: 'Université Félix Houphouët-Boigny', commune: 'Cocody', type: 'public' },
    { id: 'una', short: 'UNA', name: 'Université Nangui Abrogoua', commune: 'Abobo-Adjamé', type: 'public' },
    { id: 'iugb', short: 'IUGB', name: 'Université Internationale de Grand-Bassam', commune: 'Grand-Bassam', type: 'public' },
    { id: 'ufhbb', short: 'UFHB Bingerville', name: 'Université Félix Houphouët-Boigny, pôle de Bingerville', commune: 'Bingerville', type: 'public', pos: [8704, -3128] },
    { id: 'ens', short: 'ENS', name: 'École normale supérieure d’Abidjan', commune: 'Cocody', type: 'public', pos: [-584, -1396] },
    { id: 'uvci', short: 'UVCI', name: 'Université virtuelle de Côte d’Ivoire', commune: 'Cocody', type: 'public', pos: [-2813, -2800] },
    { id: 'esatic', short: 'ESATIC', name: 'École supérieure africaine des TIC', commune: 'Treichville', type: 'public', pos: [-2079, 4353] },
    { id: 'insaac', short: 'INSAAC', name: 'Institut national supérieur des arts et de l’action culturelle', commune: 'Cocody', type: 'public', pos: [-1871, -1637] },
    { id: 'injs', short: 'INJS', name: 'Institut national de la jeunesse et des sports', commune: 'Marcory', type: 'public', pos: [-150, 2298] },
    { id: 'arstm', short: 'ARSTM', name: 'Académie régionale des sciences et techniques de la mer', commune: 'Yopougon', type: 'public', pos: [-15294, 1439] },
    // Privées
    { id: 'iit', short: 'IIT', name: 'Institut Ivoirien de Technologie', commune: 'Grand-Bassam (VITIB)', type: 'privé', pos: [24545, 10980] },
    { id: 'ucao', short: 'UCAO', name: 'Université catholique de l’Afrique de l’Ouest', commune: 'Cocody', type: 'privé', pos: [-1766, -151] },
    { id: 'umeci', short: 'UMECI', name: 'Université méthodiste de Côte d’Ivoire', commune: 'Cocody', type: 'privé', pos: [-1485, -1950] },
    { id: 'uatl', short: 'Univ. Atlantique', name: 'Université de l’Atlantique', commune: 'Cocody', type: 'privé', pos: [-1616, -4515] },
    { id: 'ulag', short: 'Univ. Lagunes', name: 'Université des Lagunes', commune: 'Cocody', type: 'privé', pos: [1634, -3406] },
    { id: 'uns', short: 'Nord-Sud', name: 'Université Nord-Sud', commune: 'Cocody', type: 'privé', pos: [-596, -5109] },
    { id: 'iua', short: 'IUA', name: 'Institut universitaire d’Abidjan', commune: 'Cocody', type: 'privé', pos: [-215, -5093] },
    { id: 'ucasm', short: 'Univ. Canadienne', name: 'Université canadienne des arts, des sciences et du management', commune: 'Cocody', type: 'privé', pos: [1513, -3059] },
    { id: 'hec', short: 'HEC Abidjan', name: 'Hautes études commerciales d’Abidjan', commune: 'Cocody', type: 'privé', pos: [-1769, -2117] },
    { id: 'istc', short: 'ISTC', name: 'ISTC Polytechnique', commune: 'Cocody', type: 'privé', pos: [-2343, -1434] },
    { id: 'csi', short: 'CSI', name: 'Groupe CSI Pôle Polytechnique', commune: 'Cocody', type: 'privé', pos: [1584, -3517] },
    { id: 'esca', short: 'ESCA', name: 'École supérieure de commerce d’Abidjan', commune: 'Cocody', type: 'privé', pos: [680, -5543] },
    { id: 'ites', short: 'ITES', name: 'Institut de technologie et spécialités', commune: 'Cocody', type: 'privé', pos: [-2345, -6351] },
    { id: 'loko', short: 'EST Loko', name: 'École supérieure de technologie Loko', commune: 'Marcory', type: 'privé', pos: [-1347, 2387] },
    { id: 'pigier', short: 'Pigier', name: 'Pigier Côte d’Ivoire', commune: 'Plateau', type: 'privé', pos: [-4463, 506] },

    // Les autres campus d'une même université : chaque campus a sa propre ligne dans la liste.
    // « approx: true » = on a trouvé ce site sur la carte (OpenStreetMap), mais aucune autre source ne le confirme.
    // Vérifié le 10 décembre 2026 : le site de la Riviera Palmeraie est celui de HEC La Roche (une autre école que
    // HEC Abidjan) ; le site sud de Nord-Sud est à Vridi ; le second site de l'UCAO n'est confirmé nulle part : retiré.
    { id: 'una2', short: 'UNA Annexe', name: 'Université Nangui Abrogoua, annexe 1', commune: 'Abobo (Sagbé)', type: 'public', pos: [-3633, -10713], approx: true },
    { id: 'uns2', short: 'Nord-Sud Ananeraie', name: 'Université Nord-Sud, campus de Yopougon Ananeraie', commune: 'Yopougon', type: 'privé', pos: [-13311, -2641] },
    { id: 'uns3', short: 'Nord-Sud Millionnaire', name: 'Université Nord-Sud, campus de Yopougon Millionnaire', commune: 'Yopougon', type: 'privé', pos: [-8198, -1536] },
    { id: 'uns4', short: 'Nord-Sud Vridi', name: 'Université Nord-Sud, site de Vridi', commune: 'Port-Bouët', type: 'privé', pos: [49, 8193] },
    { id: 'hec2', short: 'HEC La Roche', name: 'HEC La Roche, campus de la Riviera Palmeraie', commune: 'Cocody', type: 'privé', pos: [2841, -4382] },

    // Les zones de travail, pour les employés. Une zone n'a pas une seule adresse : « pos » est un endroit
    // que tout le monde connaît dans la zone (le lieu est écrit au bout de chaque ligne).
    { id: 'plateau', short: 'Plateau', name: 'Le Plateau, quartier des affaires', commune: 'Plateau', type: 'zone', pos: [-4370, 1390] },   // place de la République
    { id: 'zone4', short: 'Zone 4', name: 'Zone 4', commune: 'Marcory', type: 'zone', pos: [-379, 3842] },   // Prima Center, rue Angeline Nadié
    { id: 'marcory', short: 'Marcory', name: 'Marcory', commune: 'Marcory', type: 'zone', pos: [-999, 3277] },   // grand carrefour de Marcory
    { id: 'treichville', short: 'Treichville', name: 'Treichville', commune: 'Treichville', type: 'zone', pos: [-2581, 3423] },   // gare de Bassam
    { id: 'ziyop', short: 'ZI Yopougon', name: 'Zone industrielle de Yopougon', commune: 'Yopougon', type: 'zone', pos: [-11128, -4338] },   // carrefour Zone
    { id: 'vridi', short: 'Vridi', name: 'Vridi, zone portuaire et industrielle', commune: 'Port-Bouët', type: 'zone', pos: [-1001, 8072] },   // arrêt de la raffinerie (SIR)
    { id: 'koumassi', short: 'Koumassi', name: 'Koumassi, zone industrielle', commune: 'Koumassi', type: 'zone', pos: [3190, 4869] },   // gare de Soweto, avenue des Industries (dans la zone ; usage à confirmer sur place)
    { id: 'cocody', short: 'Cocody', name: 'Cocody, Deux-Plateaux', commune: 'Cocody', type: 'zone', pos: [-1929, -5278] },   // carrefour Duncan
    { id: 'vitib', short: 'VITIB', name: 'VITIB, zone franche de Grand-Bassam', commune: 'Grand-Bassam', type: 'zone', pos: [24429, 11351] },   // centre du VITIB
    { id: 'aeroport', short: 'Aéroport', name: 'Zone de l’aéroport', commune: 'Port-Bouët', type: 'zone', pos: [5208, 8354] },   // aérogare

    // Sert quand quelqu'un choisit « Mon établissement n'est pas dans la liste » (jamais montré dans les listes)
    { id: 'autre', short: 'Autre', name: 'Autre établissement', commune: '', type: 'autre', pos: [-4378, 719] }
  ];
  App.data.universities.forEach(u => { u.pos = G.univ[u.id] || u.pos; });

  /* Un point relais est un endroit que tout le quartier connaît.
     « repere » : le commerce ou la station juste à côté, pour se retrouver facilement. Ce sont de vrais
     lieux, relevés sur la carte (voir « repere » dans js/data/trajets.js) : à vérifier si on refait la carte.
     « kind » : f = station-service, p = pharmacie (choisit le pictogramme). */
  App.data.relays = [
    { id: 'r1', name: 'Riviera Palmeraie', commune: 'Cocody', repere: 'Station Pride Petroleum', kind: 'f' },
    { id: 'r2', name: 'Yopougon Siporex', commune: 'Yopougon', repere: 'Pharmacie Siporex', kind: 'p' },
    { id: 'r3', name: 'Angré Château', commune: 'Cocody', repere: 'Pharmacie du Château', kind: 'p' },
    { id: 'r4', name: 'Koumassi Grand Carrefour', commune: 'Koumassi', repere: 'Station Total', kind: 'f' },
    { id: 'r5', name: 'Adjamé Liberté', commune: 'Adjamé', repere: 'Station Shell', kind: 'f' },
    { id: 'r6', name: 'Abobo Mairie', commune: 'Abobo', repere: 'Pharmacie de la Mairie', kind: 'p' },
    { id: 'r7', name: 'Gonzagueville', commune: 'Port-Bouët', repere: 'Pharmacie Eloma de Gonzag', kind: 'p' },
    { id: 'r8', name: 'Riviera Faya', commune: 'Cocody', repere: 'Pharmacie Saint Georges', kind: 'p' },
    { id: 'r9', name: 'Grand-Bassam Centre', commune: 'Grand-Bassam', repere: 'Clinique Siloé', kind: 'p' }
  ];
  // La position, la rue et le chemin d'arrivée du minicar viennent de la vraie carte
  App.data.relays.forEach(r => { const g = G.relais[r.id]; r.pos = g.pos; r.rue = g.rue; r.approach = g.approach; });

  /* Les 6 lignes d'exemple (L5 : Gonzagueville → IIT, à la VITIB ; L6 : Yopougon → Plateau, pour les employés).
     « route » = le trajet du point relais à l'université, par les vraies routes.
     « approach » = le chemin du minicar pour rejoindre le point relais. */
  App.data.lines = [
    {
      id: 'L1', driverId: 'd1', relayId: 'r9', univId: 'iit',          // la ligne de la démonstration : Grand-Bassam → IIT
      aller: '06:30', retours: ['12:00', '16:30', '18:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 14, month: 15000, minutes: 15, status: 'published'
    },
    {
      id: 'L2', driverId: 'd2', relayId: 'r2', univId: 'ufhb',
      aller: '06:30', retours: ['12:30', '18:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 15, month: 18000, minutes: 30, status: 'published'
    },
    {
      id: 'L3', driverId: 'd3', relayId: 'r3', univId: 'una',
      aller: '07:00', retours: ['12:00', '16:30'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
      seats: 14, month: 16000, minutes: 30, status: 'published'
    },
    {
      id: 'L4', driverId: 'd4', relayId: 'r4', univId: 'iugb',
      aller: '06:30', retours: ['12:30', '18:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 22, month: 25000, minutes: 65, status: 'published'
    },
    {
      id: 'L5', driverId: 'd6', relayId: 'r7', univId: 'iit',
      aller: '06:30', retours: ['12:30', '17:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 15, month: 20000, minutes: 40, status: 'published'
    },
    {
      id: 'L6', driverId: 'd7', relayId: 'r2', univId: 'plateau',
      aller: '06:30', retours: ['12:30', '18:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 14, month: 17000, minutes: 35, status: 'published'
    },
    {
      id: 'L7', driverId: 'd8', relayId: 'r1', univId: 'ufhb',
      aller: '07:00', retours: ['12:00', '17:00'],
      days: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      seats: 14, month: 15000, minutes: 25, status: 'published'
    }
  ];
  // Le trajet de L6 n'est pas dans trajets.js : il est calculé au chargement, à la fin de js/core/logic.js
  App.data.lines.forEach(l => { const g = G.lignes[l.id]; if (g) { l.route = g.route; l.approach = g.approach; } });

  /* La maison de l'étudiante d'exemple (Grand-Bassam) et son chemin à pied jusqu'au point relais r9.
     À pied, on compte 75 mètres par minute. */
  const walk = G.domicile.marche;
  let metres = 0;
  for (let i = 1; i < walk.length; i++) metres += Math.hypot(walk[i][0] - walk[i - 1][0], walk[i][1] - walk[i - 1][1]);
  App.data.demoHome = { relayId: 'r9', pos: G.domicile.pos, walk: walk, walkMin: Math.max(2, Math.round(metres / 75)) };
})();
