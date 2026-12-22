/* ==========================================================================
   LES CARTES PHYSIQUES (NFC et QR code)
   Ce fichier dessine les cartes en SVG : c'est un dessin fait de formes et de
   texte, donc il reste net à n'importe quelle taille, à l'écran comme chez
   l'imprimeur.

   Format : celui d'une carte bancaire, 85,6 × 54 mm.
   Dans le dessin, 1 unité = 0,1 mm. La carte fait donc 856 × 540 unités.
   Avec { bleed: true }, on ajoute 3 mm de « fond perdu » tout autour : le
   fond déborde, pour que la coupe ne laisse pas de liseré blanc.

   App.cards.MODELS             les 7 modèles (3 NFC, 3 QR code, 1 entreprise)
   App.cards.FILLS, PATTERNS    les fonds et les motifs du design libre (voir plus bas)
   App.cards.svg(modèle, face, titulaire, { bleed })   face = 'recto' | 'verso'
   App.cards.holder(personne, rôle)                    prépare les textes de la carte
   ========================================================================== */

(function () {
  const Y = App.config.brand || '#FFC72C';
  const W = 856, H = 540, BLEED = 30;
  const FONT = 'font-family="Inter, system-ui, Segoe UI, Roboto, Arial, sans-serif"';
  const xml = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cut = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1).trim() + '…' : String(s));

  /* bg : fond, ink : texte, soft : texte secondaire, accent : couleur d'appui, onAccent : texte posé sur l'accent */
  const LOOKS = {
    soleil: { label: 'Soleil', bg: Y, ink: '#000000', soft: 'rgba(0,0,0,.62)', accent: '#000000', onAccent: Y, tile: 'rgba(0,0,0,.1)' },
    nuit: { label: 'Nuit', bg: '#000000', ink: '#FFFFFF', soft: 'rgba(255,255,255,.66)', accent: Y, onAccent: '#000000', tile: 'rgba(255,255,255,.12)' },
    clair: { label: 'Clair', bg: '#FFFFFF', ink: '#000000', soft: 'rgba(0,0,0,.58)', accent: Y, onAccent: '#000000', tile: '#F1F1F1' }
  };

  const MODELS = [
    { id: 'nfc-soleil', tech: 'nfc', look: 'soleil', name: 'NFC Soleil' },
    { id: 'nfc-nuit', tech: 'nfc', look: 'nuit', name: 'NFC Nuit' },
    { id: 'nfc-clair', tech: 'nfc', look: 'clair', name: 'NFC Clair' },
    { id: 'qr-soleil', tech: 'qr', look: 'soleil', name: 'QR Soleil' },
    { id: 'qr-nuit', tech: 'qr', look: 'nuit', name: 'QR Nuit' },
    { id: 'qr-clair', tech: 'qr', look: 'clair', name: 'QR Clair' },
    { id: 'entreprise', tech: 'nfc', look: 'nuit', name: 'Entreprise', premium: true }
  ];

  /* ---------- Petites briques de dessin ---------- */
  const text = (x, y, size, weight, fill, str, extra) =>
    '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + weight + '" fill="' + fill + '" ' + FONT + ' ' + (extra || '') + '>' + xml(str) + '</text>';

  /* Le logo (rond + route) dans la couleur voulue, à la taille voulue */
  const mark = (x, y, size, color, opacity) =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + size / 64 + ')"' + (opacity ? ' opacity="' + opacity + '"' : '') + '>' + App.art.markPath(color) + '</g>';

  /* Le symbole « sans contact » : trois ondes */
  const waves = (x, y, k, color) =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="none" stroke="' + color + '" stroke-width="9" stroke-linecap="round">' +
    '<path d="M0 -26a40 40 0 0 1 0 52"/><path d="M20 -42a64 64 0 0 1 0 84"/><path d="M40 -58a88 88 0 0 1 0 116"/></g>';

  /* Le QR code (simulé) du titulaire, posé sur un carré blanc */
  const qr = (x, y, size, seed) =>
    '<rect x="' + (x - 14) + '" y="' + (y - 14) + '" width="' + (size + 28) + '" height="' + (size + 28) + '" rx="18" fill="#fff"/>' +
    App.art.qr(seed).replace('<svg ', '<svg x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" ');

  /* La photo du titulaire : ses initiales (dans la maquette, on ne dessine pas de visage) */
  let clipId = 0;
  function photo(x, y, w, h, holder, look) {
    // Le titulaire a choisi sa photo : on la pose dans le cadre, coins arrondis (clipPath découpe ce qui dépasse)
    if (holder.photo) {
      const id = 'tcard-photo-' + (++clipId);
      return '<clipPath id="' + id + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16"/></clipPath>' +
        '<image href="' + holder.photo + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + ')"/>';
    }
    // Sinon : une silhouette et les initiales
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16" fill="' + look.tile + '"/>' +
      '<circle cx="' + (x + w / 2) + '" cy="' + (y + h * .4) + '" r="' + w * .21 + '" fill="' + look.soft + '" opacity=".45"/>' +
      '<path d="M' + (x + w * .16) + ' ' + (y + h) + 'c0-' + h * .3 + ' ' + w * .15 + '-' + h * .36 + ' ' + w * .34 + '-' + h * .36 + 's' + w * .34 + ' ' + h * .06 + ' ' + w * .34 + ' ' + h * .36 + 'z" fill="' + look.soft + '" opacity=".45"/>' +
      text(x + w / 2, y + h - 16, 22, 700, look.ink, holder.initials, 'text-anchor="middle"');
  }

  /* La pastille du type : Étudiant, Employé, Chauffeur */
  function pill(right, y, label, look) {
    const w = 34 + label.length * 15.5;
    return '<rect x="' + (right - w) + '" y="' + y + '" width="' + w + '" height="46" rx="23" fill="' + look.accent + '"/>' +
      text(right - w / 2, y + 31, 24, 700, look.onAccent, label, 'text-anchor="middle"');
  }

  /* ---------- Recto ---------- */
  function recto(model, h, look) {
    const qrModel = model.tech === 'qr', premium = model.premium;
    const left = qrModel ? 262 : 48;            // les modèles QR ont une bande à gauche qui porte la photo
    let s = '';

    // Le décor : le grand logo en filigrane (NFC), ou la bande et ses petits carrés (QR)
    if (qrModel) {
      s += '<rect x="-' + BLEED + '" y="-' + BLEED + '" width="' + (214 + BLEED) + '" height="' + (H + 2 * BLEED) + '" fill="' + look.accent + '"/>' +
        [[748, 396, 26], [782, 430, 26], [748, 464, 26], [714, 430, 26], [782, 362, 16], [714, 372, 16]].map(q =>
          '<rect x="' + q[0] + '" y="' + q[1] + '" width="' + q[2] + '" height="' + q[2] + '" rx="5" fill="' + look.ink + '" opacity=".1"/>').join('');
    } else {
      s += mark(402, 40, 560, look.ink, premium ? .1 : .08);
    }
    if (premium) s += '<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="22" fill="none" stroke="' + Y + '" stroke-width="2.5"/>';

    // En haut : le logo et le nom
    s += mark(left, 42, 62, qrModel ? look.ink : look.ink === '#FFFFFF' ? Y : look.ink) +
      text(left + 76, 91, 44, 700, look.ink, App.config.appName, 'letter-spacing="-.5"') +
      (premium ? text(left + 76 + 158, 91, 26, 500, Y, 'Entreprise') : '');

    // En haut à droite : le type de carte, ou le logo de l'entreprise cliente (modèle premium)
    if (premium) {
      s += '<rect x="' + (W - 48 - 92) + '" y="42" width="92" height="92" rx="20" fill="#FFFFFF"/>' +
        text(W - 48 - 46, 103, 40, 700, '#000000', h.companyInitials || 'NC', 'text-anchor="middle"') +
        text(W - 48, 164, 20, 500, look.soft, cut(h.company || '', 26), 'text-anchor="end"');
    } else s += pill(W - 48, 50, h.type, look);

    // La photo
    if (qrModel) s += photo(34, 150, 150, 190, h, { tile: look.onAccent === '#000000' ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.16)', soft: look.onAccent, ink: look.onAccent });
    else s += photo(48, 168, 158, 198, h, look);

    // Le titulaire
    const tx = qrModel ? left : 240;
    s += text(tx, 222, 42, 700, look.ink, cut(h.name, 22), 'letter-spacing="-.4"') +
      text(tx, 266, 25, 500, look.soft, premium ? h.type + ', ' + cut(h.role || '', 24) : cut(h.org, 34)) +
      (model.tech === 'nfc' ? waves(W - 110, 286, .62, look.ink === '#FFFFFF' ? Y : look.ink) : '');

    // En bas : le numéro et la date de validité
    s += text(tx, 420, 18, 500, look.soft, 'Numéro de carte') + text(tx, 458, 30, 600, look.ink, h.number, 'letter-spacing="1"') +
      text(tx + 375, 420, 18, 500, look.soft, 'Valable jusqu’au') + text(tx + 375, 458, 30, 600, look.ink, h.until);
    return s;
  }

  /* ---------- Verso ---------- */
  function verso(model, h, look) {
    let s = '';
    if (model.premium) s += '<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="22" fill="none" stroke="' + Y + '" stroke-width="2.5"/>';
    const strong = look.ink === '#FFFFFF' ? Y : look.ink;

    if (model.tech === 'qr') {
      s += qr(62, 96, 300, h.id) +
        text(430, 170, 40, 700, look.ink, 'Présente cette carte') + text(430, 218, 40, 700, look.ink, 'à la montée') +
        text(430, 274, 23, 500, look.soft, 'Le chauffeur scanne ce QR code.') +
        text(430, 306, 23, 500, look.soft, 'Elle marche même si ton téléphone') + text(430, 338, 23, 500, look.soft, 'est éteint.');
    } else {
      // La zone NFC : l'endroit à approcher du téléphone du chauffeur
      s += '<rect x="56" y="90" width="300" height="300" rx="36" fill="' + look.tile + '"/>' +
        '<rect x="56" y="90" width="300" height="300" rx="36" fill="none" stroke="' + strong + '" stroke-width="3" stroke-dasharray="3 14" stroke-linecap="round"/>' +
        waves(166, 240, 1.25, strong) + text(206, 366, 20, 600, look.soft, 'Zone NFC', 'text-anchor="middle"') +
        text(420, 170, 40, 700, look.ink, 'Présente cette carte') + text(420, 218, 40, 700, look.ink, 'à la montée') +
        text(420, 274, 23, 500, look.soft, 'Sans contact : approche-la du') +
        text(420, 306, 23, 500, look.soft, 'téléphone du chauffeur. Elle marche') + text(420, 338, 23, 500, look.soft, 'même si ton téléphone est éteint.');
    }
    // Le pied : carte personnelle, numéro, logo
    s += '<rect x="56" y="436" width="' + (W - 112) + '" height="2" fill="' + look.ink + '" opacity=".14"/>' +
      text(56, 478, 19, 500, look.soft, model.premium ? 'Abonnement pris en charge par ' + cut(h.company || 'l’entreprise', 30) + '.' : 'Carte personnelle. Trouvée ? Rends-la à un chauffeur ' + App.config.appName + '.') +
      text(56, 506, 19, 500, look.soft, h.number) +
      mark(W - 56 - 150, 456, 40, strong) + text(W - 56, 487, 30, 700, look.ink, App.config.appName, 'text-anchor="end" letter-spacing="-.3"');
    return s;
  }

  /* ======================================================================
     LE DESIGN LIBRE
     Le titulaire compose lui-même le recto de sa carte : un fond (couleur,
     dégradé ou sa propre photo), un motif, un dessin au doigt, un surnom.
     Le design est un petit objet rangé avec son compte :
       { fill, bgPhoto, pattern, strokes: [{ c, w, p: [x, y, x, y…] }], nick }
     Les positions sont en unités de carte (856 × 540), donc le dessin reste
     net à l'écran comme à l'impression.
     ====================================================================== */
  const FILLS = [
    { id: 'soleil', label: 'Soleil', c: [Y], ink: '#000000' },
    { id: 'noir', label: 'Noir', c: ['#000000'], ink: '#FFFFFF' },
    { id: 'blanc', label: 'Blanc', c: ['#FFFFFF'], ink: '#000000' },
    { id: 'lagune', label: 'Lagune', c: ['#0E7C86'], ink: '#FFFFFF' },
    { id: 'laterite', label: 'Latérite', c: ['#B5472A'], ink: '#FFFFFF' },
    { id: 'indigo', label: 'Indigo', c: ['#1B2A4E'], ink: '#FFFFFF' },
    { id: 'hibiscus', label: 'Hibiscus', c: ['#C92C62'], ink: '#FFFFFF' },
    { id: 'foret', label: 'Forêt', c: ['#1E6B3A'], ink: '#FFFFFF' },
    { id: 'aube', label: 'Aube', c: [Y, '#FF6B3D'], ink: '#000000' },
    { id: 'harmattan', label: 'Harmattan', c: ['#F8E3B8', '#E99A52'], ink: '#000000' },
    { id: 'crepuscule', label: 'Crépuscule', c: ['#C92C62', '#4A2A7A'], ink: '#FFFFFF' },
    { id: 'ocean', label: 'Océan', c: ['#0E7C86', '#1B2A4E'], ink: '#FFFFFF' },
    { id: 'savane', label: 'Savane', c: ['#2E8B4E', '#0F3D24'], ink: '#FFFFFF' },
    { id: 'minuit', label: 'Minuit', c: ['#3A3A3A', '#000000'], ink: '#FFFFFF' }
  ];
  const PATTERNS = [
    { id: 'aucun', label: 'Aucun' }, { id: 'ondes', label: 'Ondes' }, { id: 'points', label: 'Points' },
    { id: 'routes', label: 'Routes' }, { id: 'losanges', label: 'Losanges' }, { id: 'logo', label: 'Grand logo' }
  ];
  const PENS = ['#FFFFFF', '#000000', Y, '#E5383B', '#2F6FED', '#2E8B4E'];
  const isPhoto = v => /^data:image\//.test(v || '');
  const FULL = 'x="' + -BLEED + '" y="' + -BLEED + '" width="' + (W + 2 * BLEED) + '" height="' + (H + 2 * BLEED) + '"';

  /* Le motif, dessiné dans la couleur du texte, très léger. Renvoie [définitions, dessin] */
  function motif(id, ink) {
    const o = ' opacity=".13"';
    if (id === 'ondes') {
      let s = '<g fill="none" stroke="' + ink + '" stroke-width="14"' + o + '>';
      for (let r = 110; r <= 760; r += 62) s += '<circle cx="' + W + '" cy="' + H + '" r="' + r + '"/>';
      return ['', s + '</g>'];
    }
    if (id === 'points' || id === 'losanges') {
      const pid = 'tcard-m' + (++clipId);
      const tile = id === 'points' ? '<pattern id="' + pid + '" patternUnits="userSpaceOnUse" width="44" height="44"><circle cx="22" cy="22" r="6" fill="' + ink + '"/></pattern>'
        : '<pattern id="' + pid + '" patternUnits="userSpaceOnUse" width="72" height="72"><path d="M36 6l30 30-30 30L6 36z" fill="none" stroke="' + ink + '" stroke-width="6"/></pattern>';
      return [tile, '<rect ' + FULL + ' fill="url(#' + pid + ')"' + o + '/>'];
    }
    if (id === 'routes') {
      return ['', '<g fill="none" stroke="' + ink + '" stroke-width="20" stroke-linecap="round"' + o + '>' +
        '<path d="M-40 150C180 60 300 300 520 210S800 40 900 120"/><path d="M-40 330C160 250 330 470 540 380S780 230 900 300"/>' +
        '<path d="M-40 500C200 430 360 600 580 520S800 420 900 470"/></g>'];
    }
    if (id === 'logo') return ['', mark(402, 40, 560, ink, .1)];
    return ['', ''];
  }

  /* Les traits dessinés au doigt */
  function strokes(list) {
    return (Array.isArray(list) ? list : []).map(k => {
      const p = k.p || [];
      let pts = '';
      for (let i = 0; i + 1 < p.length; i += 2) pts += (i ? ' ' : '') + p[i] + ',' + p[i + 1];
      return '<polyline points="' + pts + '" fill="none" stroke="' + (PENS.indexOf(k.c) >= 0 ? k.c : '#000000') + '" stroke-width="' + (Number(k.w) || 10) + '" stroke-linecap="round" stroke-linejoin="round"/>';
    }).join('');
  }

  function custom(model, side, h, d, b) {
    const photoBg = d.fill === 'photo' && isPhoto(d.bgPhoto);
    const f = FILLS.find(x => x.id === d.fill) || FILLS[0];
    const ink = photoBg ? '#FFFFFF' : f.ink, dark = ink === '#FFFFFF';
    let defs = '', bg = photoBg ? '#000000' : f.c[0];
    if (!photoBg && f.c.length > 1) {
      const gid = 'tcard-g' + (++clipId);
      defs += '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + f.c[0] + '"/><stop offset="1" stop-color="' + f.c[1] + '"/></linearGradient>';
      bg = 'url(#' + gid + ')';
    }
    const look = { bg, ink, soft: dark ? 'rgba(255,255,255,.74)' : 'rgba(0,0,0,.62)', accent: dark ? Y : '#000000', onAccent: dark ? '#000000' : '#FFFFFF', tile: dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.08)' };
    let body = '';

    if (side === 'verso') body = verso(model, h, look);
    else {
      if (photoBg) {
        // La photo couvre toute la carte ; un voile sombre en haut et en bas garde le texte lisible
        const sid = 'tcard-s' + (++clipId);
        defs += '<linearGradient id="' + sid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".38" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></linearGradient>';
        body += '<image href="' + d.bgPhoto + '" ' + FULL + ' preserveAspectRatio="xMidYMid slice"/><rect ' + FULL + ' fill="url(#' + sid + ')"/>';
      }
      const m = motif(d.pattern, ink);
      defs += m[0];
      body += m[1] + strokes(d.strokes);

      // Par-dessus le design : ce qui doit toujours rester sur la carte
      const nick = String(d.nick || '').trim();
      body += mark(48, 42, 62, ink) + text(124, 91, 44, 700, ink, App.config.appName, 'letter-spacing="-.5"') +
        pill(W - 48, 50, h.type, look) +
        (model.tech === 'nfc' ? waves(W - 110, 286, .62, ink) : '') +
        (h.photo ? photo(48, 232, 104, 130, h, look) : '') +
        text(48, 416, 42, 700, ink, nick ? cut(nick, 18) : cut(h.name, 22), 'letter-spacing="-.4"') +
        text(48, 450, 22, 500, look.soft, nick ? cut(h.name, 30) : cut(h.org, 36)) +
        text(48, 497, 26, 600, ink, h.number, 'letter-spacing="1"') +
        text(W - 48, 465, 18, 500, look.soft, 'Valable jusqu’au', 'text-anchor="end"') + text(W - 48, 497, 26, 600, ink, h.until, 'text-anchor="end"');
    }
    return '<svg class="tcard" viewBox="' + -b + ' ' + -b + ' ' + (W + 2 * b) + ' ' + (H + 2 * b) + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Carte ' + xml(App.config.appName) + ' personnalisée, ' + side + '">' +
      (defs ? '<defs>' + defs + '</defs>' : '') + '<rect ' + FULL + ' fill="' + bg + '"/>' + body + '</svg>';
  }

  /* Un numéro de carte fixe par personne : « TM 2026 4821 0417 » */
  function numberFor(id) {
    let h = 7;
    String(id).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) % 100000000; });
    const d = String(100000000 + h).slice(1);
    return 'TM 2026 ' + d.slice(0, 4) + ' ' + d.slice(4);
  }

  App.cards = {
    MODELS, LOOKS, FILLS, PATTERNS, PENS, W, H, BLEED,
    model: id => MODELS.find(m => m.id === id) || MODELS[0],

    svg(modelId, side, holder, opts) {
      const model = typeof modelId === 'string' ? App.cards.model(modelId) : modelId, look = LOOKS[model.look];
      const b = opts && opts.bleed ? BLEED : 0;
      // Le titulaire a composé son propre design : c'est lui qu'on dessine (sauf sur le modèle entreprise)
      if (!model.premium && holder.design && holder.design.fill) return custom(model, side, holder, holder.design, b);
      return '<svg class="tcard" viewBox="' + -b + ' ' + -b + ' ' + (W + 2 * b) + ' ' + (H + 2 * b) + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Carte ' + xml(App.config.appName + ' ' + model.name + ', ' + side) + '">' +
        '<rect x="' + -BLEED + '" y="' + -BLEED + '" width="' + (W + 2 * BLEED) + '" height="' + (H + 2 * BLEED) + '" fill="' + look.bg + '"/>' +
        (side === 'verso' ? verso(model, holder, look) : recto(model, holder, look)) + '</svg>';
    },

    /* Les textes de la carte d'une personne. rôle : 'student' (étudiant ou employé) ou 'driver' */
    holder(p, role) {
      const L = App.logic, driver = role === 'driver';
      const u = !driver && L ? L.univ(p.univ) : null;
      const words = ((p.prenom || '') + ' ' + (p.nom || '')).trim().split(/\s+/);
      return {
        id: p.id || 'x',
        photo: /^data:image\//.test(p.cardPhoto || '') ? p.cardPhoto : '',
        design: p.cardDesign || null,
        name: (p.prenom || '') + ' ' + (p.nom || ''),
        initials: ((words[0] || ' ')[0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase(),
        type: driver ? (p.g === 'f' ? 'Chauffeuse' : 'Chauffeur') : p.kind === 'employee' ? 'Employé' + (p.g === 'f' ? 'e' : '') : 'Étudiant' + (p.g === 'f' ? 'e' : ''),
        org: driver ? [p.vehicle, p.plate].filter(Boolean).join(', ') : p.kind === 'employee' ? (p.entreprise || 'Entreprise') : (p.univOther || (u ? u.name : '')),
        role: p.poste || '',
        company: p.entreprise || '',
        companyInitials: (p.entreprise || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(),
        number: numberFor(p.id || p.nom || 'x'),
        until: '12/2027'
      };
    }
  };
})();
