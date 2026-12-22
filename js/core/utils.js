/* ==========================================================================
   PETITS OUTILS utilisés partout (texte, argent, heures, géométrie)
   ========================================================================== */

App.util = {
  /* Protège un texte saisi par l'utilisateur avant de l'afficher dans la page */
  esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  /* 15000 → « 15 000 F » */
  money(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' F';
  },

  /* « 06:30 » → 390 minutes, et l'inverse */
  toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; },
  fromMin(n) {
    n = ((Math.round(n) % 1440) + 1440) % 1440;
    return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  },
  /* 95 → « 1 h 35 » */
  duration(min) {
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : '');
  },

  clone(o) { return JSON.parse(JSON.stringify(o)); },
  clamp(v, a, b) { return Math.max(a, Math.min(b, v)); },
  byId(list, id) { return list.find(x => x.id === id); },
  round500(n) { return Math.round(n / 500) * 500; },

  /* Géométrie sur la carte : longueur d'un trajet et position à une fraction donnée */
  dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); },
  pathLength(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += App.util.dist(pts[i - 1], pts[i]); return d; },
  pointAt(pts, f) {
    const total = App.util.pathLength(pts);
    let target = App.util.clamp(f, 0, 1) * total;
    for (let i = 1; i < pts.length; i++) {
      const seg = App.util.dist(pts[i - 1], pts[i]);
      if (target <= seg || i === pts.length - 1) {
        const t = seg ? Math.min(1, target / seg) : 0;
        return {
          pos: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t],
          angle: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180 / Math.PI
        };
      }
      target -= seg;
    }
    return { pos: pts[0], angle: 0 };
  },
  /* Portion d'un trajet entre deux fractions (pour dessiner la partie déjà parcourue) */
  slicePath(pts, f) {
    const total = App.util.pathLength(pts);
    let target = App.util.clamp(f, 0, 1) * total;
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const seg = App.util.dist(pts[i - 1], pts[i]);
      if (target >= seg) { out.push(pts[i]); target -= seg; }
      else { out.push(App.util.pointAt([pts[i - 1], pts[i]], seg ? target / seg : 0).pos); break; }
    }
    return out;
  },
  /* Les derniers « metres » d'un trajet (le minicar arrive par la fin de la route) */
  tailPath(pts, metres) {
    const total = App.util.pathLength(pts);
    if (total <= metres) return pts;
    return App.util.slicePath(pts.slice().reverse(), metres / total).reverse();
  }
};
