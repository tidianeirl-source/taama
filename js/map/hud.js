/* ==========================================================================
   CE QUI S'ÉCRIT PAR-DESSUS LA CARTE
   App.hud.draw()   les noms de quartiers et de rues, les lieux (restaurants,
                    stations-service, pharmacies…), les points relais, les
                    universités, ma position et la pastille des minicars.
                    Tout est dessiné à plat, donc toujours lisible.
   App.plan.draw()  la carte vue du dessus, sans relief. Elle sert pour les
                    petites cartes fixes, et de secours sur un appareil qui ne
                    sait pas dessiner en 3D.
   Les deux écrivent dans un <canvas> ordinaire (2D).
   ========================================================================== */

(function () {
  const G = App.geo, U = App.util;
  const FONT = '"Inter", system-ui, "Segoe UI", Roboto, sans-serif';
  const CAP = 'M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5zM6.5 11.5V16c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4.5';

  /* Les lieux : couleur, importance (les plus importants sont placés d'abord) et pictogramme */
  const POI = {
    t: { c: '#2F6BFF', n: 9, d: 'M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v10.5h-15V6A1.5 1.5 0 0 1 6 4.5zM4.5 11h15M8 19.5v-3M16 19.5v-3' },
    f: { c: '#4A6384', n: 8, d: 'M5.5 20.5v-15A1.5 1.5 0 0 1 7 4h5.5A1.5 1.5 0 0 1 14 5.5v15M4 20.5h11.5M8 7.5h3.5V11H8zM14 12.5h1.6a1.4 1.4 0 0 1 1.4 1.4v3a1.5 1.5 0 0 0 3 0V9.2l-2.8-2.7' },
    h: { c: '#E5484D', n: 7, d: 'M8 5.5v13M16 5.5v13M8 12h8' },
    e: { c: '#8667D8', n: 6, d: CAP },
    s: { c: '#3D8BDB', n: 5, d: 'M3.5 5h2.2L8 15.5h9.6l1.9-7.3H7M9.4 19.3h.01M16.6 19.3h.01' },
    p: { c: '#23A26D', n: 5, d: 'M12 5.5v13M5.5 12h13', w: 3.6 },
    b: { c: '#6C7A99', n: 3, d: 'M4 9.5l8-5 8 5M4 9.5h16M6.5 12v6M10.2 12v6M13.8 12v6M17.5 12v6M4 20h16' },
    o: { c: '#D26AA6', n: 3, d: 'M4 19V6M4 15.5h16V19M20 15.5v-2.3a3 3 0 0 0-3-3h-5.5v5.3M7.6 12.2h.01' },
    r: { c: '#F08A3C', n: 4, d: 'M7 3.5v5.2a2.2 2.2 0 0 0 4.4 0V3.5M9.2 10.9v9.6M9.2 3.5v4.6M16.8 20.5v-17c-2 1.6-2.6 4.6-2.2 8.2h2.2' },
    w: { c: '#8A90A0', n: 2, d: 'M6.5 20v-7.5a5.5 5.5 0 0 1 11 0V20M4.5 20h15M12 7V3.5' }
  };
  Object.keys(POI).forEach(k => { POI[k].path = new Path2D(POI[k].d); });
  const CAP_PATH = new Path2D(CAP);
  const BRIEF_PATH = new Path2D('M4 8.5h16v10.5H4zM9 8.5V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5v2M4 13.2h16');   // la mallette des zones de travail
  const WATERS = [{ name: 'Lagune Ébrié', at: G.toXY(5.2985, -4.062) }, { name: 'Golfe de Guinée', at: G.toXY(5.185, -3.93) }];

  const widths = new Map();
  function width(ctx, font, str) {
    const k = font + '|' + str;
    let w = widths.get(k);
    if (w == null) { ctx.font = font; w = ctx.measureText(str).width; if (widths.size > 5000) widths.clear(); widths.set(k, w); }
    return w;
  }
  function write(ctx, str, x, y, font, color, halo, align) {
    ctx.font = font; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = 3.2; ctx.strokeStyle = halo; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  const spaced = s => s.toUpperCase().split('').join(' ');
  const shade = (hex, k) => { const c = App.glx.rgb(hex); return App.glx.css(k < 0 ? [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)] : [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k]); };

  const taken = [], p = [0, 0, 0], q = [0, 0, 0];
  const free = (x0, y0, x1, y1) => { for (let i = 0; i < taken.length; i += 4) if (x0 < taken[i + 2] && x1 > taken[i] && y0 < taken[i + 3] && y1 > taken[i + 1]) return false; return true; };
  const take = (x0, y0, x1, y1) => { taken.push(x0, y0, x1, y1); };

  App.hud = {
    /* S : { pal, markers, vans, picks, static, flat, pois, names, now, controls, top, bottom }
       « controls » : jusqu'où descendent les boutons de la carte, à droite (0 : pas de boutons). On n'écrit pas dessous.
       « top » : la hauteur prise en haut de l'écran par l'heure et les boutons ; on n'y pose pas d'étiquette.
       « bottom » : la hauteur cachée en bas de l'écran par la fiche d'info ; pas de nom là non plus. */
    draw(ctx, dpr, cam, S) {
      const pal = S.pal, W = cam.W, H = cam.H, z = cam.zoom, L = App.logic, picks = S.picks;
      const hazy = cam.D * (cam.fog[0] + (cam.fog[1] - cam.fog[0]) * .55);       // au-delà, la brume cache tout : inutile d'écrire
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      taken.length = 0; picks.length = 0;

      const topBar = S.top || 0, side = S.controls || 0;
      // Les boutons cachent la carte : on réserve leur place, aucun nom ne s'écrira dessous
      if (topBar) take(0, 0, W, topBar);
      if (side) take(W - 66, 0, W, side);
      if (S.bottom) take(0, H - S.bottom, W, H);
      /* Le nom d'un point relais ou d'une université s'écrit dans une pastille.
         « tag » choisit sa place et la réserve ; « pill » la dessine plus tard, par-dessus le reste. */
      const tags = [];                                  // les pastilles déjà placées
      const tag = (text, x, y, size, icon, ifFree) => {
        const font = '600 ' + (size || 11.5) + 'px ' + FONT, w = width(ctx, font, text) + 16 + (icon ? 18 : 0), h = (size || 11.5) + 10;
        if (y - h < topBar) return null;              // elle passerait sous les boutons du haut : on ne l'écrit pas
        // La pastille reste entière, même au bord de l'écran, et ne passe pas sous les boutons de la carte (à droite)
        x = Math.max(w / 2 + 6, Math.min(W - w / 2 - (y - h < side ? 66 : 6), x));
        // Un lieu secondaire ne s'écrit que s'il reste de la place : il ne recouvre jamais un lieu important
        if (ifFree && tags.some(t => x - w / 2 - 4 < t.x + t.w / 2 && x + w / 2 + 4 > t.x - t.w / 2 && y - h - 4 < t.y && y + 4 > t.y - t.h)) return null;
        take(x - w / 2 - 3, y - h - 3, x + w / 2 + 3, y + 3);
        const made = { text, font, x, y, w, h, icon };
        tags.push(made);
        return made;
      };
      const pill = (t, bg, fg) => {
        if (!t) return;
        const x = t.x, y = t.y, w = t.w, h = t.h;
        ctx.shadowColor = 'rgba(10,20,50,.24)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
        ctx.fillStyle = bg; rr(ctx, x - w / 2, y - h, w, h, h / 2); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        if (t.icon) { ctx.save(); ctx.translate(x - w / 2 + 7, y - h + (h - 14) / 2); ctx.scale(.6, .6); ctx.strokeStyle = fg; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(t.icon === true ? CAP_PATH : t.icon); ctx.restore(); }
        ctx.font = t.font; ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t.text, x - w / 2 + 8 + (t.icon ? 18 : 0), y - h / 2 + .5);
      };

      /* --- 1. On repère d'abord les marqueurs et les minicars : rien ne doit s'écrire dessus --- */
      const vans = S.vans, pins = [], lift = S.static || S.flat ? 0 : 1;
      vans.forEach(v => {
        const s = v.s || 1;
        v.on = cam.project(v.x, v.y, 0, p) && p[0] > -60 && p[0] < W + 60 && p[1] > -60 && p[1] < H + 90;
        v.sx = p[0]; v.sy = p[1];
        cam.project(v.x, v.y, S.flat ? 0 : 2.7 * s, q);
        v.top = Math.min(q[1], v.sy - (S.flat ? 12 : 0));
        if (v.on) take(v.sx - 24, v.top - 30, v.sx + 24, v.sy + 12);
      });
      const rank = m => (m.type === 'me' ? 0 : m.o.active ? 1 : m.o.soft ? 4 : m.o.minor ? 3 : 2);
      Object.keys(S.markers).sort((a, b) => rank(S.markers[a]) - rank(S.markers[b])).forEach(key => {
        const m = S.markers[key];
        if (m.type === 'car' || !m.pos || !cam.project(m.pos[0], m.pos[1], 0, p)) return;
        if (p[0] < -70 || p[0] > W + 70 || p[1] < -40 || p[1] > H + 90 || p[2] > hazy) return;
        const o = { m, key, x: p[0], y: p[1] }, x = o.x, y = o.y;
        const quiet = !!(m.o.soft || m.o.minor);      // un lieu atténué : plus petit, plus pâle, et seulement s'il reste de la place
        if (m.type === 'relay') {
          const act = !!m.o.active, soft = !!m.o.soft;
          o.r = act ? 10 : soft ? 5 : m.o.strong ? 8.5 : 7.5; o.up = lift * (act ? 22 : soft ? 9 : 16);
          const busy = vans.some(v => v.on && Math.abs(v.sx - x) < 64 && Math.abs(v.sy - y) < 52);   // un minicar est garé ici : le nom passe dessous
          if (m.o.label && (act || m.o.strong || (soft ? z > .03 : z > .012))) o.tag = tag(m.o.label, x, busy ? y + 34 : y - o.up - o.r - 6, soft ? 10.5 : m.o.strong ? 12 : 0, false, soft);
          if (!o.tag && soft && m.o.label && z > .03) o.tag = tag(m.o.label, x, y + 26, 10.5, false, true);   // pas de place au-dessus : on essaie dessous
          take(x - o.r - 4, y - o.up - o.r - 4, x + o.r + 4, y + 6);
        } else if (m.type === 'univ') {
          const icon = m.o.zone ? BRIEF_PATH : true;
          if (quiet) {
            // Son point tomberait sur un lieu important : on ne le dessine pas
            if (tags.some(t => x > t.x - t.w / 2 - 5 && x < t.x + t.w / 2 + 5 && y > t.y - t.h - 5 && y < t.y + 5)) { o.hide = true; pins.push(o); return; }
            o.top = y - lift * 14 - 2;
            o.tag = z > (m.o.soft ? .03 : .018) ? tag(m.o.label || '', x, o.top, 10.5, icon, true) : null;
            take(x - 6, y - 6, x + 6, y + 6);
          } else {
            take(x - 16, y - 44, x + 16, y + 8);
            o.top = y - lift * 30 - 2;
            vans.forEach(v => { if (v.on && Math.abs(v.sx - x) < 48 && Math.abs(v.sy - y) < 48) o.top = Math.min(o.top, v.top - 34); });
            o.tag = tag(m.o.label || '', x, o.top, 12, icon);
          }
        } else take(x - 16, y - 44, x + 16, y + 8);
        pins.push(o);
      });

      /* --- 2. Les noms de lieux --- */
      if (G.ready && S.names !== false) {
        const halo = pal.land;
        WATERS.forEach(w => {
          if (z > 1.1 || !cam.project(w.at[0], w.at[1], 0, p) || p[2] > hazy || p[0] < 30 || p[0] > W - 30 || p[1] < 30 || p[1] > H - 20) return;
          const font = 'italic 500 12.5px ' + FONT, tw = width(ctx, font, w.name) / 2 + 4;
          if (!free(p[0] - tw, p[1] - 9, p[0] + tw, p[1] + 9)) return;
          take(p[0] - tw, p[1] - 9, p[0] + tw, p[1] + 9);
          write(ctx, w.name, p[0], p[1], font, pal.dark ? pal.label : '#FFFFFF');
        });
        // Chaque nom a sa plage de zoom : la ville de très loin, les communes ensuite, les quartiers de près
        let shown = 0;
        for (let i = 0; i < G.places.length && shown < 40; i++) {
          const pl = G.places[i], r = pl.rank;
          if (r === 0 ? z >= .05 : r === 1 ? z >= .32 : r === 1.5 ? (z < .03 || z >= 1.1) : (z < (r === 2 ? .075 : .14) || z >= 3)) continue;
          if (!cam.project(pl.x, pl.y, 0, p) || p[2] > hazy || p[0] < 8 || p[0] > W - 8 || p[1] < 40 || p[1] > H - 10) continue;
          const font = (r === 0 ? '700 15px ' : r === 1 ? '700 11px ' : r === 1.5 ? '700 10.5px ' : r === 2 ? '600 11px ' : '500 10.5px ') + FONT;
          const str = r === 1 || r === 1.5 ? spaced(pl.name) : pl.name, tw = width(ctx, font, str) / 2 + 5;
          p[0] = Math.max(tw + 4, Math.min(W - tw - 4, p[0]));                   // un nom au bord de l'écran s'écrit quand même en entier
          // La ville et les communes cherchent une place libre juste au-dessus ou au-dessous si la leur est prise
          const tries = r <= 1 ? [0, -20, 20, -40, 40] : [0];
          for (let k = 0; k < tries.length; k++) {
            const y = p[1] + tries[k];
            if (y < 40 || y > H - 10 || !free(p[0] - tw, y - 9, p[0] + tw, y + 9)) continue;
            take(p[0] - tw, y - 9, p[0] + tw, y + 9);
            write(ctx, str, p[0], y, font, r === 0 ? pal.ink : pal.label, halo);
            shown++;
            break;
          }
        }
      }

      /* --- 3. Les lieux : restaurants, stations-service, pharmacies… --- */
      if (G.poiCells && S.pois && z >= 1.25) {
        cam.ground(W / 2, H * .45, q);
        const list = G.poisNear(q[0], q[1], Math.min(650, .7 * Math.max(W, H) / z)), cand = [];
        for (let i = 0; i < list.length; i++) {
          const o = list[i], k = POI[o[0]];
          if (!k || (S.view === 'work' && o[0] === 'e') || !cam.project(o[1], o[2], 0, p) || p[2] > hazy * .8 || p[0] < 14 || p[0] > W - 14 || p[1] < 50 || p[1] > H - 10) continue;
          cand.push({ o, k, x: p[0], y: p[1] - 9, order: k.n + (o[3] ? 1 : 0) });
        }
        cand.sort((a, b) => b.order - a.order || a.o[1] - b.o[1]);
        let shown = 0;
        for (let i = 0; i < cand.length && shown < 26; i++) {
          const c = cand[i], x = c.x, y = c.y, r = 8.5;
          if (!free(x - r - 2, y - r - 2, x + r + 2, y + r + 2)) continue;
          take(x - r - 2, y - r - 2, x + r + 2, y + r + 2);
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c.k.c; ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = pal.dark ? 'rgba(255,255,255,.3)' : '#FFFFFF'; ctx.stroke();
          ctx.save(); ctx.translate(x - 5.4, y - 5.4); ctx.scale(.45, .45);
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = c.k.w || 2.3; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(c.k.path); ctx.restore();
          shown++;
          let name = c.o[3];
          if (!name) continue;
          if (name.length > 24) name = name.slice(0, 22) + '…';
          const font = '600 10.5px ' + FONT, tw = width(ctx, font, name), ink = shade(c.k.c, pal.dark ? .45 : -.3);
          // Le nom s'écrit à droite du pictogramme ; s'il n'y tient pas (bord de l'écran, boutons, autre nom), à gauche
          const x0 = x + r + 3, x1 = x - r - 7 - tw;
          if (x0 + tw + 4 <= W - 4 && free(x0, y - 7, x0 + tw + 4, y + 7)) {
            take(x0, y - 7, x0 + tw + 4, y + 7);
            write(ctx, name, x + r + 4, y + .5, font, ink, pal.land, 'left');
          } else if (x1 >= 4 && free(x1, y - 7, x1 + tw + 4, y + 7)) {
            take(x1, y - 7, x1 + tw + 4, y + 7);
            write(ctx, name, x - r - 4, y + .5, font, ink, pal.land, 'right');
          }
        }
      }

      /* --- 4. Les noms des rues, écrits dans le sens de la rue --- */
      if (G.ready && !S.static && z >= .5) {
        cam.ground(W / 2, H * .45, q);
        const R = Math.min(1500, .75 * Math.max(W, H) / z), font = '600 10.5px ' + FONT;
        for (let cy = Math.floor((q[1] - R) / 1024); cy <= Math.floor((q[1] + R) / 1024); cy++) for (let cx = Math.floor((q[0] - R) / 1024); cx <= Math.floor((q[0] + R) / 1024); cx++) {
          const list = G.roadLabels[cx + ',' + cy];
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const l = list[i];
            if ((l.c === 4 && z < 1.2) || (l.c === 3 && z < .85)) continue;
            if (!cam.project(l.x, l.y, 0, p) || p[2] > hazy * .8 || p[0] < 20 || p[0] > W - 20 || p[1] < 50 || p[1] > H - 10) continue;
            const x = p[0], y = p[1], tw = width(ctx, font, l.name);
            if (l.len * cam.focal / p[2] < tw * 1.15 || !cam.project(l.x + l.dx * 30, l.y + l.dy * 30, 0, p)) continue;
            let a = Math.atan2(p[1] - y, p[0] - x);
            if (Math.cos(a) < 0) a += Math.PI;
            const hx = (Math.abs(Math.cos(a)) * tw + Math.abs(Math.sin(a)) * 12) / 2 + 2, hy = (Math.abs(Math.sin(a)) * tw + Math.abs(Math.cos(a)) * 12) / 2 + 2;
            if (!free(x - hx, y - hy, x + hx, y + hy)) continue;
            take(x - hx, y - hy, x + hx, y + hy);
            ctx.save(); ctx.translate(x, y); ctx.rotate(a);
            write(ctx, l.name, 0, 0, font, pal.label, pal.road);
            ctx.restore();
          }
        }
      }

      /* --- 5. Les marqueurs : ma position, les points relais, les universités --- */
      const pulse = (S.now % 2200) / 2200;
      pins.forEach(o => {
        if (o.m.type !== 'me') return;
        ctx.globalAlpha = .28 * (1 - pulse); ctx.fillStyle = pal.info;
        ctx.beginPath(); ctx.arc(o.x, o.y, 8 * (1 + pulse * 2.6), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(o.x, o.y, 7.5, 0, 7); ctx.fillStyle = pal.info; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      });
      pins.forEach(o => {
        const m = o.m, x = o.x, y = o.y;
        if (m.type === 'relay') {
          const act = !!m.o.active, r = o.r, up = o.up, soft = !!m.o.soft;
          if (soft) ctx.globalAlpha = .62;
          if (up) {
            ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y, 5, 2.6, 0, 0, 7); ctx.fill();
            ctx.strokeStyle = pal.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - up); ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(x, y - up, r, 0, 7); ctx.fillStyle = act ? pal.ink : pal.bg; ctx.fill();
          ctx.lineWidth = 2.4; ctx.strokeStyle = act ? pal.bg : pal.ink; ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y - up, r * .42, 0, 7); ctx.fillStyle = act ? pal.accent : pal.ink; ctx.fill();
          ctx.globalAlpha = soft ? .86 : 1;
          pill(o.tag, act || m.o.strong ? pal.ink : pal.pill, act || m.o.strong ? pal.bg : pal.pillInk);
          ctx.globalAlpha = 1;
          picks.push({ x, y: y - up, r: 22, what: { type: 'relay', id: o.key } });
        } else if (m.type === 'univ') {
          const top = o.top;
          if (o.hide) return;
          if (m.o.soft || m.o.minor) {
            // Atténué : un petit point, et son nom dans une pastille claire s'il y a la place
            ctx.globalAlpha = m.o.soft ? .6 : .9;
            if (o.tag) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top); ctx.stroke(); }
            ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fillStyle = pal.bg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = pal.ink; ctx.stroke();
            pill(o.tag, pal.pill, pal.pillInk);
            ctx.globalAlpha = 1;
            picks.push({ x, y: o.tag ? top - 9 : y, r: 20, what: { type: 'univ', id: o.key } });
            return;
          }
          ctx.strokeStyle = pal.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top); ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fillStyle = pal.ink; ctx.fill();
          pill(o.tag, pal.ink, pal.bg);
          picks.push({ x, y: top - 10, r: 24, what: { type: 'univ', id: o.key } });
        }
      });

      /* --- 6. Les minicars : dessinés à plat sur la carte fixe, et toujours leur pastille de ligne --- */
      vans.forEach(v => {
        if (!v.on) return;
        if (S.flat) {
          cam.project(v.x + Math.cos(v.a) * 20, v.y + Math.sin(v.a) * 20, 0, p);
          const len = Math.max(24, 6 * z * (v.s || 1)), wid = len * .42;
          ctx.save(); ctx.translate(v.sx, v.sy); ctx.rotate(Math.atan2(p[1] - v.sy, p[0] - v.sx));
          ctx.shadowColor = 'rgba(10,20,50,.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
          ctx.fillStyle = '#FFFFFF'; rr(ctx, -len / 2, -wid / 2, len, wid, wid * .28); ctx.fill();
          ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
          ctx.fillStyle = v.css; rr(ctx, -len * .34, -wid * .3, len * .5, wid * .6, 2); ctx.fill();
          ctx.fillStyle = '#2B3550'; rr(ctx, len * .22, -wid * .38, len * .14, wid * .76, 2); ctx.fill();
          ctx.restore();
        }
        picks.push({ x: v.sx, y: (v.sy + v.top) / 2, r: 30, what: { type: 'car', line: v.line, own: !!v.own } });
        if (!v.line) return;
        const label = L.lineBadge(v.line), y = v.top - 8, font = '700 11.5px ' + FONT;
        const w = Math.max(26, width(ctx, font, label) + 12);
        ctx.shadowColor = 'rgba(10,20,50,.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
        ctx.fillStyle = v.css; rr(ctx, v.sx - w / 2, y - 20, w, 20, 7); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.beginPath(); ctx.moveTo(v.sx - 4, y - .5); ctx.lineTo(v.sx + 4, y - .5); ctx.lineTo(v.sx, y + 4.5); ctx.closePath(); ctx.fill();
        ctx.font = font; ctx.fillStyle = L.lineInk(v.line); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, v.sx, y - 9.5);
      });
    }
  };

  /* ==========================================================================
     LA CARTE À PLAT
     ========================================================================== */
  const HALF = App.mesh.HALF, MIN = [1.5, 1.3, 1.1, .8, .55, .3, .25, .2, .25];
  let paths = null, version = -1;
  const cells = new Map();
  function ringPath(rings) {
    const path = new Path2D();
    rings.forEach(r => { path.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) path.lineTo(r[i], r[i + 1]); path.closePath(); });
    return path;
  }
  function prepare() {
    if (!G.ready || version === G.baseVersion) return;
    paths = { water: ringPath(G.water.concat(G.ocean)), green: ringPath(G.green), sand: ringPath(G.sand), roads: [0, 1, 2, 3, 4].map(() => new Path2D()) };
    G.roads.forEach(r => {
      if (r.tunnel || r.c > 4) return;
      const path = paths.roads[r.c], a = r.pts;
      path.moveTo(a[0], a[1]);
      for (let i = 2; i < a.length; i += 2) path.lineTo(a[i], a[i + 1]);
    });
    version = G.baseVersion;
  }
  /* Les petites rues et les bâtiments d'un carré, vus du dessus (seulement en mode secours, de près) */
  function cell(gx, gy) {
    const key = gx + ',' + gy;
    if (cells.has(key)) return cells.get(key);
    const I = G.info, t = G.tileAt(I.x0 + gx * 512 + 1, I.y0 + gy * 512 + 1);
    if (!t) return null;
    const c = { roads: new Path2D(), buildings: new Path2D() }, b = (gy & 7) * 8 + (gx & 7);
    G.eachRoad(t, b, (k, a, n) => { c.roads.moveTo(a[0], a[1]); for (let i = 1; i < n; i++) c.roads.lineTo(a[i * 2], a[i * 2 + 1]); });
    G.eachBuilding(t, b, (a, n) => { c.buildings.moveTo(a[0], a[1]); for (let i = 1; i < n; i++) c.buildings.lineTo(a[i * 2], a[i * 2 + 1]); c.buildings.closePath(); });
    if (cells.size > 90) cells.delete(cells.keys().next().value);
    cells.set(key, c);
    return c;
  }

  App.plan = {
    /* S : { pal, routes: [{ pts, css, width, dots, edgeCss, alpha }], static } */
    draw(ctx, dpr, cam, S) {
      prepare();
      const pal = S.pal, W = cam.W, H = cam.H, z = cam.zoom, cb = Math.cos(cam.bearing), sb = Math.sin(cam.bearing);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = pal.land; ctx.fillRect(0, 0, W, H);
      if (!paths) return;
      const cx = W / 2 + cam.ox, cy = H / 2 + cam.oy;
      ctx.setTransform(dpr * z * cb, dpr * z * sb, -dpr * z * sb, dpr * z * cb, dpr * (cx - z * (cb * cam.x - sb * cam.y)), dpr * (cy - z * (sb * cam.x + cb * cam.y)));
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.fillStyle = pal.park; ctx.fill(paths.green, 'nonzero');
      ctx.fillStyle = pal.sand; ctx.fill(paths.sand, 'nonzero');
      ctx.fillStyle = pal.water; ctx.fill(paths.water, 'nonzero');

      // De près (mode secours) : les petites rues et l'emprise des bâtiments
      const near = [];
      if (!S.static && z >= .9 && G.info) {
        const I = G.info, R = .75 * Math.max(W, H) / z;
        cam.ground(W / 2, H / 2, q);
        for (let gy = Math.floor((q[1] - R - I.y0) / 512); gy <= Math.floor((q[1] + R - I.y0) / 512); gy++) for (let gx = Math.floor((q[0] - R - I.x0) / 512); gx <= Math.floor((q[0] + R - I.x0) / 512); gx++) {
          if (gx < 0 || gy < 0 || near.length > 40) continue;
          const c = cell(gx, gy);
          if (c) near.push(c);
        }
        ctx.strokeStyle = pal.street; ctx.lineWidth = Math.max(5, 1.4 / z);
        near.forEach(c => ctx.stroke(c.roads));
      }
      const wide = c => Math.max(2 * HALF[c], 2 * MIN[c] / z);
      const seen = c => (c === 4 ? z >= .012 : c === 3 ? z >= .006 : true);
      ctx.strokeStyle = pal.roadEdge;
      for (let c = 4; c >= 0; c--) if (seen(c)) { ctx.lineWidth = wide(c) + Math.max(1.6, 2 / z); ctx.stroke(paths.roads[c]); }
      ctx.strokeStyle = pal.road;
      for (let c = 4; c >= 0; c--) if (seen(c)) { ctx.lineWidth = wide(c); ctx.stroke(paths.roads[c]); }
      if (near.length) {
        ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.roadEdge; ctx.lineWidth = Math.max(.6, 1 / z);
        near.forEach(c => { ctx.fill(c.buildings); ctx.stroke(c.buildings); });
      }

      // Les trajets
      S.routes.forEach(r => {
        if (!r.pts || r.pts.length < 2) return;
        ctx.beginPath();
        r.pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
        ctx.globalAlpha = r.alpha == null ? 1 : r.alpha;
        ctx.setLineDash(r.dots ? [.01, r.dots / z] : []);
        if (r.edgeCss) { ctx.strokeStyle = r.edgeCss; ctx.lineWidth = (r.width + 3.4) / z; ctx.stroke(); }
        ctx.strokeStyle = r.css; ctx.lineWidth = r.width / z; ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
})();
