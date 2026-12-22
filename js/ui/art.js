/* ==========================================================================
   LES DESSINS : logo, ronds des initiales, minicar, QR code, documents simulés
   Tout est dessiné en SVG directement dans le code : aucune image à charger,
   la maquette fonctionne donc sans connexion.

   Le minicar et la carte d'identité sont en « perspective isométrique » (la
   vue de trois quarts des plans d'architecte) : on décrit chaque objet en
   mètres dans l'espace (x, y, hauteur z) et la fonction iso() calcule sa
   position à l'écran. Ce sont donc de vrais petits volumes, avec une face
   éclairée et une face à l'ombre. La ville, elle, est dessinée par la carte
   (dossier js/map).
   ========================================================================== */

(function () {
  const C30 = 0.866, S30 = 0.5;
  const r1 = n => Math.round(n * 10) / 10;
  const r3 = n => Math.round(n * 1000) / 1000;

  // Ronds des initiales : [couleur du fond, couleur des lettres]
  const TINTS = [['#FFE08A', '#4A3600'], ['#CFE0FF', '#0E2F7A'], ['#CDEBD8', '#0B4A29'], ['#FAD4D9', '#7A0E22'], ['#E2D9F5', '#3B2670'], ['#FFD9BF', '#6B2D08'], ['#D3EEF0', '#08494C'], ['#E4E7EC', '#22262C']];
  const YELLOW = '#FFC72C', YELLOW_LIGHT = '#FFDD66', YELLOW_DARK = '#E2A800', BLACK = '#15171A';
  const FONT = 'font-family="Inter, system-ui, sans-serif"';

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  /* Petit générateur de nombres « au hasard » mais toujours identiques pour une même graine */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ======================================================================
     LA PERSPECTIVE
     iso(ox, oy, k) renvoie un « projecteur » : k = nombre de pixels par mètre.
     x part vers la droite et le bas, y vers la gauche et le bas, z monte.
     ====================================================================== */
  function iso(ox, oy, k) {
    const p = (x, y, z) => [ox + (x - y) * C30 * k, oy + (x + y) * S30 * k - (z || 0) * k];
    const pt = a => { const q = p(a[0], a[1], a[2]); return r1(q[0]) + ',' + r1(q[1]); };
    const m = (a, b, c, d, q) => 'matrix(' + [a, b, c, d, q[0], q[1]].map(r3).join(' ') + ')';
    return {
      k, p,
      poly(pts, attrs) { return '<polygon points="' + pts.map(pt).join(' ') + '" ' + (attrs || '') + '/>'; },
      line(pts, attrs) { return '<polyline points="' + pts.map(pt).join(' ') + '" fill="none" ' + (attrs || '') + '/>'; },
      /* Pour dessiner « à plat » : sur le sol, sur le mur de gauche, sur le mur de droite */
      top(x, y, z) { return m(C30 * k, S30 * k, -C30 * k, S30 * k, p(x, y, z)); },
      left(x, y, z) { return m(C30 * k, S30 * k, 0, k, p(x, y, z)); },
      right(x, y, z) { return m(C30 * k, -S30 * k, 0, k, p(x, y, z)); }
    };
  }

  /* Ombre portée au sol d'un volume */
  function shadow(I, x, y, w, d, h) {
    const a = Math.min(h * .6, 3.2), b = a * .45;
    return I.poly([[x, y, 0], [x + w, y, 0], [x + w + a, y + b, 0], [x + w + a, y + d + b, 0], [x + a, y + d + b, 0], [x, y + d, 0]], 'class="a-shadow"');
  }

  /* Un pavé : dessus clair, mur de gauche moyen, mur de droite à l'ombre */
  function box(I, x, y, w, d, h, o) {
    o = o || {};
    const z = o.z || 0, t = z + h;
    return (o.shadow === false ? '' : shadow(I, x, y, w, d, t)) +
      I.poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]], o.left || 'class="a-left"') +
      I.poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]], o.right || 'class="a-right"') +
      I.poly([[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]], o.top || 'class="a-top"');
  }

  /* ---------- Le minicar (4,72 m de long), vu de trois quarts ----------
     Il roule vers +x : on voit son côté droit (la porte coulissante) et son avant. */
  const VAN = [[0, .42], [0, 1.8], [.08, 1.94], [.26, 2], [3.74, 2], [3.92, 1.93], [4.42, 1.2], [4.66, 1.07], [4.72, .94], [4.72, .5], [4.62, .42]];
  const VAN_W = 1.78;

  function van(I, x, y, o) {
    o = o || {};
    const W = VAN_W;
    const P = (u, v, z) => [x + u, y + v, z];
    const across = (i, fill) => I.poly([P(VAN[i][0], 0, VAN[i][1]), P(VAN[i + 1][0], 0, VAN[i + 1][1]), P(VAN[i + 1][0], W, VAN[i + 1][1]), P(VAN[i][0], W, VAN[i][1])], 'fill="' + fill + '"');
    const glass = '#18212B';

    let s = I.poly([P(-.1, -.1, 0), P(4.8, -.1, 0), P(5.25, .22, 0), P(5.25, W + .38, 0), P(.45, W + .38, 0), P(-.1, W + .1, 0)], 'class="a-shadow"');

    // Toit, pare-brise, capot, face avant
    s += across(2, YELLOW_LIGHT) + across(3, YELLOW_LIGHT) + across(4, YELLOW_LIGHT) + across(5, '#F2B91C') +
      across(6, '#FFD247') + across(7, '#F0B616') + across(8, YELLOW_DARK) + across(9, BLACK);
    s += I.line([P(.5, W * .34, 2), P(3.6, W * .34, 2)], 'stroke="#000" stroke-opacity=".09" stroke-width="' + r1(I.k * .05) + '"') +
      I.line([P(.5, W * .67, 2), P(3.6, W * .67, 2)], 'stroke="#000" stroke-opacity=".09" stroke-width="' + r1(I.k * .05) + '"');
    s += I.poly([P(3.95, .1, 1.886), P(4.39, .1, 1.244), P(4.39, W - .1, 1.244), P(3.95, W - .1, 1.886)], 'fill="' + glass + '"');
    if (o.driver !== false) {
      const h = I.p(x + 4.14, y + .5, 1.6), b = I.p(x + 4.2, y + .5, 1.34);
      s += '<ellipse cx="' + r1(b[0]) + '" cy="' + r1(b[1]) + '" rx="' + r1(I.k * .26) + '" ry="' + r1(I.k * .15) + '" fill="#3D4652"/>' +
        '<ellipse cx="' + r1(h[0]) + '" cy="' + r1(h[1]) + '" rx="' + r1(I.k * .13) + '" ry="' + r1(I.k * .15) + '" fill="#6F4630"/>';
    }
    s += I.poly([P(3.95, .34, 1.886), P(4.39, .62, 1.244), P(4.39, .98, 1.244), P(3.95, .7, 1.886)], 'fill="#fff" opacity=".13"');
    s += '<g transform="' + I.right(x + 4.72, y + W, .94) + '">' +
      '<rect x=".07" y=".04" width=".38" height=".16" rx=".04" fill="#FFF6CF"/><rect x="' + r3(W - .45) + '" y=".04" width=".38" height=".16" rx=".04" fill="#FFF6CF"/>' +
      '<rect x=".53" y=".05" width="' + r3(W - 1.06) + '" height=".14" rx=".03" fill="' + BLACK + '"/>' +
      '<rect x="0" y=".25" width="' + W + '" height=".19" fill="#2B2E33"/>' +
      '<rect x="' + r3(W / 2 - .22) + '" y=".29" width=".44" height=".1" rx=".02" fill="#F1F1F1"/></g>';

    // Le flanc : carrosserie, vitres, portes, roues
    s += I.poly(VAN.map(q => P(q[0], W, q[1])), 'fill="' + YELLOW + '"');
    const wins = [[.2, .84], [1.14, .92], [2.2, .9]];
    let side = wins.map(w => '<rect x="' + w[0] + '" y=".2" width="' + w[1] + '" height=".58" rx=".06" fill="' + glass + '"/>').join('') +
      '<path d="M3.24 .2h.5l.42 .58h-.92z" fill="' + glass + '"/>';
    if (o.pax) {
      const tones = ['#7C4F36', '#5B3A29', '#8D5B3E'], tops = ['#276EF1', '#F1F1F1', '#DE1135'];
      side += wins.map((w, i) => { const c = w[0] + w[1] / 2 + .08; return '<ellipse cx="' + r3(c) + '" cy=".76" rx=".25" ry=".15" fill="' + tops[i] + '"/><ellipse cx="' + r3(c) + '" cy=".5" rx=".125" ry=".15" fill="' + tones[i] + '"/>'; }).join('') +
        '<rect x=".2" y=".7" width="2.9" height=".08" fill="' + glass + '"/>';
    }
    side += wins.map(w => '<path d="M' + r3(w[0] + .34) + ' .2h.2l-.3 .58h-.2z" fill="#fff" opacity=".12"/>').join('') +
      '<path d="M3.5 .2h.16l-.2 .58h-.16z" fill="#fff" opacity=".12"/>' +
      '<rect x=".02" y=".87" width="4.42" height=".1" fill="' + BLACK + '"/>' +
      '<path d="M2.14 .12V1.5M3.18 .12V1.5M4.24 .8l-.02 .7M.6 1.03h1.54" stroke="#000" stroke-opacity=".3" stroke-width=".025" fill="none"/>' +
      '<rect x="2.96" y="1.04" width=".16" height=".045" rx=".02" fill="' + BLACK + '"/><rect x="3.98" y="1.04" width=".14" height=".045" rx=".02" fill="' + BLACK + '"/>' +
      (o.label ? '<text x="2.34" y="1.36" font-size=".25" font-weight="700" letter-spacing="-.012" text-anchor="middle" fill="#000" ' + FONT + '>' + o.label + '</text>' : '') +
      '<path d="M.5 1.58a.48 .48 0 0 1 .96 0zM3.24 1.58a.48 .48 0 0 1 .96 0z" fill="#0E1012"/>' +
      '<rect x="1.46" y="1.5" width="1.78" height=".08" fill="' + BLACK + '"/><rect x="0" y="1.5" width=".5" height=".08" fill="' + BLACK + '"/><rect x="4.2" y="1.5" width=".42" height=".08" fill="' + BLACK + '"/>' +
      [.98, 3.72].map(c => '<circle cx="' + c + '" cy="1.63" r=".37" fill="#15171A"/><circle cx="' + c + '" cy="1.63" r=".22" fill="#D5D9DE"/><circle cx="' + c + '" cy="1.63" r=".09" fill="#8E959E"/>').join('') +
      '<rect x="0" y=".72" width=".06" height=".3" fill="#D92B2B"/><path d="M4.48 1.04l.24 .03v.13l-.24-.03z" fill="#FFF6CF"/>';
    s += '<g transform="' + I.left(x, y + W, 2) + '">' + side + '</g>';
    s += I.poly([P(4.04, W, 1.34), P(4.04, W + .22, 1.34), P(4.04, W + .22, 1.14), P(4.04, W, 1.14)], 'fill="' + BLACK + '"');
    return s;
  }

  /* Enveloppe commune des illustrations */
  function frame(w, h, body, cls) {
    return '<svg class="illus' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect class="a-ground" width="' + w + '" height="' + h + '"/>' + body + '</svg>';
  }

  /* ======================================================================
     LES SCÈNES
     ====================================================================== */
  const SCENES = {

    /* Vérification : la pièce d'identité passée au contrôle */
    verification() {
      const I = iso(142, 84, 40);
      let s = box(I, 0, 0, 3.5, 2.2, .1);
      const c = '<rect width="3.5" height=".46" fill="#276EF1"/><rect x=".22" y=".15" width="1.2" height=".15" rx=".075" fill="#fff" opacity=".9"/>' +
        '<rect x=".24" y=".72" width=".95" height="1.2" rx=".1" fill="#DCE1E8"/><circle cx=".715" cy="1.2" r=".18" fill="#8D5B3E"/><path d="M.4 1.92c0-.27.14-.38.315-.38s.315.11.315.38z" fill="#2B2E33"/>' +
        '<rect x="1.45" y=".78" width="1.5" height=".16" rx=".08" fill="#2B2E33"/><rect x="1.45" y="1.1" width="1.1" height=".13" rx=".065" fill="#C5CCD6"/><rect x="1.45" y="1.38" width="1.3" height=".13" rx=".065" fill="#C5CCD6"/><rect x="1.45" y="1.66" width=".8" height=".13" rx=".065" fill="#C5CCD6"/>';
      s += '<g transform="' + I.top(0, 0, .1) + '">' + c + '<rect class="scanline" x="0" y=".5" width="3.5" height=".3" fill="#276EF1" opacity=".2"/></g>';
      s += '<g transform="translate(246 86)"><ellipse class="a-shadow" cx="8" cy="58" rx="26" ry="9"/>' +
        '<path d="M0 -44l34 12v26c0 20-13.500 34-34 40-20.500-6-34-20-34-40v-26z" fill="#000"/><path d="M0 -44l34 12v26c0 20-13.500 34-34 40z" fill="#fff" opacity=".1"/>' +
        '<path d="M-14 -4l10 10 19-21" stroke="' + YELLOW + '" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>';
      return frame(320, 220, s);
    },

    /* Compte validé */
    succes() {
      const bits = [[58, 52, '#000', 8, 20], [262, 44, YELLOW, 9, -15], [276, 150, '#276EF1', 7, 30], [44, 150, YELLOW, 8, 40], [96, 22, '#276EF1', 6, 10], [226, 188, '#000', 6, -30]];
      return '<svg class="illus illus--plain" viewBox="0 0 320 220" aria-hidden="true">' +
        bits.map(b => '<rect x="' + (b[0] - b[3] / 2) + '" y="' + (b[1] - b[3] / 2) + '" width="' + b[3] + '" height="' + b[3] + '" rx="1.500" fill="' + b[2] + '" transform="rotate(' + b[4] + ' ' + b[0] + ' ' + b[1] + ')"/>').join('') +
        '<g class="pop" style="transform-origin:160px 110px"><circle cx="160" cy="110" r="62" fill="' + YELLOW + '"/>' +
        '<path d="M131 112l20 20 40-44" stroke="#000" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
    },

    /* Petit dessin du bandeau « sécurité » */
    securite() {
      return '<svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40" fill="#000" opacity=".06"/><circle cx="42" cy="42" r="29" fill="#000" opacity=".08"/>' +
        '<path d="M42 18l19 7v14c0 12-7.500 20.500-19 24.500-11.500-4-19-12.500-19-24.500V25z" fill="#000"/><path d="M42 18l19 7v14c0 12-7.500 20.500-19 24.500z" fill="#fff" opacity=".12"/>' +
        '<path d="M33.500 41l6 6 11.500-12.500" stroke="' + YELLOW + '" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
  };

  const A = App.art = {

    /* ---------- Logo : « le départ du relais » ----------
       Un rond (le point relais) d'où part une route qui tourne : le trajet de la journée,
       aller puis retour. Le dessin tient dans un carré de 64. mark() donne le dessin seul,
       dans la couleur qu'on veut (noir sur fond clair, jaune sur fond sombre). */
    mark(color, size) {
      const s = size || 56;
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 64 64" aria-hidden="true">' + A.markPath(color) + '</svg>';
    },
    markPath(color) {
      return '<path d="M50 35A20 20 0 1 1 30 15" fill="none" stroke="' + color + '" stroke-width="9" stroke-linecap="round"/><circle cx="47" cy="18" r="7" fill="' + color + '"/>';
    },
    logo(size) {
      const s = size || 56;
      return '<svg class="logo" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" role="img" aria-label="Logo ' + App.config.appName + '">' +
        '<rect width="64" height="64" rx="15" fill="' + YELLOW + '"/><g transform="translate(8 8) scale(.75)">' + A.markPath('#000') + '</g></svg>';
    },

    /* ---------- Photo de profil : les initiales dans un rond de couleur ----------
       Pas de visage dessiné. La couleur dépend du nom : elle reste toujours la même
       pour une personne. Si la personne a une vraie photo (champ « photo »), on
       l'affiche à la place des initiales. */
    avatar(person, size) {
      const s = size || 44, p = person || {};
      const open = '<svg class="avatar" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" aria-hidden="true">';
      if (p.photo) return open + '<image href="' + String(p.photo).replace(/"/g, '&quot;') + '" width="64" height="64" preserveAspectRatio="xMidYMid slice"/></svg>';
      const words = ((p.prenom || '') + ' ' + (p.nom || '')).split(/\s+/).map(w => w.replace(/^[^A-Za-zÀ-ÿ]+/, '')).filter(Boolean);
      const tint = TINTS[hash((p.id || '') + (p.prenom || '') + (p.nom || '')) % TINTS.length];
      // Personne sans nom : une silhouette neutre
      if (!words.length) return open + '<rect width="64" height="64" fill="#E4E7EC"/><circle cx="32" cy="25" r="10.500" fill="#98A1AE"/><path d="M11 64c0-13 9-20 21-20s21 7 21 20z" fill="#98A1AE"/></svg>';
      const letters = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toLocaleUpperCase('fr');
      return open + '<rect width="64" height="64" fill="' + tint[0] + '"/>' +
        '<text x="32" y="32" dy=".36em" text-anchor="middle" font-size="' + (letters.length > 1 ? 24.500 : 28) + '" font-weight="600" letter-spacing=".4" fill="' + tint[1] + '">' + letters + '</text></svg>';
    },

    /* ---------- Illustrations (noms : hero, galere, relais, abonnement, etudiant, chauffeur, verification, succes, securite) ---------- */
    illus(name) { return SCENES[name] ? SCENES[name]() : ''; },

    /* ---------- Le minicar seul, sans décor (fiche du chauffeur) ---------- */
    van(width) {
      return '<svg viewBox="0 0 100 90" width="' + (width || 104) + '" aria-hidden="true">' + van(iso(28, 35, 15), 0, 0, { driver: false }) + '</svg>';
    },

    /* ---------- Vrai QR code ----------
       Un QR code lisible par n'importe quel lecteur, pour un texte court : 20 caractères au plus, parmi 0-9, A-Z, espace et $%*+-./:
       (version 1, correction d'erreur M, masque 0). Sert au code de montée, par exemple « TAAMA:PTSYVJ ».
       qrBits rend les 26 octets (16 de données, 10 de correction) ; qrReal rend le dessin. */
    qrBits(text) {
      const ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', bits = [];
      const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
      if (text.length > 20 || [...text].some(c => !ALPHA.includes(c))) return null;
      push(2, 4); push(text.length, 9);
      for (let i = 0; i < text.length; i += 2) {
        if (i + 1 < text.length) push(ALPHA.indexOf(text[i]) * 45 + ALPHA.indexOf(text[i + 1]), 11); else push(ALPHA.indexOf(text[i]), 6);
      }
      push(0, Math.min(4, 128 - bits.length));
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      for (let pad = 236; data.length < 16; pad ^= 236 ^ 17) data.push(pad);
      // Correction d'erreur Reed-Solomon : 10 octets, dans le corps GF(256) de polynôme 0x11D
      const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
      const gen = new Array(9).fill(0).concat([1]);
      for (let i = 0, root = 1; i < 10; i++, root = mul(root, 2)) for (let j = 0; j < 10; j++) { gen[j] = mul(gen[j], root); if (j + 1 < 10) gen[j] ^= gen[j + 1]; }
      const ec = new Array(10).fill(0);
      data.forEach(b => { const f = b ^ ec.shift(); ec.push(0); gen.forEach((g, i) => { ec[i] ^= mul(g, f); }); });
      return data.concat(ec);
    },
    qrReal(text) {
      const words = App.art.qrBits(text), n = 21;
      if (!words) return App.art.qr(text);
      const m = Array.from({ length: n }, () => new Array(n).fill(false)), fn = Array.from({ length: n }, () => new Array(n).fill(false));
      const set = (x, y, on) => { m[y][x] = !!on; fn[y][x] = true; };
      for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }                      // les lignes de synchronisation
      [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => {                                             // les trois carrés de repérage et leur marge
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
          if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
        }
      });
      // Les 15 bits de format (correction M, masque 0), écrits deux fois
      let rem = 0;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const format = ((0 << 10) | rem) ^ 0x5412, bit = i => (format >>> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, true);
      // Les données, en zigzag depuis le coin en bas à droite, puis le masque 0 (une case sur deux inversée)
      let k = 0;
      for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
          const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
          if (!fn[y][x] && k < words.length * 8) { m[y][x] = ((words[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
        }
      }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && (x + y) % 2 === 0) m[y][x] = !m[y][x];
      let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      return '<svg viewBox="-3 -3 ' + (n + 6) + ' ' + (n + 6) + '" shape-rendering="crispEdges" role="img" aria-label="QR code de montée"><rect x="-3" y="-3" width="' + (n + 6) + '" height="' + (n + 6) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    },

    /* ---------- QR code simulé (motif fixe par étudiant) ---------- */
    qr(seed) {
      const n = 25, rand = rng(hash(seed || 'taama'));
      const cell = [];
      for (let y = 0; y < n; y++) { cell.push([]); for (let x = 0; x < n; x++) cell[y].push(rand() > .52); }
      // Les trois carrés de repérage, comme sur un vrai QR code
      [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([ox, oy]) => {
        for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) {
          const yy = oy + y, xx = ox + x;
          if (yy < 0 || xx < 0 || yy >= n || xx >= n) continue;
          const edge = x === 0 || x === 6 || y === 0 || y === 6;
          const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          cell[yy][xx] = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (edge || core);
        }
      });
      let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (cell[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      return '<svg viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" shape-rendering="crispEdges" role="img" aria-label="QR code personnel"><rect x="-1" y="-1" width="' + (n + 2) + '" height="' + (n + 2) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    },

    /* ---------- Faux documents (pour la vérification et l'écran administrateur) ----------
       Ils restent volontairement schématiques : ce ne sont pas de vraies pièces. */
    doc(kind, person) {
      const open = '<svg class="docart" viewBox="0 0 160 104" aria-hidden="true">';
      const p = person || { id: 'x', prenom: 'A', nom: 'B', g: 'f' };
      if (kind === 'card') return open +
        '<rect width="160" height="104" rx="8" fill="#FAFAFA"/><rect width="160" height="22" rx="8" fill="#276EF1"/><rect y="12" width="160" height="10" fill="#276EF1"/>' +
        '<rect x="12" y="7" width="54" height="7" rx="3.500" fill="#fff" opacity=".85"/>' +
        '<rect x="12" y="32" width="40" height="50" rx="4" fill="#E2E5EA"/><circle cx="32" cy="50" r="8.500" fill="#98A1AE"/><path d="M17 82c0-10.500 7-14.500 15-14.500s15 4 15 14.500z" fill="#98A1AE"/>' +
        '<rect x="62" y="34" width="70" height="7" rx="3.500" fill="#2B2E33"/><rect x="62" y="48" width="52" height="6" rx="3" fill="#C5CCD6"/><rect x="62" y="60" width="62" height="6" rx="3" fill="#C5CCD6"/><rect x="62" y="72" width="36" height="6" rx="3" fill="#C5CCD6"/>' +
        '<rect x="12" y="90" width="136" height="5" rx="2.500" fill="#E2E5EA"/></svg>';
      if (kind === 'paper') return open +
        '<rect width="160" height="104" rx="8" fill="#DDE1E7"/><rect x="34" y="6" width="92" height="92" rx="4" fill="#FAFAFA"/>' +
        '<rect x="44" y="16" width="46" height="7" rx="3.500" fill="#2B2E33"/>' +
        [32, 43, 54, 65].map(y => '<rect x="44" y="' + y + '" width="' + (y === 65 ? 40 : 72) + '" height="5" rx="2.500" fill="#C5CCD6"/>').join('') +
        '<circle cx="104" cy="80" r="11" fill="none" stroke="#0E8345" stroke-width="2.500"/><path d="M99 80l4 4 7-8" stroke="#0E8345" stroke-width="2.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      if (kind === 'car') {
        const I = iso(66, 18, 13.5);
        return open.replace('class="docart"', 'class="docart docart--car"') +
          '<rect width="160" height="104" rx="8" fill="#E4E9F0"/>' + I.poly([[-12, -2, 0], [14, -2, 0], [14, 5, 0], [-12, 5, 0]], 'fill="#fff"') +
          van(I, -.6, .8) + '</svg>';
      }
      // selfie : une silhouette neutre dans l'ovale de cadrage (pas de visage dessiné)
      return open + '<rect width="160" height="104" rx="8" fill="#E6EBF2"/>' +
        '<circle cx="80" cy="41" r="17" fill="#AAB4C1"/><path d="M40 104c0-20 16-31 40-31s40 11 40 31z" fill="#AAB4C1"/>' +
        '<ellipse cx="80" cy="45" rx="29" ry="36" fill="none" stroke="#7D8997" stroke-width="1.800" stroke-dasharray="5 5"/></svg>';
    }
  };
})();
