/* ==========================================================================
   DONNÉES D'EXEMPLE : LES PERSONNES
   7 chauffeurs, 30 passagers (23 étudiants, 7 employés), 1 administrateur.
   Tous les noms de personnes et d'entreprises sont inventés.
   « g » sert seulement à accorder les textes (étudiant ou étudiante).
   « kind: 'employee' » marque un employé : il a une entreprise et un poste à la place de la filière.
   « univ » = l'identifiant de sa destination (son école, ou sa zone de travail).
   ========================================================================== */

App.data.drivers = [
  { id: 'd1', prenom: 'Ibrahim', nom: 'Koné', g: 'm', rating: 4.8, reviews: 64, trips: 412, punctuality: 96, since: 'mars 2026', vehicle: 'Toyota HiAce', color: 'jaune', plate: '4821 HK 01', seats: 14, verif: 'approved' },
  { id: 'd2', prenom: 'Kouadio', nom: 'Yao', g: 'm', rating: 4.6, reviews: 31, trips: 198, punctuality: 91, since: 'mai 2026', vehicle: 'Nissan Urvan', color: 'blanc', plate: '7306 JD 01', seats: 15, verif: 'approved' },
  { id: 'd3', prenom: 'Mariam', nom: 'Touré', g: 'f', rating: 4.9, reviews: 22, trips: 140, punctuality: 98, since: 'septembre 2026', vehicle: 'Toyota HiAce', color: 'gris', plate: '1954 KC 01', seats: 14, verif: 'approved' },
  { id: 'd4', prenom: 'Serge', nom: "N'Guessan", g: 'm', rating: 4.5, reviews: 18, trips: 96, punctuality: 89, since: 'septembre 2026', vehicle: 'Toyota Coaster', color: 'blanc', plate: '6240 HT 01', seats: 22, verif: 'approved' },
  { id: 'd6', prenom: 'Aïcha', nom: 'Traoré', g: 'f', rating: 4.7, reviews: 12, trips: 74, punctuality: 94, since: 'octobre 2026', vehicle: 'Toyota HiAce', color: 'blanc', plate: '5092 KB 01', seats: 15, verif: 'approved' },
  { id: 'd7', prenom: 'Bakary', nom: 'Soro', g: 'm', rating: 4.7, reviews: 15, trips: 88, punctuality: 95, since: 'octobre 2026', vehicle: 'Toyota HiAce', color: 'blanc', plate: '2265 KD 01', seats: 14, verif: 'approved' },
  { id: 'd8', prenom: 'Lacina', nom: 'Dosso', g: 'm', rating: 4.6, reviews: 9, trips: 52, punctuality: 93, since: 'novembre 2026', vehicle: 'Toyota HiAce', color: 'blanc', plate: '8410 KG 01', seats: 14, verif: 'approved' },
  { id: 'd5', prenom: 'Moussa', nom: 'Bamba', g: 'm', rating: 0, reviews: 0, trips: 0, punctuality: 0, since: 'décembre 2026', vehicle: 'Hyundai H-1', color: 'bleu', plate: '3187 KF 01', seats: 12, verif: 'pending' }
];

