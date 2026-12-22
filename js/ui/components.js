/* ==========================================================================
   LES BRIQUES D'INTERFACE
   De petites fonctions qui renvoient du HTML prêt à insérer : en-tête,
   ligne de liste, champ de formulaire, carte chauffeur… Les écrans les
   assemblent, ce qui garde le même style partout.
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;

  /* En-tête d'écran : bouton retour, titre, action à droite */
  ui.head = function (title, opts) {
    opts = opts || {};
    const left = opts.back === false ? '<span class="head__side"></span>'
      : '<button class="iconbtn iconbtn--flat" data-back aria-label="Retour">' + icon(opts.close ? 'close' : 'back', 24) + '</button>';
    return '<header class="head">' + left + '<h1 class="head__title">' + esc(title || '') + '</h1>' +
      (opts.right || '<span class="head__side"></span>') + '</header>';
  };

  ui.avatar = function (person, size) { return App.art.avatar(person, size || 44); };

  ui.chip = function (text, tone, ic) {
    return '<span class="chip' + (tone ? ' chip--' + tone : '') + '">' + (ic ? icon(ic, 14) : '') + esc(text) + '</span>';
  };

  ui.verified = function (text) {
    return '<span class="badge-verified">' + icon('shieldCheck', 15) + esc(text || 'Vérifié') + '</span>';
  };

  ui.stars = function (rating, count) {
    if (!rating) return '<span class="small muted">Nouveau</span>';
    return '<span class="stars">' + icon('star', 15) + String(rating).replace('.', ',') +
      (count ? '<span class="muted" style="font-weight:500">(' + count + ')</span>' : '') + '</span>';
  };

  /* Ligne de liste. attrs : attributs HTML en plus (data-go, data-act…) */
  ui.row = function (o) {
    const tag = o.attrs ? 'button' : 'div';
    return '<' + tag + ' class="row" ' + (o.attrs || '') + '>' +
      (o.left || (o.icon ? '<span class="row__icon' + (o.tone ? ' row__icon--' + o.tone : '') + '">' + icon(o.icon) + '</span>' : '')) +
      '<span class="row__main"><span class="row__title">' + o.title + '</span>' +
      (o.sub ? '<span class="row__sub" style="display:block">' + o.sub + '</span>' : '') + '</span>' +
      '<span class="row__right">' + (o.right || '') + (o.attrs && o.chevron !== false ? icon('chevron', 18) : '') + '</span>' +
      '</' + tag + '>';
  };

  ui.field = function (o) {
    return '<label class="field"><span class="field__label">' + esc(o.label) + '</span>' +
      '<input class="input" id="' + o.id + '" type="' + (o.type || 'text') + '" value="' + esc(o.value || '') + '" placeholder="' + esc(o.placeholder || '') + '" ' + (o.attrs || '') + '></label>';
  };

  ui.select = function (o) {
    return '<label class="field">' + (o.label ? '<span class="field__label">' + esc(o.label) + '</span>' : '') +
      '<select class="select' + (o.small ? ' select--s' : '') + '" id="' + o.id + '" ' + (o.attrs || '') + '>' +
      o.options.map(op => {
        const v = typeof op === 'string' ? op : op.v, t = typeof op === 'string' ? op : op.t;
        return '<option value="' + esc(v) + '"' + (v === o.value ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select></label>';
  };

  ui.switch = function (id, on, label) {
    return '<button class="switch" role="switch" id="' + id + '" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + esc(label) + '" data-act="' + id + '"></button>';
  };

  ui.note = function (text, tone, ic) {
    return '<div class="note' + (tone ? ' note--' + tone : '') + '">' + icon(ic || 'info', 18) + '<span>' + text + '</span></div>';
  };

  /* La consigne du moment : une seule règle, celle qui compte maintenant.
     Un toucher ouvre l'écran de toutes les consignes. */
  ui.consigne = function (text) {
    return '<button class="consigne" data-go="rules" aria-label="Consigne : ' + esc(text) + ' Voir toutes les consignes">' +
      icon('shieldCheck', 18) + '<span>' + esc(text) + '</span>' + icon('chevron', 16) + '</button>';
  };

  /* La pastille d'une ligne (L1, L2…) : la même couleur que son minicar sur la carte */
  ui.lineBadge = function (line) {
    const L = App.logic;
    return '<span class="linebadge" style="background:' + L.lineColor(line) + ';color:' + L.lineInk(line) + '">' + esc(L.lineBadge(line)) + '</span>';
  };

  /* ---------- Sur la carte : la carte d'info en verre ---------- */
  /* Le contenu du panneau du bas : un résumé toujours visible, un détail qu'on déplie, et le bouton principal.
     « rule » : la consigne du moment (facultative). Elle s'affiche sous le résumé ; sur un petit téléphone,
     elle passe dans le détail pour laisser la place à la carte (voir .sheet__rule dans css/components.css). */
  ui.sheetCard = function (sum, more, cta, rule) {
    const strip = rule ? ui.consigne(rule) : '';
    return '<div class="sheet__sum">' + sum + strip + '</div>' +
      '<div class="sheet__more"><div class="sheet__scroll">' + (strip ? '<div class="sheet__rule">' + strip + '</div>' : '') + (more || '') + '</div></div>' +
      (cta ? '<div class="sheet__cta">' + cta + '</div>' : '');
  };
  ui.sheetShell = '<div class="sheet glass" id="sheet"><button class="sheet__handle" aria-label="Afficher ou masquer le détail"></button><div id="sheet-content" style="display:contents"></div></div>';

  /* Le résumé d'une ligne en direct : pastille de la ligne, destination, prochain arrêt, temps restant,
     puis la frise des arrêts avec le minicar qui avance.
     o : { line, title, sub, eta, etaSub, stops: [{ name, time }], progress (0 à 100) } */
  ui.liveCard = function (o) {
    const L = App.logic, color = L.lineColor(o.line);
    const stops = o.stops || [];
    return '<div class="lc" style="--lc:' + color + ';--lc-ink:' + L.lineInk(o.line) + '">' +
      '<div class="lc__head"><span class="lc__badge">' + esc(L.lineBadge(o.line)) + '</span>' +
      '<div class="lc__main"><b>' + o.title + '</b><span>' + (o.sub || '') + '</span></div>' +
      '<div class="lc__eta"><b' + (o.etaId ? ' id="' + o.etaId + '"' : '') + '>' + o.eta + '</b><span>' + (o.etaSub || '') + '</span></div></div>' +
      ui.liveTrack(stops, o.progress || 0) + '</div>';
  };
  ui.liveTrack = function (stops, progress) {
    return '<div class="lc__line"><div class="lc__track"><i class="lc__fill" style="width:' + progress + '%"></i>' +
      stops.map((s, i) => '<u style="left:' + (stops.length > 1 ? i / (stops.length - 1) * 100 : 0) + '%"></u>').join('') +
      '<span class="lc__bus" style="left:' + progress + '%">' + icon('bus', 14) + '</span></div>' +
      '<div class="lc__stops">' + stops.map(s => '<span><b>' + esc(s.name) + '</b><em>' + esc(s.time || '') + '</em></span>').join('') + '</div></div>';
  };
  /* Fait avancer le minicar sur la frise (root : l'élément qui contient la frise) */
  ui.liveProgress = function (root, pct) {
    if (!root) return;
    const f = root.querySelector('.lc__fill'), b = root.querySelector('.lc__bus');
    if (f) f.style.width = pct + '%';
    if (b) b.style.left = pct + '%';
  };

  /* La barre d'onglets en verre, sous la carte d'info */
  ui.mapTabs = function (role) {
    const tabs = role === 'driver'
      ? [['d.home', 'map', 'Carte'], ['d.lines', 'route', 'Lignes'], ['d.revenue', 'coins', 'Recettes'], ['settings', 'settings', 'Réglages']]
      : [['s.home', 'map', 'Carte'], ['s.lines', 'route', 'Lignes'], ['s.sub', 'ticket', 'Abonnement'], ['settings', 'settings', 'Réglages']];
    return '<nav class="maptabs glass" aria-label="Navigation">' + tabs.map((t, i) =>
      '<button' + (i ? ' data-go="' + t[0] + '"' : ' aria-current="page"') + '>' + icon(t[1], 22) + '<span>' + t[2] + '</span></button>').join('') + '</nav>';
  };

  /* Itinéraire en deux points : départ au point relais, arrivée à l'université */
  ui.itin = function (line, time, opts) {
    const L = App.logic;
    opts = opts || {};
    const relay = L.relay(line.relayId), univ = L.univ(line.univId);
    const isReturn = time && time !== line.aller;
    const b = L.board(line);                       // l'arrêt en route que j'ai choisi, s'il y en a un
    const from = isReturn ? univ.short + ', ' + univ.commune : b ? b.name : relay.name;
    const to = isReturn ? (b ? b.name : relay.name) : univ.name;
    const t = time || line.aller;
    const fromSub = b && !isReturn ? 'Tu montes en route vers ' + U.fromMin(U.toMin(t) + b.offset) : 'Départ à ' + t;
    const toSub = 'Arrivée vers ' + U.fromMin(U.toMin(t) + line.minutes - (b && isReturn ? b.offset : 0));
    return '<div class="itin">' +
      '<div class="itin__pt"><i class="itin__dot"></i><div><b>' + esc(from) + '</b><span>' + (opts.fromSub || fromSub) + '</span></div></div>' +
      '<div class="itin__pt"><i class="itin__sq"></i><div><b>' + esc(to) + '</b><span>' + (opts.toSub || toSub) + '</span></div></div>' +
      '</div>';
  };

  /* Carte résumé d'un chauffeur (photo, note, minicar, plaque).
     opts.compact : version courte pour le suivi du trajet. On y garde la plaque,
     car c'est elle qui permet de reconnaître le minicar au point relais. */
  ui.driverCard = function (driver, attrs, opts) {
    opts = opts || {};
    const tag = attrs ? 'button' : 'div';
    const car = opts.compact ? (driver.plate || driver.vehicle || 'Minicar')
      : (driver.vehicle || 'Minicar') + (driver.plate ? ', ' + driver.plate : '');
    return '<' + tag + ' class="drivercard' + (opts.compact ? ' drivercard--compact' : '') + '" ' + (attrs || '') + '>' +
      ui.avatar(driver, opts.compact ? 44 : 52) +
      '<span class="drivercard__main"><span class="drivercard__name"><b>' + esc(driver.prenom + ' ' + driver.nom) + '</b>' +
      (driver.verif === 'approved' ? icon('shieldCheck', 17) : '') + '</span>' +
      '<span class="drivercard__sub">' +
      (driver.rating ? '<span class="stars">' + icon('star', 13) + String(driver.rating).replace('.', ',') + '</span>' : '') +
      '<span>' + esc(car) + '</span></span></span>' +
      (attrs && !opts.compact ? icon('chevron', 18) : '') +
      '</' + tag + '>';
  };

  /* Pastille d'état de présence d'un passager */
  ui.presence = function (p) {
    return { confirmed: ui.chip('Confirmé', 'ok', 'check'), default: ui.chip('Présent par défaut', ''), absent: ui.chip('Absent signalé', 'danger'), boarded: ui.chip('À bord', 'accent', 'check'), none: ui.chip('À confirmer', 'warn') }[p] || '';
  };

  /* Tuile d'un moyen de paiement Mobile Money */
  ui.operator = function (op, selected) {
    return '<button class="optile' + (selected ? ' is-selected' : '') + '" data-act="operator" data-id="' + op.id + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
      '<span class="optile__logo" style="background:' + op.color + ';color:' + op.ink + '">' + esc(op.short) + '</span>' +
      '<span class="optile__name">' + esc(op.name) + '</span><span class="optile__check">' + icon('check', 16) + '</span></button>';
  };

  /* Graphique en barres simple. data : [{ label, value }] */
  ui.bars = function (data, fmt) {
    const max = Math.max.apply(null, data.map(d => d.value)) || 1;
    return '<div class="bars">' + data.map((d, i) => {
      const last = i === data.length - 1;
      return '<div class="bars__col' + (last ? ' is-last' : '') + '"><span class="bars__val">' + (fmt ? fmt(d.value) : d.value) + '</span>' +
        '<i style="height:' + Math.max(4, Math.round(d.value / max * 100)) + '%"></i><span class="bars__label">' + esc(d.label) + '</span></div>';
    }).join('') + '</div>';
  };

  /* Bandeau affiché tant que le compte n'est pas validé */
  ui.verifBanner = function () {
    const me = App.me();
    if (!me || me.verif === 'approved' || App.state.role === 'admin') return '';
    if (me.verif === 'rejected') return '<button class="verifbar verifbar--warn" data-go="kyc.pending">' + icon('alert', 18) + '<span>Un document est à renvoyer</span>' + icon('chevron', 16) + '</button>';
    return '<button class="verifbar" data-go="kyc.pending">' + icon('clock', 18) + '<span>Vérification du compte en cours</span>' + icon('chevron', 16) + '</button>';
  };
})();
