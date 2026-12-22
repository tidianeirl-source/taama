/* ==========================================================================
   PAGE DE PRÉSENTATION DU PROJET
   Une page plein écran, en dehors du téléphone, qui résume le projet pour
   le jury : problème, solution, fonctionnement, modèle économique, avantages.
   Les chiffres viennent de config.js : si on change la commission là-bas,
   cette page se met à jour toute seule.
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const C = App.config;
  const R = C.rules;
  const host = () => document.getElementById('pitch');

  function html() {
    const name = esc(C.appName);
    const rate = Math.round(C.commissionRate * 100);
    // Exemple chiffré : la ligne Riviera Palmeraie → UFHB des données d'exemple
    const line = App.data.lines[0];
    const price = line.month, fee = Math.round(price * C.commissionRate), net = price - fee;
    const seats = line.seats;
    const D = App.data;

    const item = (ic, title, text) => '<li><span class="pitch__ic">' + icon(ic, 22) + '</span><div><b>' + title + '</b><p>' + text + '</p></div></li>';
    const step = (n, title, text) => '<li><span class="pitch__n">' + n + '</span><div><b>' + title + '</b><p>' + text + '</p></div></li>';
    const slot = (label, times) => '<div class="pitch__slot"><span>' + label + '</span><b>' + times.join(' ou ') + '</b></div>';

    return '<div class="pitch__bar"><span class="rowx" style="gap:10px">' + App.art.logo(34) + '<b>' + name + '</b></span>' +
      '<button class="btn btn--dark btn--s" data-pitch-close>' + icon('close', 18) + 'Fermer</button></div>' +

      '<div class="pitch__scroll"><div class="pitch__page">' +

      '<header class="pitch__hero"><div><h1>Ta place dans le minicar, chaque jour.</h1>' +
      '<p>' + name + ' relie les quartiers aux universités et aux zones de travail d’Abidjan et de Grand-Bassam. Étudiants et employés s’abonnent à une ligne : le minicar les attend chaque jour au point relais.</p>' +
      '<button class="btn" data-pitch-close style="width:auto;padding:0 26px">Ouvrir la maquette</button></div>' +
      '<div class="pitch__heroart" aria-hidden="true"><div id="pitch-map"></div></div></header>' +

      '<section><h2>Le problème</h2><ul class="pitch__list pitch__list--3">' +
      item('bus', 'Pas assez de transport', 'Aux heures de pointe, les gbakas et les wôrô-wôrô sont pleins. Étudiants et employés attendent longtemps.') +
      item('coins', 'Des trajets trop chers', 'Payer chaque trajet, tous les jours, pèse lourd dans le budget d’un étudiant ou d’un jeune salarié.') +
      item('refresh', 'Chercher, chaque jour', 'Chaque matin et chaque soir, il faut retrouver un véhicule. C’est fatigant, et on arrive en retard.') + '</ul></section>' +

      '<section><h2>Notre solution</h2><p class="pitch__lead">' + name + ' s’associe à ' + esc(C.partner) + ', qui fournit les minicars et leurs chauffeurs. Chaque chauffeur choisit son point relais dans sa zone, puis ouvre sa ligne : une destination (une université ou une zone de travail), des horaires et ses places. Le prix est fixé par ' + name + ' selon la distance. Les passagers, étudiants ou employés, s’abonnent à la ligne qui passe près de chez eux.</p></section>' +

      '<section><h2>Comment ça marche</h2><div class="pitch__cols">' +
      '<div class="pitch__panel"><h3>' + icon('cap', 22) + 'Pour le passager</h3><ol class="pitch__steps">' +
      step(1, 'Il crée son compte', 'Étudiant : sa carte d’étudiant. Employé : son badge ou sa carte professionnelle. Puis un selfie.') +
      step(2, 'Il choisit sa ligne', 'Il compare le prix, la note du chauffeur et les places restantes.') +
      step(3, 'Il s’abonne', 'À la semaine, au mois ou au semestre, payé par Mobile Money. Ou un ticket jour, de temps en temps.') +
      step(4, 'Il confirme et il monte', 'Il confirme sa présence, suit le minicar sur la carte et montre son QR code ou sa carte.') + '</ol></div>' +
      '<div class="pitch__panel"><h3>' + icon('wheel', 22) + 'Pour le chauffeur de ' + esc(C.partner) + '</h3><ol class="pitch__steps">' +
      step(1, 'Il fait vérifier son dossier', 'Pièce d’identité, permis, carte grise, assurance, visite technique, photos du minicar.') +
      step(2, 'Il crée sa ligne', 'Il choisit son point relais dans sa zone, puis la destination, les horaires parmi les créneaux proposés et les places.') +
      step(3, 'Il voit qui vient', 'Avant chaque départ, il connaît les passagers confirmés. La veille au soir, il voit les tickets jour du lendemain.') +
      step(4, 'Il roule', 'Il scanne le QR code ou la carte NFC à la montée. ' + esc(C.partner) + ' est payé chaque mois.') + '</ol></div></div>' +

      '<div class="pitch__slots">' + slot('Aller, le matin', C.slots.aller) + slot('Retour, le midi', C.slots.midi) + slot('Retour, le soir', C.slots.soir) + '</div>' +
      '<p class="pitch__note">Un passager qui finit en dehors d’un créneau prend le ramassage suivant. Exemple : il finit le jeudi à 11 h, il rentre avec le départ de 12 h ou de 12 h 30. Il saisit ses horaires de cours ou de travail, et l’application lui propose le bon retour chaque jour.</p></section>' +

      '<section><h2>Les règles qui rendent le service fiable</h2><ul class="pitch__list pitch__list--2">' +
      item('check', 'Présence confirmée', 'Au moins ' + R.confirmBefore + ' min avant chaque départ. Présent par défaut pour l’aller du matin, les jours de cours.') +
      item('bell', 'Deux rappels', R.reminders[0] + ' min et ' + R.reminders[1] + ' min avant, avec le temps de marche jusqu’au point relais.') +
      item('clock', R.waitMax + ' minutes d’attente', 'Le chauffeur attend au maximum ' + R.waitMax + ' min au point relais, puis il part.') +
      item('alert', R.absencesWarning + ' absences non signalées', 'Dans le mois : le passager reçoit un avertissement et le chauffeur peut libérer sa place.') +
      item('route', 'Retards suivis', 'Plus de ' + R.lateNotice + ' min : les passagers sont prévenus. Plus de ' + R.lateFlag + ' min : le trajet est noté « retard » et compte dans la note du chauffeur.') +
      item('calendar', 'Annulation encadrée', 'Le chauffeur prévient au moins 1 h avant. Les jours annulés sont déduits du prochain abonnement.') +
      item('qr', 'QR code ou carte à la montée', 'Chaque passager a un QR code personnel, et peut avoir une carte NFC ou QR : utile quand le téléphone est éteint.') +
      item('shieldCheck', 'Comptes vérifiés', 'Tant que le compte n’est pas validé, le passager ne peut pas s’abonner et le chauffeur ne peut pas publier de ligne.') + '</ul></section>' +

      '<section><h2>Le modèle économique</h2><p class="pitch__lead">' + name + ' fixe le prix selon la distance : le même sur toutes les lignes. ' + esc(C.partner) + ' fournit les minicars et les chauffeurs, et reçoit la plus grande part de chaque abonnement. ' + name + ' garde ' + rate + ' %. Ce partage est une hypothèse : l’accord reste à négocier.</p>' +
      '<div class="pitch__zones">' + C.priceZones.map(z => '<div><span>Zone ' + z.id + '</span><em>' + z.label + '</em><b>' + U.money(z.month) + '</b></div>').join('') + '</div>' +
      '<div class="pitch__money"><div class="pitch__moneyhead"><span>Exemple : un abonnement mensuel</span><b>' + U.money(price) + '</b></div>' +
      '<div class="pitch__split"><i style="flex:' + (100 - rate) + '"></i><i style="flex:' + rate + '"></i></div>' +
      '<div class="pitch__legend"><div><span>Pour ' + esc(C.partner) + '</span><b>' + U.money(net) + '</b></div><div style="text-align:right"><span>Pour ' + name + ' (' + rate + ' %)</span><b>' + U.money(fee) + '</b></div></div>' +
      '<div class="pitch__total"><div><span>Un minicar de ' + seats + ' places, plein</span><b>' + U.money(net * seats) + '</b><em>par mois pour ' + esc(C.partner) + '</em></div>' +
      '<div><span>La même ligne</span><b>' + U.money(fee * seats) + '</b><em>par mois pour ' + name + '</em></div></div></div>' +
      '<p class="pitch__note">Les prix sont des exemples pour la maquette. Ils seront à ajuster après une enquête auprès des passagers et des chauffeurs.</p></section>' +

      // --- Abonnement ou ticket jour ---
      '<section><h2>Abonnement ou ticket jour</h2><p class="pitch__lead">L’abonnement reste la formule principale. Le ticket jour s’ajoute pour celui qui voyage de temps en temps.</p>' +
      '<div class="pitch__cmpwrap"><table class="pitch__cmp"><thead><tr><th></th><th>Abonnement</th><th>Ticket jour</th></tr></thead><tbody>' +
      [['Pour qui', 'Celui qui fait le trajet tous les jours', 'Celui qui vient de temps en temps : un examen, une réunion, une panne'],
        ['Durée', 'Semaine, mois ou semestre', 'Un jour : l’aller, le retour, ou les deux'],
        ['Réservation', 'Place gardée tous les jours', 'La veille, au plus tard à ' + C.ticket.closeAt],
        ['Prix du trajet', 'Environ ' + U.money(Math.round(price / C.ticket.tripsPerMonth)) + ' (' + U.money(price) + ' par mois)', U.money(App.logic.ticketPrice(line)) + ', soit ' + Math.round((C.ticket.markup - 1) * 100) + ' % de plus, arrondi'],
        ['Places', 'Prioritaires', 'Seulement celles que les abonnés laissent libres'],
        ['Annulation', 'Une absence signalée à temps ne compte pas', 'Jusqu’à ' + C.ticket.closeAt + ' la veille : un crédit pour un autre jour. Rien après'],
        ['Pour ' + esc(C.partner), 'Un revenu stable, connu en début de mois', 'Des places vides qui rapportent : il voit la veille au soir les réservations du lendemain']
      ].map(r => '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="pitch__note"><b>Pourquoi garder les deux ?</b> L’abonnement donne à notre partenaire un revenu stable, connu en début de mois : il peut engager un minicar et un chauffeur sur la ligne. Le ticket jour donne de la flexibilité aux passagers et remplit les places qui seraient restées vides. Le ticket coûte un peu plus cher par trajet, pour que l’abonnement reste le meilleur choix de celui qui voyage tous les jours.</p></section>' +

      // --- Employés et offre entreprise ---
      '<section><h2>Ouvert aux employés et aux entreprises</h2><ul class="pitch__list pitch__list--3">' +
      item('brief', 'Un profil employé', 'Vérifié avec le badge, la carte professionnelle ou une attestation de travail, et un selfie.') +
      item('pin', 'Des zones de travail', D.universities.filter(u => u.type === 'zone').map(u => u.short).join(', ') + '.') +
      item('users', 'Offre entreprise', 'Une entreprise paie les abonnements de ses salariés en une seule facture, avec un tableau de bord pour gérer la liste.') + '</ul></section>' +

      '<section><h2>Ce que chacun y gagne</h2><div class="pitch__cols">' +
      '<div class="pitch__panel pitch__panel--accent"><h3>' + icon('cap', 22) + 'Les passagers</h3><ul class="pitch__ticks">' +
      ['Une place assurée chaque jour', 'Un prix connu à l’avance, moins cher qu’un trajet payé à l’unité', 'Fini la recherche d’un véhicule matin et soir', 'Un minicar suivi en direct sur la carte', 'Un ticket jour pour les trajets occasionnels'].map(t => '<li>' + icon('check', 18) + t + '</li>').join('') + '</ul></div>' +
      '<div class="pitch__panel pitch__panel--ink"><h3>' + icon('wheel', 22) + 'Notre partenaire et ses chauffeurs</h3><ul class="pitch__ticks">' +
      ['Un revenu régulier, connu en début de mois', 'Un minicar rempli avant même de démarrer', 'Le nombre exact de passagers avant chaque départ', 'Des paiements reçus sans manipuler d’argent liquide'].map(t => '<li>' + icon('check', 18) + t + '</li>').join('') + '</ul></div></div></section>' +

      '<section><h2>La sécurité</h2><ul class="pitch__list pitch__list--2">' +
      item('shieldCheck', 'Badge « Vérifié »', 'Documents contrôlés pour chaque passager et chaque chauffeur, et note visible sur le profil du chauffeur.') +
      item('share', 'Trajet partagé', 'Le passager partage son trajet en direct avec un proche.') +
      item('sos', 'Bouton d’urgence', 'Toujours visible pendant le trajet. Il alerte le proche et l’équipe.') +
      item('chat', 'Messagerie intégrée', 'Les messages et les appels passent par l’application. Les numéros restent masqués.') + '</ul></section>' +

      '<section><h2>Dans cette maquette</h2><div class="pitch__figs">' +
      '<div><b>' + D.universities.filter(u => u.type !== 'zone' && u.type !== 'autre').length + '</b><span>universités et grandes écoles, campus par campus</span></div>' +
      '<div><b>' + D.universities.filter(u => u.type === 'zone').length + '</b><span>zones de travail</span></div><div><b>' + D.lines.length + '</b><span>lignes</span></div><div><b>' + D.students.length + '</b><span>passagers, étudiants et employés</span></div></div>' +
      '<p class="pitch__note">Tout est simulé : il n’y a ni vrai serveur, ni vrais SMS, ni vrais paiements, ni vraie vérification de documents. Quatre comptes sont prêts : étudiante, employé, chauffeur et administrateur. Le menu Démo (touche D) permet de passer de l’un à l’autre.</p></section>' +

      '<section><h2>Le nom et le logo</h2><div class="pitch__brand">' + App.art.logo(84) +
      '<div><b>' + name + '</b><span>' + esc(C.nameMeaning) + '. Le logo montre un point relais et la route qui en part : l’aller, puis le retour. Jaune soleil et noir, les couleurs des minicars.</span></div></div>' +
      '<p class="pitch__note">Le mot est dans les dictionnaires Bamadaba (bambara-français) et An ka taa (bambara et dioula) : « taama », le voyage, la marche. En dioula on dit aussi « tagama ». Les cartes NFC et QR code aux couleurs du logo sont dans la page <button class="linklike" data-pitch-cards>Cartes</button>.</p></section>' +

      '<footer class="pitch__foot"><button class="btn" data-pitch-close style="width:auto;padding:0 26px">Ouvrir la maquette</button></footer>' +
      '</div></div>';
  }

  let map = null;
  App.pitch = {
    open() {
      const el = host();
      App.ui.closeAll();
      el.innerHTML = html();
      el.hidden = false;
      void el.offsetWidth;
      el.classList.add('is-open');
      el.querySelector('.pitch__scroll').scrollTop = 0;
      if (map) map.destroy();
      map = App.Map.network(el.querySelector('#pitch-map'), { top: 26, bottom: 26, left: 26, right: 26 });     // le plan du réseau
    },
    close() {
      const el = host();
      if (el.hidden) return;
      el.classList.remove('is-open');
      if (map) { map.destroy(); map = null; }
      setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 300);
    }
  };

  document.getElementById('pitch').addEventListener('click', e => {
    if (e.target.closest('[data-pitch-cards]')) { App.cardsPage.open(); return; }
    if (e.target.closest('[data-pitch-close]')) App.pitch.close();
  });
})();