App.data.students = [
  // Ligne L1 : Riviera Palmeraie → UFHB (chauffeur : Ibrahim Koné)
  { id: 'e01', prenom: 'Aya', nom: 'Kouamé', g: 'f', univ: 'iit', filiere: 'Génie logiciel', niveau: 'Licence 2', lineId: 'L1', verif: 'approved', absences: 1, presence: 'default' },
  { id: 'e02', prenom: 'Yao', nom: 'Kouassi', g: 'm', univ: 'iit', filiere: 'Réseaux et télécoms', niveau: 'Licence 1', lineId: 'L1', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e03', prenom: 'Fatoumata', nom: 'Diallo', g: 'f', univ: 'iit', filiere: 'Data science', niveau: 'Licence 3', lineId: 'L1', verif: 'approved', absences: 0, presence: 'confirmed', stop: 1 },      // stop : elle monte en route, au 1er arrêt de la ligne
  { id: 'e04', prenom: 'Koffi', nom: "N'Dri", g: 'm', univ: 'iit', filiere: 'Informatique', niveau: 'Licence 2', lineId: 'L1', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e05', prenom: 'Mariam', nom: 'Coulibaly', g: 'f', univ: 'iit', filiere: 'Cybersécurité', niveau: 'Licence 1', lineId: 'L1', verif: 'approved', absences: 1, presence: 'confirmed' },
  { id: 'e06', prenom: 'Arnaud', nom: 'Aka', g: 'm', univ: 'iit', filiere: 'Systèmes embarqués', niveau: 'Licence 3', lineId: 'L1', verif: 'approved', absences: 0, presence: 'absent' },
  { id: 'e07', prenom: 'Awa', nom: 'Sanogo', g: 'f', univ: 'iit', filiere: 'Management des SI', niveau: 'Master 1', lineId: 'L1', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e08', prenom: 'Jean-Marc', nom: 'Brou', g: 'm', univ: 'iit', filiere: 'Intelligence artificielle', niveau: 'Licence 2', lineId: 'L1', verif: 'approved', absences: 3, presence: 'default' },
  { id: 'e09', prenom: 'Rokia', nom: 'Ouattara', g: 'f', univ: 'iit', filiere: 'Génie logiciel', niveau: 'Licence 1', lineId: 'L1', verif: 'approved', absences: 0, presence: 'confirmed' },
  // Ligne L2 : Yopougon Siporex → UFHB
  { id: 'e10', prenom: 'Désiré', nom: 'Gnagne', g: 'm', univ: 'ufhb', filiere: 'Droit', niveau: 'Licence 2', lineId: 'L2', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e11', prenom: 'Salimata', nom: 'Fofana', g: 'f', univ: 'ufhb', filiere: 'Géographie', niveau: 'Licence 3', lineId: 'L2', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e12', prenom: 'Christ', nom: 'Tapé', g: 'm', univ: 'ufhb', filiere: 'Histoire', niveau: 'Licence 1', lineId: 'L2', verif: 'approved', absences: 2, presence: 'default' },
  { id: 'e13', prenom: 'Adjoua', nom: 'Konan', g: 'f', univ: 'ufhb', filiere: 'Sciences économiques', niveau: 'Master 1', lineId: 'L2', verif: 'approved', absences: 0, presence: 'confirmed' },
  // Ligne L3 : Angré Château → UNA
  { id: 'e14', prenom: 'Bintou', nom: 'Cissé', g: 'f', univ: 'una', filiere: 'Sciences de la nature', niveau: 'Licence 2', lineId: 'L3', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e15', prenom: 'Franck', nom: 'Yapi', g: 'm', univ: 'una', filiere: 'Technologie des aliments', niveau: 'Licence 3', lineId: 'L3', verif: 'approved', absences: 1, presence: 'confirmed' },
  // Ligne L4 : Koumassi → IUGB
  { id: 'e16', prenom: 'Grâce', nom: 'Assi', g: 'f', univ: 'iugb', filiere: 'Gestion', niveau: 'Licence 2', lineId: 'L4', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e17', prenom: 'Ismaël', nom: 'Doumbia', g: 'm', univ: 'iugb', filiere: 'Informatique', niveau: 'Licence 1', lineId: 'L4', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e18', prenom: 'Prisca', nom: 'Amani', g: 'f', univ: 'iugb', filiere: 'Sciences politiques', niveau: 'Licence 3', lineId: 'L4', verif: 'approved', absences: 0, presence: 'default' },
  // Ligne L5 : Gonzagueville → IIT (chauffeuse : Aïcha Traoré)
  { id: 'e21', prenom: 'Kevin', nom: 'Ehui', g: 'm', univ: 'iit', filiere: 'Génie logiciel', niveau: 'Licence 2', lineId: 'L5', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e22', prenom: 'Laetitia', nom: 'Djè', g: 'f', univ: 'iit', filiere: 'Réseaux et télécoms', niveau: 'Licence 1', lineId: 'L5', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'e23', prenom: 'Abdoul', nom: 'Sylla', g: 'm', univ: 'iit', filiere: 'Data science', niveau: 'Licence 3', lineId: 'L5', verif: 'approved', absences: 1, presence: 'default' },
  // Ligne L6 : Yopougon Siporex → Plateau (chauffeur : Bakary Soro). Ce sont des employés.
  { id: 'm01', kind: 'employee', prenom: 'Adama', nom: 'Bamba', g: 'm', univ: 'plateau', entreprise: 'Nimba Conseil', poste: 'Comptable', lineId: 'L6', verif: 'approved', absences: 0, presence: 'default' },
  { id: 'm02', kind: 'employee', prenom: 'Estelle', nom: 'Kra', g: 'f', univ: 'plateau', entreprise: 'Nimba Conseil', poste: 'Assistante RH', lineId: 'L6', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'm03', kind: 'employee', prenom: 'Lassina', nom: 'Diarra', g: 'm', univ: 'plateau', entreprise: 'Crédit Lagunaire', poste: 'Agent de guichet', lineId: 'L6', verif: 'approved', absences: 1, presence: 'confirmed' },
  { id: 'm04', kind: 'employee', prenom: 'Clarisse', nom: 'Yobouet', g: 'f', univ: 'plateau', entreprise: 'Cabinet Ébène', poste: 'Juriste', lineId: 'L6', verif: 'approved', absences: 0, presence: 'confirmed' },
  { id: 'm05', kind: 'employee', prenom: 'Wilfried', nom: 'Gbané', g: 'm', univ: 'plateau', entreprise: 'Akwaba Télécom', poste: 'Technicien réseau', lineId: 'L6', verif: 'approved', absences: 0, presence: 'absent' },
  { id: 'm06', kind: 'employee', prenom: 'Sandrine', nom: 'Loukou', g: 'f', univ: 'plateau', entreprise: 'Crédit Lagunaire', poste: 'Chargée de clientèle', lineId: 'L6', verif: 'approved', absences: 0, presence: 'confirmed' },
  // Comptes en attente de vérification (pas encore abonnés)
  { id: 'm07', kind: 'employee', prenom: 'Patrick', nom: 'Zoh', g: 'm', univ: 'vridi', entreprise: 'Logis Vridi', poste: 'Magasinier', lineId: null, verif: 'pending', absences: 0 },
  { id: 'e19', prenom: 'Hervé', nom: 'Zadi', g: 'm', univ: 'una', filiere: 'Mathématiques-Informatique', niveau: 'Licence 1', lineId: null, verif: 'pending', absences: 0 },
  { id: 'e20', prenom: 'Nadia', nom: 'Bakayoko', g: 'f', univ: 'ufhb', filiere: 'Pharmacie', niveau: 'Licence 2', lineId: null, verif: 'pending', absences: 0 }
];

App.data.admin = { id: 'a1', prenom: 'Équipe', nom: 'Taama', g: 'f' };

/* Les documents demandés pendant la vérification d'identité */
App.data.docs = {
  student: [
    { id: 'carte_recto', label: 'Carte étudiant, recto', kind: 'card', tip: 'Place la carte dans le cadre. La photo et le nom doivent être lisibles.' },
    { id: 'carte_verso', label: 'Carte étudiant, verso', kind: 'card', tip: 'Retourne la carte. Vérifie qu’il n’y a pas de reflet.' },
    { id: 'selfie', label: 'Selfie', kind: 'selfie', tip: 'Place ton visage dans l’ovale, sans lunettes de soleil ni casquette.' }
  ],
  employee: [
    { id: 'badge', label: 'Badge ou carte professionnelle', kind: 'card', tip: 'Ton nom et celui de l’entreprise doivent être lisibles. Sans badge, envoie une attestation de travail.' },
    { id: 'selfie', label: 'Selfie', kind: 'selfie', tip: 'Place ton visage dans l’ovale, sans lunettes de soleil ni casquette.' }
  ],
  driver: [
    { id: 'cni_recto', label: 'Pièce d’identité, recto', kind: 'card', tip: 'Carte nationale d’identité ou passeport, bien à plat.' },
    { id: 'cni_verso', label: 'Pièce d’identité, verso', kind: 'card', tip: 'Retourne la pièce. Les quatre coins doivent être visibles.' },
    { id: 'permis', label: 'Permis de conduire', kind: 'card', tip: 'Permis en cours de validité, catégorie transport en commun.' },
    { id: 'carte_grise', label: 'Carte grise', kind: 'paper', tip: 'La carte grise du minicar, au nom du propriétaire.' },
    { id: 'assurance', label: 'Assurance', kind: 'paper', tip: 'Attestation d’assurance en cours de validité.' },
    { id: 'visite', label: 'Visite technique', kind: 'paper', tip: 'Certificat de visite technique à jour.' },
    { id: 'car_avant', label: 'Minicar, vue avant', kind: 'car', tip: 'Recule un peu : tout l’avant doit tenir dans le cadre.' },
    { id: 'car_arriere', label: 'Minicar, vue arrière', kind: 'car', tip: 'La plaque arrière doit être lisible.' },
    { id: 'car_interieur', label: 'Minicar, intérieur', kind: 'car', tip: 'Ouvre la porte latérale et montre les sièges.' },
    { id: 'selfie', label: 'Selfie', kind: 'selfie', tip: 'Place ton visage dans l’ovale, bien éclairé.' }
  ]
};

/* Avis laissés sur les chauffeurs */
App.data.reviews = {
  d1: [
    { by: 'Fatoumata D.', stars: 5, text: 'Toujours à l’heure, même quand il pleut. Je ne stresse plus le matin.' },
    { by: 'Koffi N.', stars: 5, text: 'Conduite calme et minicar propre.' },
    { by: 'Awa S.', stars: 4, text: 'Très sérieux. Un seul retard depuis la rentrée.' }
  ],
  d2: [
    { by: 'Salimata F.', stars: 5, text: 'Sympa et ponctuel le matin.' },
    { by: 'Désiré G.', stars: 4, text: 'Le retour de 18h part parfois un peu tard.' }
  ],
  d3: [
    { by: 'Bintou C.', stars: 5, text: 'La meilleure chauffeuse. Elle prévient toujours avant d’arriver.' },
    { by: 'Franck Y.', stars: 5, text: 'Rien à dire, parfait.' }
  ],
  d4: [
    { by: 'Grâce A.', stars: 5, text: 'Le trajet vers Bassam est long mais confortable.' },
    { by: 'Ismaël D.', stars: 4, text: 'Bon chauffeur, minicar spacieux.' }
  ],
  d6: [
    { by: 'Kevin E.', stars: 5, text: 'Elle connaît la route de la VITIB par cœur. Jamais en retard.' },
    { by: 'Laetitia D.', stars: 4, text: 'Minicar propre et bien climatisé.' }
  ]
};

/* Tickets jour déjà réservés pour demain par d'autres passagers (exemple).
   « times » : les départs réservés. Le chauffeur les voit la veille au soir. */
App.data.tickets = [
  { id: 'k1', lineId: 'L1', who: { id: 'k1', prenom: 'Marc', nom: 'Kacou', kind: 'employee', poste: 'Infirmier', entreprise: 'Clinique des Rosiers' }, times: ['06:30', '18:00'] },
  { id: 'k2', lineId: 'L1', who: { id: 'k2', prenom: 'Inès', nom: 'Bédi', filiere: 'Droit', niveau: 'Master 1' }, times: ['06:30'] },
  { id: 'k3', lineId: 'L6', who: { id: 'k3', prenom: 'Hamed', nom: 'Sidibé', kind: 'employee', poste: 'Stagiaire', entreprise: 'Akwaba Télécom' }, times: ['06:30', '18:00'] },
  { id: 'k4', lineId: 'L6', who: { id: 'k4', prenom: 'Awa', nom: 'Diabaté', kind: 'employee', poste: 'Comptable', entreprise: 'Nimba Conseil' }, times: ['06:30'] },
  // L'aller de 06:30 vers le Plateau est complet : il sert à montrer la liste d'attente (entreprises inventées)
  { id: 'k5', lineId: 'L6', who: { id: 'k5', prenom: 'Yves', nom: 'Gnagne', kind: 'employee', poste: 'Vendeur', entreprise: 'Librairie du Plateau' }, times: ['06:30'] },
  { id: 'k6', lineId: 'L6', who: { id: 'k6', prenom: 'Fatou', nom: 'Cissé', kind: 'employee', poste: 'Assistante', entreprise: 'Banque Atlantique Sud' }, times: ['06:30'] },
  { id: 'k7', lineId: 'L6', who: { id: 'k7', prenom: 'Jean', nom: 'Aka', kind: 'employee', poste: 'Technicien', entreprise: 'Akwaba Télécom' }, times: ['06:30'] },
  { id: 'k8', lineId: 'L6', who: { id: 'k8', prenom: 'Rokia', nom: 'Ouattara', kind: 'employee', poste: 'Caissière', entreprise: 'Pharmacie du Commerce' }, times: ['06:30'] },
  { id: 'k9', lineId: 'L6', who: { id: 'k9', prenom: 'Didier', nom: 'Brou', kind: 'employee', poste: 'Agent', entreprise: 'Assurances Ébrié' }, times: ['06:30'] },
  { id: 'k10', lineId: 'L6', who: { id: 'k10', prenom: 'Salimata', nom: 'Fofana', kind: 'employee', poste: 'Juriste', entreprise: 'Cabinet Lagune' }, times: ['06:30'] }
];

/* Offre entreprise : une entreprise d'exemple qui paie l'abonnement de ses salariés.
   « active » : le salarié a une place ce mois-ci. */
App.data.company = {
  name: 'Nimba Conseil', sector: 'Cabinet de conseil', place: 'plateau', contact: 'Mme Koffi, ressources humaines',
  paidUntil: '31 décembre 2026', paid: true,
  employees: [
    { id: 'c1', prenom: 'Adama', nom: 'Bamba', poste: 'Comptable', lineId: 'L6', active: true },
    { id: 'c2', prenom: 'Estelle', nom: 'Kra', poste: 'Assistante RH', lineId: 'L6', active: true },
    { id: 'c3', prenom: 'Yves', nom: 'Tanoh', poste: 'Consultant', lineId: 'L6', active: true },
    { id: 'c4', prenom: 'Mireille', nom: 'Aké', poste: 'Chargée de mission', lineId: 'L6', active: true },
    { id: 'c5', prenom: 'Souleymane', nom: 'Konaté', poste: 'Informaticien', lineId: 'L2', active: true },
    { id: 'c6', prenom: 'Josiane', nom: 'Beugré', poste: 'Secrétaire', lineId: 'L6', active: false }
  ]
};
