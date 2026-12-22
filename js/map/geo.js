/* ==========================================================================
   LES DONNÉES DE LA VRAIE CARTE
   Elles viennent d'OpenStreetMap (© les contributeurs d'OpenStreetMap) et ont
   été préparées par les scripts du dossier outils/carte :
     js/data/geo/base.js    lagune, océan, espaces verts, grandes routes, noms des quartiers
     js/data/geo/pois.js    restaurants, stations-service, pharmacies…
     js/data/geo/t_X_Y.js   bâtiments et petites rues, par carré de 4 km (une « tuile »)
   Tout est en mètres : x vers l'est, y vers le sud, à partir du point d'origine.
   Les fichiers sont chargés par des balises <script>, au fur et à mesure des
   besoins : cela marche aussi quand on ouvre la maquette depuis un dossier.
   ========================================================================== */

(function () {
  const DIR = 'js/data/geo/';
  const CELL = 512;                               // les routes et les lieux sont rangés par carrés de 512 m
  const listeners = [];
  const asked = {};                               // fichiers déjà demandés

  const G = App.geo = {
    ready: false,                                 // le fond de carte est-il arrivé ?
    info: null,                                   // origine, taille des tuiles, liste des tuiles
    bounds: { x0: -15500, y0: -13300, x1: 31000, y1: 16600 },
    water: [], green: [], sand: [],               // contours : [x0, y0, x1, y1, …] en mètres
    roads: [],                                    // grandes routes : { c, name, pts, bridge, oneway }
    roadCells: {},                                // carré → numéros des grandes routes qui le traversent
    roadLabels: {},                               // carré de 1 km → noms de rues à écrire
    places: [],                                   // { name, rank, x, y }
    poiCells: null,                               // carré → lieux [type, x, y, nom]
    tiles: {},                                    // 'tx_ty' → tuile décodée
    version: 0,                                   // augmente à chaque arrivée de données
    baseVersion: 0,                               // augmente quand le fond de carte arrive
    ocean: [], cover: null
  };

  const COMMUNES = ['Abobo', 'Adjamé', 'Anyama', 'Attécoubé', 'Bingerville', 'Cocody', 'Grand-Bassam', 'Koumassi', 'Le Plateau', 'Marcory', 'Port-Bouët', 'Songon', 'Treichville', 'Yopougon'];
  const cellKey = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  function changed() { G.version++; listeners.slice().forEach(fn => fn()); }
  G.onChange = fn => { listeners.push(fn); };
  G.offChange = fn => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };

  /* Sur un réseau lent (téléphone en 4G), un fichier peut échouer : on le redemande 3 fois avant d'abandonner,
     sinon la carte resterait vide jusqu'au prochain rechargement. */
  function script(name, essai) {
    if (asked[name] && !essai) return;
    asked[name] = true;
    const s = document.createElement('script');
    s.src = DIR + name + (essai ? '?essai=' + essai : ''); s.async = true;
    s.onerror = () => {
      s.remove();
      const n = (essai || 0) + 1;
      if (n > 3) { asked[name] = 'absent'; return; }
      setTimeout(() => script(name, n), n * 2000);
    };
    document.head.appendChild(s);
  }

  /* Demande le fond de carte et les lieux (une seule fois) */
  G.load = function () { script('base.js'); script('pois.js'); };

  /* Les nombres sont écrits en demi-mètres, chacun par différence avec le précédent */
  function decode(flat, scale) {
    const out = new Float32Array(flat.length);
    let x = 0, y = 0;
    for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; out[i] = x * scale; out[i + 1] = y * scale; }
    return out;
  }

  /* ---------- Le fond de carte ---------- */
  G.base = function (o) {
    G.info = o;
    G.water = (o.eau || []).map(r => decode(r, .5));
    G.green = (o.vert || []).map(r => decode(r, .5));
    G.sand = (o.sable || []).map(r => decode(r, .5));
    G.roads = (o.routes || []).map(r => ({ c: r[0], name: r[1] >= 0 ? o.noms[r[1]] : '', pts: decode(r[2], .5), bridge: !!(r[3] & 1), tunnel: !!(r[3] & 2), oneway: !!(r[3] & 4) }));
    G.places = (o.lieux || []).map(l => ({ name: l[0], rank: l[1], x: l[2], y: l[3] }));
    // Importance d'un nom : 0 la ville, 1 une commune, 1.5 un grand quartier, 2 et 3 les petits quartiers
    G.places.forEach(p => { if (p.rank === 1 && COMMUNES.indexOf(p.name) < 0) p.rank = 1.5; });
    G.places.sort((a, b) => a.rank - b.rank);        // les noms les plus importants sont écrits en premier

    // Dans quel carré passe chaque grande route ? (pour les lampadaires et la circulation)
    G.roadCells = {};
    G.roadLabels = {};
    G.roads.forEach((r, n) => {
      const p = r.pts, seen = {};
      let len = 0;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], l = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(l / (CELL / 2)));
        len += l;
        for (let s = 0; s <= steps; s++) {
          const k = cellKey(p[i - 2] + dx * s / steps, p[i - 1] + dy * s / steps);
          if (!seen[k]) { seen[k] = 1; (G.roadCells[k] || (G.roadCells[k] = [])).push(n); }
        }
      }
      r.len = len;
      if (r.name && r.c <= 4 && len > 110 && !r.tunnel) {                // où écrire le nom : au milieu de la route
        let d = len / 2;
        for (let i = 2; i < p.length; i += 2) {
          const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], l = Math.hypot(dx, dy);
          if (d <= l && l > 0) {
            const x = p[i - 2] + dx * d / l, y = p[i - 1] + dy * d / l, k = Math.floor(x / 1024) + ',' + Math.floor(y / 1024);
            (G.roadLabels[k] || (G.roadLabels[k] = [])).push({ x, y, dx: dx / l, dy: dy / l, name: r.name, c: r.c, len });
            break;
          }
          d -= l;
        }
      }
    });
    G.bounds = { x0: o.x0 + 800, y0: o.y0 + 3000, x1: o.x0 + o.nx * o.tuile - 1700, y1: o.y0 + o.ny * o.tuile - 3800 };
    rasterize(o);
    G.baseVersion++;
    G.ready = true;
    changed();
  };

  /* ---------- L'occupation du sol, en cases de 32 m : 0 terre, 1 eau, 2 verdure, 3 sable ----------
     Elle sert à ne pas planter d'arbres dans la lagune et à prolonger l'océan au-delà de la zone. */
  const CV = 32;
  function rasterize(o) {
    const w = Math.ceil(o.nx * o.tuile / CV), h = Math.ceil(o.ny * o.tuile / CV), data = new Uint8Array(w * h);
    const paint = (rings, value) => {
      const rows = [];
      rings.forEach(r => {                          // pour chaque bord de contour : quelles rangées de cases traverse-t-il ?
        const n = r.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          let x0 = r[i * 2], y0 = r[i * 2 + 1], x1 = r[j * 2], y1 = r[j * 2 + 1], dir = 1;
          if (y0 === y1) continue;
          if (y0 > y1) { const tx = x0, ty = y0; x0 = x1; y0 = y1; x1 = tx; y1 = ty; dir = -1; }
          const r0 = Math.max(0, Math.ceil((y0 - o.y0) / CV - .5)), r1 = Math.min(h - 1, Math.ceil((y1 - o.y0) / CV - .5) - 1);
          for (let row = r0; row <= r1; row++) {
            const yc = o.y0 + (row + .5) * CV;
            (rows[row] || (rows[row] = [])).push([x0 + (x1 - x0) * (yc - y0) / (y1 - y0), dir]);
          }
        }
      });
      rows.forEach((list, row) => {                 // puis on remplit entre les bords, rangée par rangée
        list.sort((p, q) => p[0] - q[0]);
        let wind = 0;
        for (let k = 0; k < list.length - 1; k++) {
          wind += list[k][1];
          if (!wind) continue;
          const c0 = Math.max(0, Math.ceil((list[k][0] - o.x0) / CV - .5)), c1 = Math.min(w - 1, Math.ceil((list[k + 1][0] - o.x0) / CV - .5) - 1);
          for (let c = c0; c <= c1; c++) if (!data[row * w + c]) data[row * w + c] = value;
        }
      });
    };
    paint(G.water, 1); paint(G.green, 2); paint(G.sand, 3);
    G.cover = { data, w, h };

    // L'océan continue au sud, à l'ouest et à l'est de la zone. On cherche où nos données s'arrêtent
    // (la dernière rangée d'eau, tout en bas), puis on ajoute trois grands rectangles d'eau à partir de là.
    const BIG = 400000;
    let bottom = -1, west = -1, east = -1;
    for (let row = h - 1; row >= 0 && bottom < 0; row--) for (let c = 0; c < w; c++) if (data[row * w + c] === 1) { if (bottom < 0) { bottom = row; west = c; } east = c; }
    G.ocean = [];
    if (bottom < 0) return;
    const shore = col => { let row = bottom; while (row > 0 && data[(row - 1) * w + col] === 1) row--; return o.y0 + row * CV; };   // la côte, au bord de la zone
    const ys = o.y0 + (bottom + .5) * CV - 60, xw = o.x0 + (west + .5) * CV + 60, xe = o.x0 + (east + .5) * CV - 60;
    G.ocean.push(new Float32Array([xw - BIG, ys, xe + BIG, ys, xe + BIG, ys + BIG, xw - BIG, ys + BIG]));
    G.ocean.push(new Float32Array([xw - BIG, shore(west), xw, shore(west), xw, ys + BIG, xw - BIG, ys + BIG]));
    G.ocean.push(new Float32Array([xe, shore(east), xe + BIG, shore(east), xe + BIG, ys + BIG, xe, ys + BIG]));
  }
  G.coverAt = function (x, y) {
    const c = G.cover, I = G.info;
    if (!c) return 0;
    const cx = Math.floor((x - I.x0) / CV), cy = Math.floor((y - I.y0) / CV);
    return cx < 0 || cy < 0 || cx >= c.w || cy >= c.h ? 0 : c.data[cy * c.w + cx];
  };

  /* ---------- Les lieux (restaurants, stations-service…) ---------- */
  G.pois = function (list) {
    const cells = {};
    list.forEach(p => { const k = cellKey(p[1], p[2]); (cells[k] || (cells[k] = [])).push(p); });
    G.poiCells = cells;
    changed();
  };
  /* Les lieux à moins de « r » mètres d'un point */
  G.poisNear = function (x, y, r) {
    const out = [];
    if (!G.poiCells) return out;
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) {
      const c = G.poiCells[cx + ',' + cy];
      if (c) for (let i = 0; i < c.length; i++) if (Math.abs(c[i][1] - x) < r && Math.abs(c[i][2] - y) < r) out.push(c[i]);
    }
    return out;
  };
  G.roadsNear = function (x, y) { return G.roadCells[cellKey(x, y)] || []; };

  /* ---------- Les tuiles : bâtiments et petites rues ---------- */
  G.tuile = function (tx, ty, b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dv = new DataView(bytes.buffer), I = G.info || { x0: -16384, y0: -16384, tuile: 4096 };
    const bOff = dv.getUint32(4, true), rOff = dv.getUint32(12, true);
    G.tiles[tx + '_' + ty] = { tx, ty, bytes, dv, bTab: bOff, bRec: bOff + 260, rTab: rOff, rRec: rOff + 260, ox: I.x0 + tx * I.tuile, oy: I.y0 + ty * I.tuile };
    changed();
  };

  /* La tuile qui contient un point, si elle est arrivée. Sinon on la demande et on renvoie null. */
  G.tileAt = function (x, y) {
    const I = G.info;
    if (!I) return null;
    const tx = Math.floor((x - I.x0) / I.tuile), ty = Math.floor((y - I.y0) / I.tuile), k = tx + '_' + ty;
    if (G.tiles[k]) return G.tiles[k];
    if (I.tuiles.indexOf(k) >= 0) script('t_' + k + '.js');
    return null;
  };
  /* true si ce carré de la carte n'aura jamais de bâtiments (océan, forêt…) */
  G.emptyAt = function (x, y) {
    const I = G.info;
    if (!I) return false;
    const k = Math.floor((x - I.x0) / I.tuile) + '_' + Math.floor((y - I.y0) / I.tuile);
    return I.tuiles.indexOf(k) < 0 || asked['t_' + k + '.js'] === 'absent';
  };

  const scratch = new Float32Array(512);
  /* Passe en revue les bâtiments d'un bloc (512 m) : fn(points, nombre, hauteur en m, genre) */
  G.eachBuilding = function (t, b, fn) {
    const dv = t.dv, by = t.bytes;
    let p = t.bRec + dv.getUint32(t.bTab + b * 4, true);
    const end = t.bRec + dv.getUint32(t.bTab + (b + 1) * 4, true);
    while (p < end) {
      const n = by[p], hc = by[p + 1], kind = by[p + 2];
      let x = dv.getUint16(p + 3, true), y = dv.getUint16(p + 5, true);
      p += 7;
      scratch[0] = t.ox + x / 4 - 4096; scratch[1] = t.oy + y / 4 - 4096;
      for (let i = 1; i < n; i++) { x += dv.getInt8(p); y += dv.getInt8(p + 1); p += 2; scratch[i * 2] = t.ox + x / 4 - 4096; scratch[i * 2 + 1] = t.oy + y / 4 - 4096; }
      fn(scratch, n, hc < 200 ? hc * .5 : 100 + (hc - 200) * 6, kind);
    }
  };
  /* Passe en revue les petites rues d'un bloc : fn(classe, points, nombre) */
  G.eachRoad = function (t, b, fn) {
    const dv = t.dv, by = t.bytes;
    let p = t.rRec + dv.getUint32(t.rTab + b * 4, true);
    const end = t.rRec + dv.getUint32(t.rTab + (b + 1) * 4, true);
    while (p < end) {
      const c = by[p], n = by[p + 1];
      let x = dv.getUint16(p + 2, true), y = dv.getUint16(p + 4, true);
      p += 6;
      scratch[0] = t.ox + x / 4 - 4096; scratch[1] = t.oy + y / 4 - 4096;
      for (let i = 1; i < n; i++) { x += dv.getInt16(p, true); y += dv.getInt16(p + 2, true); p += 4; scratch[i * 2] = t.ox + x / 4 - 4096; scratch[i * 2 + 1] = t.oy + y / 4 - 4096; }
      fn(c, scratch, n);
    }
  };

  /* ---------- Latitude et longitude ---------- */
  const O = { lat: 5.33, lon: -3.98, mx: 110841, my: 110584 };
  G.toXY = (lat, lon) => [(lon - O.lon) * O.mx, (O.lat - lat) * O.my];
  G.toLatLon = (x, y) => [O.lat - y / O.my, O.lon + x / O.mx];
})();
