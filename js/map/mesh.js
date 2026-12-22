/* ==========================================================================
   LA FABRIQUE DE FORMES
   La carte graphique ne sait dessiner que des triangles. Ce fichier transforme
   les données de la carte en triangles :
     App.mesh.surfaces()    la lagune, l'océan, la verdure, le sable
     App.mesh.majorRoads()  les grandes routes (des rubans)
     App.mesh.block()       les bâtiments d'un carré de 512 m : murs, toits, fenêtres,
                            et les repères modelés à la main (cathédrale, stade…)
     App.mesh.extras()      les petites rues, les arbres et les lampadaires du même carré
     App.mesh.ribbon()      le ruban d'un trajet
     App.mesh.vehicle()     la forme d'un minicar ou d'une voiture
   Rien n'est dessiné ici : c'est js/map/render.js qui s'en charge.
   ========================================================================== */

(function () {
  const G = App.geo;
  const M = App.mesh = {};
  const BLOCK = 512;

  /* Un hasard reproductible : le même endroit donne toujours le même résultat */
  function hash(a, b) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  M.hash = hash;

  /* Un tableau de nombres qui grandit tout seul */
  function Buf(n) { this.a = new Float32Array(n || 2048); this.n = 0; }
  Buf.prototype.need = function (k) {
    if (this.n + k <= this.a.length) return;
    const b = new Float32Array(Math.max(this.a.length * 2, this.n + k));
    b.set(this.a.subarray(0, this.n)); this.a = b;
  };
  Buf.prototype.push = function () { this.need(arguments.length); for (let i = 0; i < arguments.length; i++) this.a[this.n++] = arguments[i]; };
  Buf.prototype.done = function () { return this.a.slice(0, this.n); };

  /* ======================================================================
     1. LES SURFACES : eau, verdure, sable
     Un contour compliqué (la lagune a des milliers de points) est découpé en
     éventails de triangles. Les triangles se recouvrent, et c'est voulu : la
     carte graphique compte les recouvrements dans un « pochoir » pour retrouver
     l'intérieur exact, îles comprises.
     ====================================================================== */
  const CHUNK = 24;
  function fan(ring, out) {
    let pts = ring;
    for (;;) {
      const n = pts.length / 2;
      if (n < 3) return;
      if (n <= CHUNK + 2) {
        for (let i = 1; i < n - 1; i++) out.push(pts[0], pts[1], pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]);
        return;
      }
      const next = [];                              // on découpe par paquets de points voisins, puis on recommence avec les extrémités
      for (let s = 0; s < n; s += CHUNK) {
        const e = Math.min(s + CHUNK, n);
        next.push(pts[s * 2], pts[s * 2 + 1]);
        for (let i = s + 1; i < e; i++) {
          const j = (i + 1) % n;
          out.push(pts[s * 2], pts[s * 2 + 1], pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]);
        }
      }
      pts = next;
    }
  }
  let surf = null;
  M.surfaces = function () {
    if (surf && surf.version === G.baseVersion) return surf;
    const make = rings => { const out = new Buf(8192); rings.forEach(r => fan(r, out)); return out.done(); };
    surf = { version: G.baseVersion, water: make(G.water.concat(G.ocean || [])), green: make(G.green), sand: make(G.sand) };
    return surf;
  };

  /* ======================================================================
     2. LES RUBANS : routes et trajets
     Pour chaque point de la ligne, deux sommets (bord gauche, bord droit).
     Chaque sommet : x, y, direction du bord (nx, ny), distance parcourue,
     classe de route × 2 + côté. La largeur est appliquée au moment du dessin :
     ainsi une route reste visible même vue de très loin.
     ====================================================================== */
  function strip(buf, pts, n, cls) {
    if (n < 2) return;
    buf.need((n + 1) * 12);
    const a = buf.a;
    let o = buf.n, d = 0;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], y = pts[i * 2 + 1];
      let ax = 0, ay = 0, bx = 0, by = 0, l;
      if (i > 0) { ax = x - pts[i * 2 - 2]; ay = y - pts[i * 2 - 1]; l = Math.hypot(ax, ay); d += l; if (l > 0) { ax /= l; ay /= l; } }
      if (i < n - 1) { bx = pts[i * 2 + 2] - x; by = pts[i * 2 + 3] - y; l = Math.hypot(bx, by); if (l > 0) { bx /= l; by /= l; } }
      if (i === 0 || (!ax && !ay)) { ax = bx; ay = by; }
      if (i === n - 1 || (!bx && !by)) { bx = ax; by = ay; }
      let nx = -(ay + by), ny = ax + bx;
      const nl = Math.hypot(nx, ny);
      if (nl < 1e-3) { nx = -ay; ny = ax; } else { nx /= nl; ny /= nl; }
      const c = Math.max(.4, -nx * ay + ny * ax);  // dans un virage, le bord s'écarte un peu pour garder la largeur
      nx /= c; ny /= c;
      if (i === 0 && o > 0) {                       // raccord invisible avec le ruban précédent
        for (let k = 0; k < 6; k++) a[o + k] = a[o - 6 + k];
        o += 6;
        a[o] = x; a[o + 1] = y; a[o + 2] = nx; a[o + 3] = ny; a[o + 4] = d; a[o + 5] = cls * 2; o += 6;
      }
      a[o] = x; a[o + 1] = y; a[o + 2] = nx; a[o + 3] = ny; a[o + 4] = d; a[o + 5] = cls * 2; o += 6;
      a[o] = x; a[o + 1] = y; a[o + 2] = nx; a[o + 3] = ny; a[o + 4] = d; a[o + 5] = cls * 2 + 1; o += 6;
    }
    buf.n = o;
  }

  /* Le ruban d'un trajet : pts = [[x, y], …]. Renvoie { data, count, length } */
  M.ribbon = function (pts) {
    const flat = new Float32Array(pts.length * 2);
    let n = 0;
    for (let i = 0; i < pts.length; i++) {           // deux points au même endroit feraient un pli
      if (n && Math.abs(pts[i][0] - flat[n * 2 - 2]) < .05 && Math.abs(pts[i][1] - flat[n * 2 - 1]) < .05) continue;
      flat[n * 2] = pts[i][0]; flat[n * 2 + 1] = pts[i][1]; n++;
    }
    const buf = new Buf(n * 12 + 12);
    strip(buf, flat, n, 0);
    return { data: buf.done(), count: buf.n / 6, length: buf.n ? buf.a[buf.n - 2] : 0 };
  };

  /* Les grandes routes : les moins importantes d'abord, les ponts à la fin (ils passent au-dessus du reste) */
  let major = null;
  M.majorRoads = function () {
    if (major && major.version === G.baseVersion) return major;
    const order = [];
    G.roads.forEach((r, i) => { if (!r.tunnel) order.push(i); });
    order.sort((a, b) => (G.roads[a].bridge - G.roads[b].bridge) || (G.roads[b].c - G.roads[a].c));
    const buf = new Buf(65536);
    let split = -1;
    order.forEach(i => {
      const r = G.roads[i];
      if (r.bridge && split < 0) split = buf.n / 6;
      strip(buf, r.pts, r.pts.length / 2, r.c);
    });
    major = { version: G.baseVersion, data: buf.done(), count: buf.n / 6, split: split < 0 ? buf.n / 6 : split };
    return major;
  };

  /* ======================================================================
     3. LES BÂTIMENTS D'UN CARRÉ
     Chaque sommet occupe 24 octets :
       position x, y, z (3 nombres à virgule)
       direction de la face + numéro de hasard du bâtiment (4 octets)
       couleur + matière (4 octets) : 0 toit, 1 mur à fenêtres, 2 façade vitrée, 3 mur plein
       repère des fenêtres (2 entiers) : colonne et étage, × 64
     ====================================================================== */
  const hex = list => list.map(h => { const c = App.glx.rgb(h); return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)]; });
  const WALL_HOUSE = hex(['#FBF8F2', '#F4EEE3', '#EFE6D6', '#F7F1E9', '#EADFCF', '#F6EFE2', '#F3E3D3', '#FFFFFF', '#E9CDBB', '#EAD9AC', '#DCE5EC']);
  const WALL_BLOCK = hex(['#FFFFFF', '#F6F4EF', '#F0ECE4', '#F8F3EA', '#ECE7DD', '#FFFFFF', '#F3EDE4', '#EBD5C5', '#EFDFB6', '#DDE7EF']);
  const WALL_SHOP = hex(['#FFFFFF', '#F2F4F7', '#E9EDF2', '#F5F2EC', '#FFFFFF']);
  const WALL_TOWER = hex(['#EEF2F8', '#E2E9F2', '#F4F6FA', '#D9E2EE']);
  const WALL_SHED = hex(['#E6E8EC', '#DADDE3', '#EDEBE6', '#D9D4CB']);
  const WALL_PUBLIC = hex(['#FFFFFF', '#F7F2E8', '#F1E7D6', '#FFFFFF']);
  const ROOF_HOUSE = hex(['#C9CED6', '#B4BAC4', '#D8DCE2', '#BFC5CF', '#C4C9D2', '#D98E73', '#C97E66', '#B9705C', '#D39A7E', '#A9B7CC', '#F1F2F5']);
  const ROOF_FLAT = hex(['#F4F5F8', '#E9ECF2', '#DEE3EC', '#F0EDE7', '#E4E1DB', '#FFFFFF']);
  const ROOF_TOWER = hex(['#DCE3EE', '#CBD5E3', '#E6EAF1']);
  const ROOF_METAL = hex(['#C5CCD6', '#B7C0CC', '#D5D9E0', '#9FB3CE', '#C7B2A6']);
  const ROOF_PUBLIC = hex(['#D98E73', '#E9ECF2', '#C97E66', '#F4F5F8']);
  const ROOF_WORSHIP = hex(['#DDE7E3', '#F4F5F8', '#A9C7B8']);
  const KIND = [
    { wall: WALL_HOUSE, roof: ROOF_HOUSE, cell: 3.4, floor: 2.9, mat: 1 },     // 0 maison
    { wall: WALL_BLOCK, roof: ROOF_FLAT, cell: 2.9, floor: 3.0, mat: 1 },      // 1 immeuble d'habitation
    { wall: WALL_SHOP, roof: ROOF_FLAT, cell: 2.7, floor: 3.2, mat: 1 },       // 2 commerces, bureaux
    { wall: WALL_TOWER, roof: ROOF_TOWER, cell: 1.9, floor: 3.3, mat: 2 },     // 3 tour
    { wall: WALL_SHED, roof: ROOF_METAL, cell: 6, floor: 6, mat: 3 },          // 4 entrepôt, usine
    { wall: WALL_PUBLIC, roof: ROOF_PUBLIC, cell: 3.1, floor: 3.2, mat: 1 },   // 5 école, hôpital, administration
    { wall: WALL_PUBLIC, roof: ROOF_WORSHIP, cell: 4.5, floor: 4.5, mat: 3 },  // 6 lieu de culte
    { wall: WALL_SHED, roof: ROOF_METAL, cell: 5, floor: 5, mat: 3 }           // 7 abri, hangar
  ];

  /* Les repères et les campus (liste dans reperes.js). Renvoie celui qui se trouve à cet endroit, ou null. */
  const R = App.reperes || { list: [], zones: [] };
  const hexes = l => hex(l || []);
  const CAMPUS = R.campus ? { wall: hexes(R.campus.wall), roof: hexes(R.campus.roof) } : null, TALL = hexes(R.tall);
  M.repere = (x, y) => { for (let i = 0; i < R.list.length; i++) { const m = R.list[i]; if (Math.abs(m.at[0] - x) < (m.r || 25) && Math.abs(m.at[1] - y) < (m.r || 25)) return m; } return null; };
  M.zone = (x, y) => { for (let i = 0; i < R.zones.length; i++) { const z = R.zones[i], dx = z.at[0] - x, dy = z.at[1] - y; if (dx * dx + dy * dy < z.r * z.r) return z; } return null; };
  const middle = (p, n) => { let x = 0, y = 0; for (let i = 0; i < n; i++) { x += p[i * 2]; y += p[i * 2 + 1]; } middle.x = x / n; middle.y = y / n; };

  const ring = new Float64Array(128), tri = new Int16Array(200), order = new Int16Array(64);

  /* Recopie le contour sans les points alignés, dans le sens attendu. Renvoie le nombre de points gardés. */
  function clean(p, n0) {
    let n = 0;
    for (let i = 0; i < n0; i++) {
      const a = (i + n0 - 1) % n0, c = (i + 1) % n0;
      const ux = p[i * 2] - p[a * 2], uy = p[i * 2 + 1] - p[a * 2 + 1], vx = p[c * 2] - p[i * 2], vy = p[c * 2 + 1] - p[i * 2 + 1];
      const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      if (lu < .05) continue;                                               // point en double
      if (lv > .05 && Math.abs(ux * vy - uy * vx) < .02 * lu * lv && ux * vx + uy * vy > 0) continue;   // aligné avec ses voisins
      ring[n * 2] = p[i * 2]; ring[n * 2 + 1] = p[i * 2 + 1]; n++;
    }
    let s = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1]; }
    if (s < 0) for (let i = 0, j = n - 1; i < j; i++, j--) {               // on remet le contour dans le bon sens
      const x = ring[i * 2], y = ring[i * 2 + 1];
      ring[i * 2] = ring[j * 2]; ring[i * 2 + 1] = ring[j * 2 + 1]; ring[j * 2] = x; ring[j * 2 + 1] = y;
    }
    clean.area = Math.abs(s) / 2;
    return n;
  }

  /* Découpe un contour en triangles (« couper les oreilles »). Renvoie le nombre d'indices écrits dans tri. */
  function earclip(p, n) {
    let m = n, k = 0, i = 0, miss = 0;
    for (let j = 0; j < n; j++) order[j] = j;
    while (m > 3 && miss <= m) {
      const a = order[(i + m - 1) % m], b = order[i % m], c = order[(i + 1) % m];
      const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1], cx = p[c * 2], cy = p[c * 2 + 1];
      let ear = (bx - ax) * (cy - by) - (by - ay) * (cx - bx) > 1e-7;
      for (let j = 0; ear && j < m; j++) {
        const q = order[j];
        if (q === a || q === b || q === c) continue;
        const px = p[q * 2], py = p[q * 2 + 1];
        if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) >= 0 && (cx - bx) * (py - by) - (cy - by) * (px - bx) >= 0 && (ax - cx) * (py - cy) - (ay - cy) * (px - cx) >= 0) ear = false;
      }
      if (ear) {
        tri[k++] = a; tri[k++] = b; tri[k++] = c;
        for (let j = i % m; j < m - 1; j++) order[j] = order[j + 1];
        m--; miss = 0; i = i % m;
      } else { i = (i + 1) % m; miss++; }
    }
    for (let j = 1; j < m - 1; j++) { tri[k++] = order[0]; tri[k++] = order[j]; tri[k++] = order[j + 1]; }
    return k;
  }

  /* lod : 1 = tous les détails (de près), 0 = allégé (de loin : toits à plat, murs des seuls grands bâtiments).
     Renvoie null si les données du secteur ne sont pas encore arrivées, false s'il n'y a rien à cet endroit. */
  M.block = function (gx, gy, lod) {
    const I = G.info;
    if (!I) return null;
    const bx = I.x0 + gx * BLOCK, by = I.y0 + gy * BLOCK;
    const t = G.tileAt(bx + 1, by + 1);
    if (!t) return G.emptyAt(bx + 1, by + 1) ? false : null;
    const b = (gy & 7) * 8 + (gx & 7);

    let count = 0, points = 0, marks = 0;
    G.eachBuilding(t, b, (p, n) => { count++; points += n; middle(p, n); if (M.repere(middle.x, middle.y)) marks++; });
    if (!count) return false;

    const cap = points * 5 + count * (lod ? 64 : 4) + 64 + marks * 5000;
    const buffer = new ArrayBuffer(cap * 24);
    const f32 = new Float32Array(buffer), i8 = new Int8Array(buffer), u8 = new Uint8Array(buffer), i16 = new Int16Array(buffer);
    const idx = new Uint16Array(points * 9 + count * (lod ? 96 : 6) + 64 + marks * 12000);
    const chunks = [];
    let nv = 0, ni = 0, base = 0, i0 = 0;

    // --- écrire un sommet, un triangle ---
    let cr = 255, cg = 255, cb = 255, seed = 0;
    function vert(x, y, z, nx, ny, nz, mat, u, v) {
      const o = nv * 24;
      f32[nv * 6] = x; f32[nv * 6 + 1] = y; f32[nv * 6 + 2] = z;
      i8[o + 12] = nx * 127; i8[o + 13] = ny * 127; i8[o + 14] = nz * 127; i8[o + 15] = seed;
      u8[o + 16] = cr; u8[o + 17] = cg; u8[o + 18] = cb; u8[o + 19] = mat;
      i16[nv * 12 + 10] = u; i16[nv * 12 + 11] = v;
      return nv++ - base;
    }
    const color = c => { cr = c[0]; cg = c[1]; cb = c[2]; };
    function quad(ax, ay, az, bx2, by2, bz, cx, cy, cz, dx, dy, dz, mat, u1, v1) {     // face plane à 4 coins : a, b, c, d
      let nx = (by2 - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx2 - ax) * (cz - az), nz = (bx2 - ax) * (cy - ay) - (by2 - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const a = vert(ax, ay, az, nx, ny, nz, mat, 0, v1), b2 = vert(bx2, by2, bz, nx, ny, nz, mat, u1, v1), c = vert(cx, cy, cz, nx, ny, nz, mat, u1, 0), d = vert(dx, dy, dz, nx, ny, nz, mat, 0, 0);
      idx[ni++] = a; idx[ni++] = b2; idx[ni++] = c; idx[ni++] = a; idx[ni++] = c; idx[ni++] = d;
    }
    function tri3(ax, ay, az, bx2, by2, bz, cx, cy, cz, mat) {
      let nx = (by2 - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx2 - ax) * (cz - az), nz = (bx2 - ax) * (cy - ay) - (by2 - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      idx[ni++] = vert(ax, ay, az, nx, ny, nz, mat, 0, 0); idx[ni++] = vert(bx2, by2, bz, nx, ny, nz, mat, 0, 0); idx[ni++] = vert(cx, cy, cz, nx, ny, nz, mat, 0, 0);
    }
    /* Une boîte posée sur un toit (local technique, cage d'escalier) ou le dernier étage en retrait d'une tour */
    function box(cx, cy, ux, uy, hu, hv, z0, z1, wall, roof, mat, cell, floor) {
      const vx = -uy, vy = ux;
      const px = [cx - ux * hu - vx * hv, cx + ux * hu - vx * hv, cx + ux * hu + vx * hv, cx - ux * hu + vx * hv];
      const py = [cy - uy * hu - vy * hv, cy + uy * hu - vy * hv, cy + uy * hu + vy * hv, cy - uy * hu + vy * hv];
      let s = 0;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s += px[i] * py[j] - px[j] * py[i]; }
      if (s < 0) { px.reverse(); py.reverse(); }
      color(wall);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, len = Math.hypot(px[j] - px[i], py[j] - py[i]);
        quad(px[i], py[i], z0, px[j], py[j], z0, px[j], py[j], z1, px[i], py[i], z1, mat, Math.max(1, Math.round(len / cell)) * 64, Math.max(1, Math.round((z1 - z0) / floor)) * 64);
      }
      color(roof);
      quad(px[0], py[0], z1, px[1], py[1], z1, px[2], py[2], z1, px[3], py[3], z1, 0, 0, 0);
    }

    /* ====================================================================
       REPÈRES : les bâtiments connus, modelés à la main (liste dans reperes.js)
       Chaque forme est faite de faces qu'on oriente vers l'extérieur :
       « o » est un point situé à l'intérieur (ou sous) la forme.
       ==================================================================== */
    function Q(a, b, c, d, o, mat, u1, v1) {
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (nx * ((a[0] + b[0] + c[0] + d[0]) / 4 - o[0]) + ny * ((a[1] + b[1] + c[1] + d[1]) / 4 - o[1]) + nz * ((a[2] + b[2] + c[2] + d[2]) / 4 - o[2]) < 0) { let s = a; a = b; b = s; s = c; c = d; d = s; }
      quad(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2], mat || 0, u1 || 0, v1 || 0);
    }
    function T(a, b, c, o, mat) {
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (nx * ((a[0] + b[0] + c[0]) / 3 - o[0]) + ny * ((a[1] + b[1] + c[1]) / 3 - o[1]) + nz * ((a[2] + b[2] + c[2]) / 3 - o[2]) < 0) { const s = a; a = b; b = s; }
      tri3(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], mat || 0);
    }
    /* Un anneau entre deux ovales (un mur rond, une pente de gradins, un morceau de coupole) */
    let rc = 1, rs = 0;                                 // l'orientation des ovales (cosinus et sinus de l'angle du grand axe)
    const oval = (cx, cy, x, y, z) => [cx + x * rc - y * rs, cy + x * rs + y * rc, z];
    function tube(cx, cy, rx0, ry0, z0, rx1, ry1, z1, segs, o, mat) {
      for (let i = 0; i < segs; i++) {
        const a0 = i / segs * 6.2832, a1 = (i + 1) / segs * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        Q(oval(cx, cy, c0 * rx0, s0 * ry0, z0), oval(cx, cy, c1 * rx0, s1 * ry0, z0), oval(cx, cy, c1 * rx1, s1 * ry1, z1), oval(cx, cy, c0 * rx1, s0 * ry1, z1), o, mat, 64, 64);
      }
    }
    /* Un ruban fin entre deux points, visible des deux côtés (un hauban) */
    function cable(a, b, w) {
      const a2 = [a[0] + w, a[1], a[2]], b2 = [b[0] + w, b[1], b[2]];
      Q(a, b, b2, a2, [a[0], a[1] - 1000, 0], 0); Q(a, b, b2, a2, [a[0], a[1] + 1000, 0], 0);
    }
    /* Un ovale à plat, vu du dessus */
    function disc(cx, cy, rx, ry, z, segs) {
      for (let i = 0; i < segs; i++) {
        const a0 = i / segs * 6.2832, a1 = (i + 1) / segs * 6.2832;
        T([cx, cy, z], oval(cx, cy, Math.cos(a0) * rx, Math.sin(a0) * ry, z), oval(cx, cy, Math.cos(a1) * rx, Math.sin(a1) * ry, z), [cx, cy, z - 100], 0);
      }
    }
    /* Une coupole posée à la hauteur z0 */
    function dome(cx, cy, r, z0, rise, segs) {
      const o = [cx, cy, z0], steps = 5;
      for (let k = 0; k < steps; k++) {
        const a0 = k / steps * 1.5708, a1 = (k + 1) / steps * 1.5708;
        tube(cx, cy, r * Math.cos(a0), r * Math.cos(a0), z0 + rise * Math.sin(a0), Math.max(.05, r * Math.cos(a1)), Math.max(.05, r * Math.cos(a1)), z0 + rise * Math.sin(a1), segs, o, 0);
      }
    }
    /* Le vrai contour du bâtiment, monté jusqu'à la hauteur h, avec un toit plat */
    function extrude(n, h, wall, roof, mat, cell, floor) {
      color(wall);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x0 = ring[i * 2], y0 = ring[i * 2 + 1], x1 = ring[j * 2], y1 = ring[j * 2 + 1], len = Math.hypot(x1 - x0, y1 - y0);
        if (len < .05) continue;
        quad(x0, y0, 0, x1, y1, 0, x1, y1, h, x0, y0, h, mat, Math.min(500, Math.max(1, Math.round(len / cell))) * 64, Math.max(1, Math.round(h / floor)) * 64);
      }
      color(roof);
      const first = nv - base, k = earclip(ring, n);
      for (let i = 0; i < n; i++) vert(ring[i * 2], ring[i * 2 + 1], h, 0, 0, 1, 0, 0, 0);
      for (let i = 0; i < k; i++) idx[ni++] = first + tri[i];
    }
    const C = s => { const c = App.glx.rgb(s); return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)]; };

    function landmark(mark, n, h) {
      // Le centre, la boîte qui entoure le contour, et le coin le plus éloigné du centre
      let cx = 0, cy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) { const x = ring[i * 2], y = ring[i * 2 + 1]; cx += x; cy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      cx /= n; cy /= n;
      let far = 0, fd = -1;
      for (let i = 0; i < n; i++) { const d = Math.hypot(ring[i * 2] - cx, ring[i * 2 + 1] - cy); if (d > fd) { fd = d; far = i; } }
      const ux = (ring[far * 2] - cx) / fd, uy = (ring[far * 2 + 1] - cy) / fd;            // du centre vers ce coin
      const white = C('#FFFFFF'), pale = C('#EEF1F4');

      if (mark.model === 'cathedrale') {
        // La nef : des murs bas et un toit qui monte en éventail vers la pointe, du côté de la croix (au nord)
        const tw = mark.tower || [ring[far * 2], ring[far * 2 + 1]], d = Math.hypot(tw[0] - cx, tw[1] - cy) || 1, kx = (tw[0] - cx) / d, ky = (tw[1] - cy) / d;
        let reach = 0;
        for (let i = 0; i < n; i++) reach = Math.max(reach, (ring[i * 2] - cx) * kx + (ring[i * 2 + 1] - cy) * ky);
        const wallH = 8, top = [cx + kx * (reach - 8), cy + ky * (reach - 8), 30], under = [cx, cy, -400];
        extrude(n, wallH, white, pale, 3, 5, 4);
        color(C('#F7F9FB'));
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; T([ring[i * 2], ring[i * 2 + 1], wallH], [ring[j * 2], ring[j * 2 + 1], wallH], top, under, 0); }
        return;
      }
      if (mark.model === 'croix') {
        // La tour-croix de 70 m, bras ouverts d'est en ouest, et ses sept haubans qui tiennent le toit de la nef
        const top = mark.h || h || 70;
        box(cx, cy, 1, 0, 3.4, 2.6, 0, top, white, white, 3, 4, 4);
        box(cx, cy, 1, 0, 15, 2.3, top * .66, top * .74, white, white, 3, 4, 4);
        if (mark.to) {
          const d = Math.hypot(mark.to[0] - cx, mark.to[1] - cy) || 1, kx = (mark.to[0] - cx) / d, ky = (mark.to[1] - cy) / d;
          color(C('#C9D2DC'));
          for (let k = -3; k <= 3; k++) cable([cx, cy + ky * 3, top * .82], [cx + kx * (d * .62) - ky * k * 9, cy + ky * (d * .62) + kx * k * 9, 17], .7);
        }
        return;
      }
      if (mark.model === 'mosquee') {
        const blue = C('#2F74B8'), r = Math.sqrt(clean.area) * .24;
        extrude(n, 10, C('#FBF6EA'), C('#F1ECDF'), 1, 4, 4.5);
        color(white); tube(cx, cy, r, r, 10, r, r, 13, 20, [cx, cy, 11], 3);     // le tambour
        color(blue); dome(cx, cy, r, 13, r * .95, 20);
        color(C('#E8B93C')); tube(cx, cy, .5, .5, 13 + r * .95, .05, .05, 13 + r * .95 + 4, 6, [cx, cy, 13 + r], 0);   // la flèche dorée
        const mx = cx + ux * (fd - 4), my = cy + uy * (fd - 4);                    // le minaret, dans un coin
        color(white); tube(mx, my, 2.3, 2.3, 0, 1.9, 1.9, 40, 12, [mx, my, 20], 3);
        tube(mx, my, 3.2, 3.2, 32, 3.2, 3.2, 33.4, 12, [mx, my, 32.7], 3); disc(mx, my, 3.2, 3.2, 33.4, 12);
        color(blue); tube(mx, my, 2.2, 2.2, 40, .05, .05, 49, 12, [mx, my, 40], 0);
        return;
      }
      if (mark.model === 'stade') {
        // Un ovale tourné comme le vrai stade, entièrement couvert : on voit le toit blanc, le bas des gradins
        // aux couleurs nationales, la piste et la pelouse
        const sx = mark.c ? mark.c[0] : (x0 + x1) / 2, sy = mark.c ? mark.c[1] : (y0 + y1) / 2, rx = (mark.a || (x1 - x0) / 2) * .97, ry = (mark.b || (y1 - y0) / 2) * .97, below = [sx, sy, -2000], seg = 48;
        rc = mark.axis ? mark.axis[0] : 1; rs = mark.axis ? mark.axis[1] : 0;
        const band = (k0, z0, k1, z1) => tube(sx, sy, rx * k0, ry * k0, z0, rx * k1, ry * k1, z1, seg, below, 0);
        color(C('#E8762E')); tube(sx, sy, rx, ry, 0, rx, ry, 23, seg, [sx, sy, 10], 3);   // le mur extérieur
        color(C('#EC9257')); band(1, 23, .8, 13);                                       // le haut des gradins, sous le toit
        color(C('#F08A3C')); band(.8, 13, .74, 10);                                     // le bas des gradins : orange, blanc, vert
        color(white); band(.74, 10, .68, 7);
        color(C('#2E9B57')); band(.68, 7, .62, 3.5);
        color(C('#C9684B')); disc(sx, sy, rx * .62, ry * .62, 3.5, seg);                 // la piste
        color(C('#57AE5B')); disc(sx, sy, rx * .46, ry * .40, 3.7, seg);                 // la pelouse
        color(C('#FBFCFD')); tube(sx, sy, rx * 1.03, ry * 1.03, 31, rx * .79, ry * .79, 27, seg, below, 0);   // le toit, tout autour
        rc = 1; rs = 0;
        return;
      }
      if (mark.model === 'hotel') {
        // Le socle bas, la tour blanche de 100 m à l'ouest et la barre de 14 étages à l'est
        const wall = C('#FAF8F3'), t = mark.tower || [cx, cy], bar = mark.bar;
        extrude(n, 10, wall, C('#ECEFF3'), 1, 3, 3.2);
        box(t[0], t[1], 1, 0, 12.5, 14.5, 10, 100, wall, pale, 2, 1.9, 3.3);
        box(t[0], t[1], 1, 0, 6, 7, 100, 105, wall, pale, 3, 3, 3);
        if (bar) box(bar[0], bar[1], bar[2], bar[3], 40, 10, 10, 46, wall, pale, 1, 2.9, 3.3);
        return;
      }
      if (mark.model === 'aerogare') {
        // Le hall vitré, sous une voûte basse dans le sens de la longueur (parallèle à la piste), et deux avions côté tarmac
        const ax = mark.axis || [0, -1], vx = ax[0], vy = ax[1], wx = -vy, wy = vx, hall = 9, rise = 2.5;   // v : la longueur ; w : le travers, vers le tarmac
        let v0 = 1e9, v1 = -1e9, w0 = 1e9, w1 = -1e9;
        for (let i = 0; i < n; i++) { const a = (ring[i * 2] - cx) * vx + (ring[i * 2 + 1] - cy) * vy, b2 = (ring[i * 2] - cx) * wx + (ring[i * 2 + 1] - cy) * wy; v0 = Math.min(v0, a); v1 = Math.max(v1, a); w0 = Math.min(w0, b2); w1 = Math.max(w1, b2); }
        const mv = (v0 + v1) / 2, mw = (w0 + w1) / 2, len = (v1 - v0) / 2 * .97, half = (w1 - w0) / 2 * .97;
        const P = (w, v, z) => [cx + (mw + w) * wx + (mv + v) * vx, cy + (mw + w) * wy + (mv + v) * vy, z], o = P(0, 0, 0);
        extrude(n, hall, C('#F4F6F8'), pale, 2, 2.4, 4.5);
        color(C('#FAFBFD'));
        for (let k = 0; k < 10; k++) {
          const a0 = k / 10 * 3.1416, a1 = (k + 1) / 10 * 3.1416, u0 = -Math.cos(a0) * half, u1 = -Math.cos(a1) * half, z0 = hall + Math.sin(a0) * rise, z1 = hall + Math.sin(a1) * rise;
          Q(P(u0, -len, z0), P(u0, len, z0), P(u1, len, z1), P(u1, -len, z1), o, 0);
          T(P(0, -len, hall), P(u0, -len, z0), P(u1, -len, z1), o, 3); T(P(0, len, hall), P(u0, len, z0), P(u1, len, z1), o, 3);
        }
        const plane = (p, s) => {                                                        // un avion : le nez vers l'aérogare
          const px = p[0], py = p[1], orange = C('#F08A3C');
          box(px, py, wx, wy, 19 * s, 2 * s, 2.2, 6 * s, white, white, 3, 4, 4);
          box(px + wx * 2 * s, py + wy * 2 * s, vx, vy, 17 * s, 2.6 * s, 2.6, 3.6, pale, pale, 3, 4, 4);
          box(px + wx * 17 * s, py + wy * 17 * s, vx, vy, 6 * s, 1.6 * s, 4, 4.8, pale, pale, 3, 4, 4);
          box(px + wx * 17 * s, py + wy * 17 * s, wx, wy, 2.4 * s, .5, 6 * s, 11 * s, orange, orange, 3, 4, 4);
        };
        plane(P(half + 46, -38, 0), 1); plane(P(half + 50, 34, 0), .85);
        return;
      }
      if (mark.model === 'controle') {
        // La tour de contrôle : un fût et une vigie vitrée
        const top = Math.max(h, 24);
        color(white); tube(cx, cy, 4, 4, 0, 3.2, 3.2, top, 12, [cx, cy, top / 2], 3);
        color(C('#4F6E90')); tube(cx, cy, 4.2, 4.2, top, 6, 6, top + 2, 12, [cx, cy, top + 1], 0); tube(cx, cy, 6, 6, top + 2, 5.4, 5.4, top + 6, 12, [cx, cy, top + 4], 2);
        color(white); disc(cx, cy, 5.4, 5.4, top + 6, 12);
        return;
      }
      if (mark.model === 'pyramide') {
        // Une pyramide tronquée sur un plan en triangle : les façades penchent vers l'intérieur
        const top = mark.h || h, k = .34, o = [cx, cy, top / 2], concrete = C('#8E8072'), dark = C('#6F6459'), mural = C('#D9532B');
        const up = i => [cx + (ring[i * 2] - cx) * k, cy + (ring[i * 2 + 1] - cy) * k, top];
        color(concrete);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, len = Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]);
          if (len < .05) continue;
          Q([ring[i * 2], ring[i * 2 + 1], 0], [ring[j * 2], ring[j * 2 + 1], 0], up(j), up(i), o, 1, Math.max(1, Math.round(len / 3)) * 64, 15 * 64);
        }
        color(dark);
        for (let i = 0; i < n; i++) T([cx, cy, top], up(i), up((i + 1) % n), [cx, cy, 0], 0);
        box(cx, cy, 1, 0, 4.5, 4.5, top, top + 6, mural, dark, 3, 3, 3);   // le haut des tours d'ascenseurs, peint d'une fresque rouge-orange
        return;
      }
      // « tour » : le vrai contour, la vraie hauteur, une façade vitrée de la couleur indiquée
      const wall = C(mark.wall || '#9DB9DA'), roof = C(mark.roof || '#7F93A8'), hh = mark.h || h;
      extrude(n, hh, wall, roof, 2, 1.9, 3.3);
      box(cx, cy, 1, 0, (x1 - x0) * .28, (y1 - y0) * .28, hh, hh + 5, wall, roof, 2, 1.9, 3.3);
    }

    G.eachBuilding(t, b, (p, n0, h, kind) => {
      middle(p, n0);
      const mx = middle.x, my = middle.y, mark = M.repere(mx, my);
      const n = clean(p, n0), area = clean.area;
      if (n < 3 || area < 5) return;
      if (nv - base + n * 5 + 64 + (mark ? 5000 : 0) > 65000) { chunks.push({ v0: base, i0, count: ni - i0 }); base = nv; i0 = ni; }   // un paquet ne dépasse pas 65 000 sommets
      const type = kind & 15, variant = kind >> 4, K = KIND[type] || KIND[0];
      const hx = Math.round(ring[0] * 4), hy = Math.round(ring[1] * 4), r1 = hash(hx, hy), r2 = hash(hy + 11, hx - 5);
      seed = Math.round(r1 * 254 - 127);
      let wall = K.wall[(r1 * K.wall.length) | 0], roof = K.roof[(r2 * K.roof.length) | 0];
      if (mark) { landmark(mark, n, h); return; }
      const zone = CAMPUS && h < 40 ? M.zone(mx, my) : null;
      if (zone && area >= zone.min) { wall = CAMPUS.wall[(r1 * CAMPUS.wall.length) | 0]; roof = CAMPUS.roof[(r2 * CAMPUS.roof.length) | 0]; }   // un campus : murs sable, toits de tuile
      else if (type === 3 && h >= 50 && TALL.length) wall = TALL[(r1 * TALL.length) | 0];                                                  // une grande tour

      // Est-ce un rectangle ? (la plupart des maisons)
      let rect = false, e0 = 0, e1 = 0;
      if (n === 4) {
        const ax = ring[2] - ring[0], ay = ring[3] - ring[1], bx2 = ring[4] - ring[2], by2 = ring[5] - ring[3];
        e0 = Math.hypot(ax, ay); e1 = Math.hypot(bx2, by2);
        rect = Math.hypot(ring[0] + ring[4] - ring[2] - ring[6], ring[1] + ring[5] - ring[3] - ring[7]) < .8 && Math.abs(ax * bx2 + ay * by2) < .14 * e0 * e1;
      }
      const short = Math.min(e0, e1);

      // Un toit en pente pour les maisons et les hangars rectangulaires vus de près
      let rise = 0, hip = false;
      if (lod && rect && short >= 3) {
        if ((type === 0 || type === 7) && h <= 9 && short <= 18) { rise = Math.min(2.8, short * .21); hip = (variant & 1) === 1; }
        else if (type === 4 && short <= 44) rise = Math.min(4, short * .1);
      }

      // Les murs
      if (lod || h >= 7.5) {
        const mat = h < 2.6 ? 3 : K.mat, nf = Math.max(1, Math.round(h / K.floor)) * 64;
        color(wall);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, x0 = ring[i * 2], y0 = ring[i * 2 + 1], x1 = ring[j * 2], y1 = ring[j * 2 + 1], len = Math.hypot(x1 - x0, y1 - y0);
          if (len < .05) continue;
          quad(x0, y0, 0, x1, y1, 0, x1, y1, h, x0, y0, h, mat, Math.min(500, Math.max(1, Math.round(len / K.cell))) * 64, nf);
        }
      }

      // Le toit
      color(roof);
      if (rise) {
        const along = e0 >= e1 ? 0 : 1;                                     // le faîtage suit le grand côté
        const P = i => [ring[((i + along) % 4) * 2], ring[((i + along) % 4) * 2 + 1]];
        const p0 = P(0), p1 = P(1), p2 = P(2), p3 = P(3), long = Math.max(e0, e1);
        const ux = (p1[0] - p0[0]) / long, uy = (p1[1] - p0[1]) / long, inset = hip ? Math.min(short / 2, long * .45) : 0, top = h + rise;
        const ax = (p0[0] + p3[0]) / 2 + ux * inset, ay = (p0[1] + p3[1]) / 2 + uy * inset, bx2 = (p1[0] + p2[0]) / 2 - ux * inset, by2 = (p1[1] + p2[1]) / 2 - uy * inset;
        quad(p0[0], p0[1], h, p1[0], p1[1], h, bx2, by2, top, ax, ay, top, 0, 0, 0);
        quad(p2[0], p2[1], h, p3[0], p3[1], h, ax, ay, top, bx2, by2, top, 0, 0, 0);
        if (!hip) color(wall);                                              // sans croupe, le triangle du bout est un morceau de mur
        tri3(p1[0], p1[1], h, p2[0], p2[1], h, bx2, by2, top, hip ? 0 : 3);
        tri3(p3[0], p3[1], h, p0[0], p0[1], h, ax, ay, top, hip ? 0 : 3);
      } else {
        const first = nv - base, k = earclip(ring, n);
        for (let i = 0; i < n; i++) vert(ring[i * 2], ring[i * 2 + 1], h, 0, 0, 1, 0, 0, 0);
        for (let i = 0; i < k; i++) idx[ni++] = first + tri[i];

        // Sur les grands toits plats : une cage d'escalier ; au sommet des tours : un dernier étage en retrait
        if (lod && rect && short >= 9 && h >= 6 && (type === 1 || type === 2 || type === 3 || type === 5)) {
          const cx = (ring[0] + ring[4]) / 2, cy = (ring[1] + ring[5]) / 2, long = Math.max(e0, e1);
          const lx = e0 >= e1 ? (ring[2] - ring[0]) / e0 : (ring[4] - ring[2]) / e1, ly = e0 >= e1 ? (ring[3] - ring[1]) / e0 : (ring[5] - ring[3]) / e1;
          if (type === 3) box(cx, cy, lx, ly, long * .34, short * .34, h, h + 4.6, wall, roof, 2, K.cell, K.floor);
          else {
            const k1 = (r2 - .5) * .5 * long, k2 = (r1 - .5) * .3 * short;
            box(cx + lx * k1 - ly * k2, cy + ly * k1 + lx * k2, lx, ly, 1.9, 1.5, h, h + 2.4, wall, roof, 3, 3, 3);
          }
        }
      }
    });
    chunks.push({ v0: base, i0, count: ni - i0 });
    return { vtx: new Uint8Array(buffer, 0, nv * 24), idx: idx.subarray(0, ni), chunks, bytes: nv * 24 + ni * 2 };
  };

  /* ======================================================================
     4. LE RESTE DU CARRÉ : petites rues, arbres, lampadaires
     ====================================================================== */
  const SPACING = [44, 44, 46, 50, 56, 78];        // un lampadaire tous les … mètres, selon l'importance de la route
  const HALF = M.HALF = [6.4, 5.6, 5, 4.2, 3.6, 2.9, 1.9, 1, 1.7];   // demi-largeur des routes, en mètres

  M.extras = function (gx, gy) {
    const I = G.info;
    if (!I) return null;
    const bx = I.x0 + gx * BLOCK, by = I.y0 + gy * BLOCK;
    const t = G.tileAt(bx + 1, by + 1);
    if (!t) return G.emptyAt(bx + 1, by + 1) ? false : null;
    const b = (gy & 7) * 8 + (gx & 7);

    // Une grille de cases de 4 m : lesquelles sont prises par un bâtiment ou une route ?
    const N = 128, C = BLOCK / N, used = new Uint8Array(N * N);
    const mark = (x, y, r) => {
      const c0 = Math.max(0, Math.floor((x - r - bx) / C)), c1 = Math.min(N - 1, Math.floor((x + r - bx) / C));
      const r0 = Math.max(0, Math.floor((y - r - by) / C)), r1 = Math.min(N - 1, Math.floor((y + r - by) / C));
      for (let r2 = r0; r2 <= r1; r2++) for (let c = c0; c <= c1; c++) used[r2 * N + c] = 1;
    };
    const markLine = (p, n, half) => {
      for (let i = 1; i < n; i++) {
        const x0 = p[i * 2 - 2], y0 = p[i * 2 - 1], dx = p[i * 2] - x0, dy = p[i * 2 + 1] - y0, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
        for (let s = 0; s <= steps; s++) mark(x0 + dx * s / steps, y0 + dy * s / steps, half);
      }
    };

    let buildings = 0;
    G.eachBuilding(t, b, (p, n) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); y0 = Math.min(y0, p[i * 2 + 1]); y1 = Math.max(y1, p[i * 2 + 1]); }
      const c0 = Math.max(0, Math.floor((x0 - 1 - bx) / C)), c1 = Math.min(N - 1, Math.floor((x1 + 1 - bx) / C));
      const r0 = Math.max(0, Math.floor((y0 - 1 - by) / C)), r1 = Math.min(N - 1, Math.floor((y1 + 1 - by) / C));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) used[r * N + c] = 1;
      buildings++;
    });

    // Les petites rues du carré, et les lampadaires des rues de quartier
    const roads = new Buf(4096), lamps = new Buf(512);
    const lamp = (x, y) => { if (lamps.n < 160 * 24) for (let k = 0; k < 6; k++) lamps.push(x, y, [-1, 1, 1, -1, 1, -1][k], [-1, -1, 1, -1, 1, 1][k]); };
    const walkLamps = (p, n, c) => {                 // des lampadaires à intervalles réguliers, d'un côté puis de l'autre
      const gap = SPACING[c] || 78, off = HALF[c] + 1.4;
      let d = gap * .5, k = 0;
      for (let i = 1; i < n; i++) {
        const x0 = p[i * 2 - 2], y0 = p[i * 2 - 1], dx = p[i * 2] - x0, dy = p[i * 2 + 1] - y0, l = Math.hypot(dx, dy);
        if (l < .01) continue;
        while (d <= l) {
          const side = c <= 1 ? -1 : (k % 2 ? 1 : -1), x = x0 + dx * d / l - dy / l * off * side, y = y0 + dy * d / l + dx / l * off * side;
          if (x >= bx && x < bx + BLOCK && y >= by && y < by + BLOCK) lamp(x, y);
          d += gap; k++;
        }
        d -= l;
      }
    };
    G.eachRoad(t, b, (c, p, n) => {
      strip(roads, p, n, c);
      markLine(p, n, HALF[c] + .5);
      if (c === 5) walkLamps(p, n, 5);
    });
    // Les rues des carrés voisins dépassent parfois chez nous : on les compte aussi comme « prises »
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue;
      const nt = G.tiles[((gx + ox) >> 3) + '_' + ((gy + oy) >> 3)];
      if (nt && gx + ox >= 0 && gy + oy >= 0) G.eachRoad(nt, ((gy + oy) & 7) * 8 + ((gx + ox) & 7), (c, p, n) => markLine(p, n, HALF[c] + .5));
    }
    G.roadsNear(bx + 1, by + 1).forEach(i => {
      const r = G.roads[i];
      markLine(r.pts, r.pts.length / 2, HALF[r.c] + 1);
      if (!r.tunnel) walkLamps(r.pts, r.pts.length / 2, r.c);
    });

    // Les arbres : serrés dans les espaces verts, quelques-uns entre les maisons, des cocotiers sur le sable
    const trees = new Buf(2048), STEP = 13;
    let count = 0;
    for (let j = 0; j < BLOCK / STEP && count < 460; j++) for (let i = 0; i < BLOCK / STEP && count < 460; i++) {
      const kx = Math.round(bx / STEP) + i, ky = Math.round(by / STEP) + j, h1 = hash(kx, ky), h2 = hash(ky + 3, kx - 9), h3 = hash(kx + 17, ky + 5);
      const x = bx + (i + .15 + h1 * .7) * STEP, y = by + (j + .15 + h2 * .7) * STEP;
      if (x < bx + 3 || y < by + 3 || x > bx + BLOCK - 3 || y > by + BLOCK - 3) continue;
      if (used[Math.floor((y - by) / C) * N + Math.floor((x - bx) / C)]) continue;
      const cover = G.coverAt(x, y);
      if (cover === 1) continue;
      const chance = cover === 2 ? .62 : cover === 3 ? .07 : buildings < 12 ? .3 : .1;
      if (h3 > chance) continue;
      const palm = cover === 3 || hash(kx - 4, ky + 8) < .16;
      const r = palm ? 2.3 + h1 * 1.1 : 2.3 + h2 * 2.6, z = palm ? 6.5 + h2 * 3.5 : r * .85 + 2 + h1 * 1.4;
      const s = (palm ? 1 : 0) + h3 / (chance + .0001) * .98;
      for (let k = 0; k < 6; k++) trees.push(x, y, z, r, [-1, 1, 1, -1, 1, -1][k], [-1, -1, 1, -1, 1, 1][k], s);
      count++;
    }
    return { roads: roads.done(), roadCount: roads.n / 6, trees: trees.done(), treeCount: trees.n / 7, lamps: lamps.done(), lampCount: lamps.n / 4 };
  };

  /* ======================================================================
     5. LES VÉHICULES
     Chaque sommet : position x, y, z, direction de la face (3 nombres), puis
     le numéro de la peinture : 0 carrosserie, 1 couleur de la ligne, 2 vitres,
     3 pneus et pare-chocs, 4 phares, 5 feux arrière.
     L'avant du véhicule pointe vers les x positifs.
     ====================================================================== */
  function Model() { this.b = new Buf(4096); }
  Model.prototype.quad = function (a, b, c, d, slot) {
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    [a, b, c, a, c, d].forEach(p => this.b.push(p[0], p[1], p[2], nx, ny, nz, slot));
  };
  Model.prototype.box = function (x0, x1, y0, y1, z0, z1, slot, top) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], top == null ? slot : top);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], slot);
    this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], slot);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], slot);
    this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], slot);
  };
  /* Une cabine : plus étroite et plus courte en haut qu'en bas */
  Model.prototype.cabin = function (xb0, xb1, xt0, xt1, yb, yt, z0, z1, slotSide, slotFront, slotTop) {
    this.quad([xt0, -yt, z1], [xt1, -yt, z1], [xt1, yt, z1], [xt0, yt, z1], slotTop);
    this.quad([xb1, -yb, z0], [xb1, yb, z0], [xt1, yt, z1], [xt1, -yt, z1], slotFront);
    this.quad([xb0, yb, z0], [xb0, -yb, z0], [xt0, -yt, z1], [xt0, yt, z1], slotFront);
    this.quad([xb0, -yb, z0], [xb1, -yb, z0], [xt1, -yt, z1], [xt0, -yt, z1], slotSide);
    this.quad([xb1, yb, z0], [xb0, yb, z0], [xt0, yt, z1], [xt1, yt, z1], slotSide);
  };
  const models = {};
  M.vehicle = function (name) {
    if (models[name]) return models[name];
    const m = new Model();
    if (name === 'van') {                           // le minicar : 6 m de long, 2,1 m de large
      m.box(-3, 3, -1.05, 1.05, .34, 1.22, 0);                               // le bas de caisse
      m.box(-3.03, 3.03, -1.07, 1.07, .98, 1.2, 1);                          // la bande à la couleur de la ligne
      m.box(-3.05, 3.05, -1, 1, .3, .52, 3);                                 // les pare-chocs
      m.cabin(-3, 2.98, -3, 2.42, 1.05, 1.03, 1.22, 2.46, 0, 0, 0);          // le haut de caisse
      m.cabin(-2.74, 2.9, -2.74, 2.5, 1.065, 1.05, 1.42, 2.1, 2, 0, 0);      // les vitres des côtés
      m.quad([2.985, -.93, 1.4], [2.985, .93, 1.4], [2.52, .92, 2.3], [2.52, -.92, 2.3], 2);   // le pare-brise
      m.quad([-3.01, .82, 1.5], [-3.01, -.82, 1.5], [-3.01, -.82, 2.12], [-3.01, .82, 2.12], 2);   // la vitre arrière
      m.quad([-2.55, -.7, 2.475], [1.95, -.7, 2.475], [1.95, .7, 2.475], [-2.55, .7, 2.475], 1);   // le toit à la couleur de la ligne
      [[-1.95, -1], [-1.95, 1], [1.9, -1], [1.9, 1]].forEach(w => m.box(w[0] - .38, w[0] + .38, w[1] - .13, w[1] + .13, 0, .76, 3));
      [-.72, .72].forEach(y => {
        m.quad([3.06, y - .22, .62], [3.06, y + .22, .62], [3.06, y + .22, .9], [3.06, y - .22, .9], 4);
        m.quad([-3.06, y + .2, .7], [-3.06, y - .2, .7], [-3.06, y - .2, 1], [-3.06, y + .2, 1], 5);
      });
    } else {                                        // une voiture : 4,2 m de long
      m.box(-2.1, 2.1, -.87, .87, .26, .82, 0);
      m.box(-2.13, 2.13, -.82, .82, .22, .42, 3);
      m.cabin(-1.5, .95, -1.1, .4, .84, .72, .82, 1.4, 2, 2, 0);
      [[-1.3, -.82], [-1.3, .82], [1.3, -.82], [1.3, .82]].forEach(w => m.box(w[0] - .33, w[0] + .33, w[1] - .11, w[1] + .11, 0, .66, 3));
      [-.55, .55].forEach(y => {
        m.quad([2.11, y - .2, .52], [2.11, y + .2, .52], [2.11, y + .2, .72], [2.11, y - .2, .72], 4);
        m.quad([-2.11, y + .2, .56], [-2.11, y - .2, .56], [-2.11, y - .2, .74], [-2.11, y + .2, .74], 5);
      });
    }
    return (models[name] = { data: m.b.done(), count: m.b.n / 7 });
  };
})();
