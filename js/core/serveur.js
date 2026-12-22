/* ==========================================================================
   LE VRAI SERVEUR
   Quand le serveur Taama répond (dossier taama-serveur), la maquette s'en
   sert pour : la connexion par code, les lignes et leurs places libres,
   l'abonnement, la présence, la montée (code du passager, validé par le
   chauffeur), le ticket jour (réserver, annuler, crédit), la ligne ouverte
   par le chauffeur et le suivi en direct.
   Quand il ne répond pas, rien ne change : tout reste simulé (core/api.js).

   Où est le serveur ?
   - sur cet ordinateur (page ouverte en localhost) : http://localhost:3000
   - ailleurs : ajoute ?serveur=https://… à l'adresse, une fois
   - pour revenir au tout simulé : ?serveur=non
   ========================================================================== */

(function () {
  const S = () => App.state, L = App.logic;
  const CLE = 'taama-serveur', CLE_JETONS = 'taama-jetons';
  const srv = App.serveur = { actif: false, url: null };

  let jetons = {};
  try { jetons = JSON.parse(localStorage.getItem(CLE_JETONS) || '{}'); } catch (e) { jetons = {}; }
  const garder = () => localStorage.setItem(CLE_JETONS, JSON.stringify(jetons));

  function adresse() {
    const p = new URLSearchParams(location.search).get('serveur');
    if (p) localStorage.setItem(CLE, p);
    const choix = p || localStorage.getItem(CLE);
    if (choix === 'non') return null;
    return choix || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:3000' : null);
  }

  /* Un compte de démonstration (e01, m01, d1) a un numéro d'essai connu du serveur. Un compte créé à la main garde le jeton reçu à la connexion. */
  const DEMO = /^([dem])(\d+)$/;
  const cle = role => { const acc = S()[role]; return acc && DEMO.test(acc.id) ? acc.id : 'nouveau-' + role; };
  const jeton = role => jetons[cle(role)];
  function numeroEssai(role) {
    const m = DEMO.exec((S()[role] || {}).id || '');
    return m ? '+225000000' + { d: '00', e: '01', m: '02' }[m[1]] + m[2].padStart(2, '0') : null;
  }

  srv.appel = async function (chemin, corps, role) {
    const entetes = { 'content-type': 'application/json' };
    if (role && jeton(role)) entetes.authorization = 'Bearer ' + jeton(role);
    let r;
    try { r = await fetch(srv.url + '/api' + chemin, { method: corps ? 'POST' : 'GET', headers: entetes, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(6000) }); }
    catch (e) { throw new Error('Le serveur ne répond pas. Réessaie dans un instant.'); }
    const d = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((d && d.message) || 'Le serveur a refusé la demande.'); e.status = r.status; throw e; }
    return d;
  };

  /* Ouvre la session du compte affiché. Rend true si le serveur connaît ce compte. */
  srv.connecter = async function (role) {
    if (!srv.actif || !S()[role]) return false;
    if (jeton(role)) {
      try { await srv.appel('/moi', null, role); return true; } catch (e) { if (e.status !== 401) throw e; delete jetons[cle(role)]; garder(); }
    }
    const telephone = numeroEssai(role);
    if (!telephone) return false;
    const c = await srv.appel('/auth/code', { telephone });
    if (!c.codePourEssai) return false;          // en production, le code n'arrive que par SMS
    const v = await srv.appel('/auth/verifier', { telephone, code: c.codePourEssai });
    jetons[cle(role)] = v.jeton; garder();
    return true;
  };

  /* Le chauffeur : sa session, puis les abonnés de ses lignes et les tickets jour réservés (aujourd'hui et demain) */
  let veille = null;
  async function chauffeur() {
    if (!(await srv.connecter('driver'))) return false;
    for (const x of await srv.appel('/chauffeur/lignes', null, 'driver')) {
      const l = S().lines.find(l => l.serverId === x.id);
      if (!l) continue;
      const p = await srv.appel('/chauffeur/lignes/' + x.id + '/passagers', null, 'driver');
      l.serverPax = p.tickets; l.serverSubs = p.passagers;
      l.serverFree = x.placesLibres; l.serverTicket = x.ticket;          // les places bougent quand quelqu'un s'abonne ou prend un ticket
    }
    App.store.save();
    if (!veille) veille = setInterval(() => { if (S().role === 'driver') chauffeur().then(() => App.router.refreshLive()).catch(() => {}); }, 20000);          // un ticket pris entre-temps apparaît sans recharger
    return true;
  }

  /* Le passager : sa session, puis son crédit, que le serveur tient à jour */
  async function passager() {
    if (!(await srv.connecter('student'))) return false;
    S().credit = (await srv.appel('/tickets', null, 'student')).credit;
    const st = S().student, line = st.sub && S().lines.find(l => l.id === st.sub.lineId);          // ma présence d'aujourd'hui, si je l'ai déjà donnée (sur un autre appareil, par exemple)
    if (line && line.serverId) (await srv.appel('/presences', null, 'student')).forEach(p => {
      if (p.ligneId === line.serverId) st.presence[p.horaire === line.aller ? 'aller' : 'retour'] = p.etat === 'absent' ? 'absent' : 'confirmed';
    });
    App.store.save();
    return true;
  }
  const horloge = () => App.util.fromMin(S().clock);          // l'heure de la démonstration : le serveur l'accepte tant qu'il n'est pas en production

  /* Les lignes du serveur : on retrouve chacune dans la maquette, ou on l'ajoute si un chauffeur l'a ouverte depuis. */
  srv.chargerLignes = async function () {
    const liste = await srv.appel('/lignes'), prises = new Set();
    S().lines.forEach(l => { delete l.serverId; delete l.serverFree; delete l.serverTicket; });          // serverPax (les tickets vus par le chauffeur) reste jusqu'au prochain chargement
    liste.forEach(x => {
      let l = S().lines.find(l => !prises.has(l.id) && l.status === 'published' && l.relayId === x.relais.id && l.univId === x.destination.id && l.aller === x.aller);
      if (!l) {
        const chemin = L.path(x.relais.id, x.destination.id), relais = L.relay(x.relais.id);
        const dr = (App.data.drivers || []).find(d => d.prenom === x.chauffeur.prenom && d.nom === x.chauffeur.nom);
        l = { id: 'S' + x.id, driverId: dr ? dr.id : S().driver.id, relayId: x.relais.id, univId: x.destination.id, aller: x.aller, retours: x.retours, days: x.jours,
          seats: x.places, month: x.prix.month, minutes: chemin.minutes, status: 'published', enRoute: x.enRoute, route: chemin.route, approach: relais.approach };
        S().lines.push(l);
      }
      prises.add(l.id);
      l.serverId = x.id; l.serverFree = x.placesLibres; l.month = x.prix.month;
      l.serverTicket = x.ticket;          // { prix, aujourdhui: { '06:30': places }, demain: { … } }
    });
    App.store.save();
    return liste.length;
  };

  /* ---------- Suivi en direct ---------- */
  let ws = null, dernierEnvoi = 0;
  const suivis = new Map();          // identifiant de ligne sur le serveur -> dernière position reçue
  function direct() {
    if (ws && ws.readyState <= 1) return ws;
    ws = new WebSocket(srv.url.replace(/^http/, 'ws') + '/direct');
    ws.onopen = () => suivis.forEach((_, id) => ws.send(JSON.stringify({ type: 'suivre', ligneId: id })));
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.type === 'position' && suivis.has(m.ligneId)) suivis.set(m.ligneId, { pos: [m.x, m.y], angle: m.angle || 0, t: Date.now() });
    };
    return ws;
  }

  /* Côté chauffeur : envoie la position du minicar, une fois par seconde au plus */
  srv.envoyerPosition = function (line, at) {
    if (!srv.actif || !line || !line.serverId || !jeton('driver') || Date.now() - dernierEnvoi < 1000) return;
    const w = direct();
    if (w.readyState !== 1) return;
    dernierEnvoi = Date.now();
    w.send(JSON.stringify({ type: 'position', jeton: jeton('driver'), ligneId: line.serverId, x: Math.round(at.pos[0]), y: Math.round(at.pos[1]), angle: at.angle }));
  };

  /* Côté passager : la position envoyée par le chauffeur, si elle a moins de 4 secondes. Sinon null : l'écran garde sa propre simulation. */
  srv.positionRecue = function (line) {
    if (!srv.actif || !line || !line.serverId) return null;
    if (!suivis.has(line.serverId)) {
      suivis.set(line.serverId, null);
      const w = direct();
      if (w.readyState === 1) w.send(JSON.stringify({ type: 'suivre', ligneId: line.serverId }));
    }
    const d = suivis.get(line.serverId);
    return d && Date.now() - d.t < 4000 ? d : null;
  };

  /* ---------- Les fonctions de core/api.js, quand le serveur est là ---------- */
  const simule = Object.assign({}, App.api);

  App.api.sendCode = phone => !srv.actif ? simule.sendCode(phone)
    : srv.appel('/auth/code', { telephone: phone }).then(d => ({ code: d.codePourEssai || '', len: 6, reel: true }));

  App.api.verifyCode = (phone, code) => !srv.actif ? Promise.resolve(true)
    : srv.appel('/auth/verifier', { telephone: phone, code }).then(v => { jetons['nouveau-student'] = v.jeton; garder(); return true; });

  /* Rend l'abonnement créé sur le serveur, ou null si la ligne n'existe que dans la maquette */
  App.api.subscribe = (line, plan) => !srv.actif || !line.serverId ? Promise.resolve(null)
    : srv.connecter('student').then(ok => ok ? srv.appel('/abonnements', { ligneId: line.serverId, formule: plan.id }, 'student') : null)
      .then(a => { if (a) line.serverFree = Math.max(0, line.serverFree - 1); return a; });

  /* Présence : « je serai là » ou « je ne viens pas », pour un départ d'aujourd'hui */
  App.api.setPresence = (line, time, etat) => !srv.actif || !line || !line.serverId ? Promise.resolve(null)
    : passager().then(ok => ok ? srv.appel('/presences', { ligneId: line.serverId, horaire: time, etat, horloge: horloge() }, 'student') : null);

  /* Montée. Le passager demande son code (6 caractères, 2 minutes, une seule fois) ; le chauffeur le fait valider par le serveur.
     Le code est dessiné en vrai QR code (« TAAMA:PTSYVJ ») : le chauffeur le lit avec la caméra quand son navigateur sait le faire, sinon il le tape. */
  App.api.boardCode = () => !srv.actif ? Promise.resolve(null)
    : passager().then(ok => ok ? srv.appel('/qr', {}, 'student') : null).catch(() => null);
  App.api.board = (line, time, code) => srv.connecter('driver').then(() => srv.appel('/chauffeur/lignes/' + line.serverId + '/montees', { code, horaire: time }, 'driver'));
  /* Le navigateur sait-il lire un QR code avec la caméra ? (oui sur Chrome pour Android ; pas sur Windows) */
  srv.peutScanner = () => srv.actif && 'BarcodeDetector' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  /* Le texte lu dans un QR code de montée → le code, ou null si ce n'est pas un QR code Taama */
  srv.codeLu = texte => { const m = /^TAAMA:([A-Z0-9]{6})$/.exec(String(texte || '').trim().toUpperCase()); return m ? m[1] : null; };

  /* Écrit le code sous le QR code, et le renouvelle avant qu'il n'expire. Rend la fonction qui arrête. */
  srv.afficherCode = function (el) {
    if (!srv.actif || !el) return () => {};
    let fini = false, minuteur = null;
    const demander = () => App.api.boardCode().then(r => {
      if (fini || !r || !el.isConnected) return;
      const dessin = el.previousElementSibling;          // le cadre du QR code, juste au-dessus
      if (dessin && dessin.classList.contains('qr')) dessin.innerHTML = App.art.qrReal('TAAMA:' + r.code);
      el.innerHTML = 'Code à dire au chauffeur s’il ne peut pas scanner : <b style="font-size:20px;letter-spacing:3px;display:block;margin-top:4px;color:var(--ink,#111)">' + r.code.slice(0, 3) + ' ' + r.code.slice(3) + '</b>';
      minuteur = setTimeout(demander, (r.valableSecondes - 15) * 1000);
    });
    demander();
    return () => { fini = true; clearTimeout(minuteur); };
  };

  /* Ticket jour. Rend le ticket créé sur le serveur (avec le crédit restant), ou null si la ligne n'existe que dans la maquette */
  App.api.bookTicket = (line, times, today, stop) => !srv.actif || !line.serverId ? Promise.resolve(null)
    : passager().then(ok => ok ? srv.appel('/tickets', { ligneId: line.serverId, horaires: times, jour: today ? 'aujourdhui' : 'demain', arret: stop || null, horloge: horloge() }, 'student') : null)
      .then(t => t ? srv.chargerLignes().then(() => t) : null);

  /* Annuler : c'est le serveur qui dit si le crédit est rendu */
  App.api.cancelTicket = ticket => !srv.actif || !ticket.serverId ? Promise.resolve(null)
    : passager().then(ok => ok ? srv.appel('/tickets/' + ticket.serverId + '/annuler', { horloge: horloge() }, 'student') : null)
      .then(r => r ? srv.chargerLignes().then(() => r) : null);

  App.api.createLine = data => !srv.actif || data.status !== 'published' ? Promise.resolve(null)
    : srv.connecter('driver').then(ok => ok ? srv.appel('/lignes', { relaisId: data.relayId, destinationId: data.univId, aller: data.aller, retours: data.retours, jours: data.days, places: data.seats, enRoute: data.enRoute }, 'driver') : null);

  /* Les places libres viennent du serveur quand il les connaît */
  const placesSimulees = L.seatsLeft;
  L.seatsLeft = line => srv.actif && line.serverFree != null ? line.serverFree : placesSimulees(line);

  /* Les places d'un départ, pour le ticket jour : celles du serveur, plus la place rendue par la liste d'attente de la démonstration */
  const planSimule = L.seatPlan;
  L.seatPlan = (line, time, day) => {
    const plan = planSimule(line, time, day), t = srv.actif && line.serverTicket;
    const n = t ? t[(day || 'tomorrow') === 'today' ? 'aujourdhui' : 'demain'][time] : null;
    if (n == null) return plan;
    return { rows: plan.rows, free: n + L.waits().filter(w => w.lineId === line.id && w.time === time && w.status === 'offered').length };
  };

  /* Les tickets jour d'un départ, pour le chauffeur : ceux du serveur quand il les a envoyés */
  const ticketsSimules = L.ticketsFor, monteeSimulee = L.boardOf;
  L.ticketsFor = (lineId, time, day) => {
    const line = S().lines.find(l => l.id === lineId);
    if (!srv.actif || !line || !line.serverPax) return ticketsSimules(lineId, time, day);
    const quand = day === 'today' ? 'aujourdhui' : 'demain';
    return line.serverPax.filter(t => t.quand === quand && t.horaires.includes(time))
      .map(t => ({ id: 'srv-' + t.prenom + '-' + t.nom, prenom: t.prenom, nom: t.nom, arretServeur: t.arret }));
  };
  L.boardOf = (person, line) => person.arretServeur ? { name: person.arretServeur } : person.id && String(person.id).startsWith('srv-') ? null : monteeSimulee(person, line);

  /* Les abonnés d'une ligne, pour le chauffeur : ceux du serveur quand il les a envoyés.
     Un abonné connu de la maquette garde sa fiche d'exemple (filière, présence) ; un nouveau compte apparaît avec son nom seul. */
  const abonnesSimules = L.subscribers;
  L.subscribers = lineId => {
    const line = S().lines.find(l => l.id === lineId);
    if (!srv.actif || !line || !line.serverSubs) return abonnesSimules(lineId);
    const connus = App.data.students.filter(s => s.lineId === lineId), pris = new Set();
    return line.serverSubs.map(a => {
      const fiche = connus.find(s => !pris.has(s.id) && s.prenom === a.prenom && s.nom === a.nom);
      if (fiche) pris.add(fiche.id);
      return Object.assign({}, fiche || { id: 'srv-' + a.prenom + '-' + a.nom, prenom: a.prenom || 'Passager', nom: a.nom || '', presence: 'default', absences: 0 }, { serverPresence: a.presences || {} });
    }).filter(s => !S().released.includes(s.id));
  };

  /* La présence d'un départ, pour le chauffeur : la réponse envoyée au serveur passe avant l'exemple de la maquette */
  const passagersSimules = L.passengers, ETATS = { 'confirmé': 'confirmed', absent: 'absent' };
  L.passengers = (line, time) => passagersSimules(line, time).map(p => {
    const e = p.serverPresence && ETATS[p.serverPresence[time]];
    return e ? Object.assign({}, p, { presence: e }) : p;
  });

  function pastille(texte, ok) {
    let el = document.getElementById('srv-pastille');
    if (!el) { el = document.createElement('div'); el.id = 'srv-pastille'; document.body.appendChild(el); }
    el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:50;font:600 12px/1 system-ui,sans-serif;padding:8px 12px;border-radius:999px;color:#fff;background:' + (ok ? '#0E7A4B' : '#555') + (innerWidth < 700 ? ';display:none' : '');
    el.textContent = texte;
  }

  /* Appelé une fois au démarrage (main.js) */
  srv.demarrer = async function () {
    srv.url = adresse();
    if (!srv.url) return false;
    try {
      const r = await fetch(srv.url + '/api/sante', { signal: AbortSignal.timeout(1500) });
      if (!r.ok || !(await r.json()).ok) return false;
    } catch (e) { return false; }
    srv.actif = true;
    try {
      const n = await srv.chargerLignes();
      pastille('Serveur connecté · ' + n + ' lignes', true);
      const role = S().role;
      if (role === 'student') await passager(); else if (role === 'driver') await chauffeur();
    } catch (e) { pastille('Serveur : ' + e.message, false); }
    const ouvrir = App.useDemoAccount;          // un compte de démonstration ouvre aussi sa session sur le serveur
    App.useDemoAccount = function (who) {
      ouvrir(who);
      const role = who === 'employee' ? 'student' : who;
      if (role === 'student') passager().then(() => App.router.refreshLive()).catch(() => {}); else if (role === 'driver') chauffeur().then(() => App.router.refreshLive()).catch(() => {});
    };
    App.router.refreshLive();
    return true;
  };
})();
