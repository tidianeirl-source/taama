/* ==========================================================================
   LA CARTE
   App.Map(conteneur) affiche la vraie carte d'Abidjan et de Grand-Bassam, en
   relief : bâtiments, lagune, routes, arbres, et les minicars en direct.
   Elle renvoie des commandes :
     marker()   pose ou déplace un marqueur (point relais, université, moi, minicar)
     route()    trace un trajet
     fit()      cadre la vue sur une liste de points
     follow()   la caméra suit un minicar
     animate()  fait rouler le minicar le long d'un trajet
     view()     déplace la caméra (zoom, inclinaison, orientation)
   Toutes les positions sont en mètres : [vers l'est, vers le sud] à partir du
   point d'origine de la carte (voir js/map/geo.js).
   Le dessin lui-même est fait par les fichiers du dossier js/map :
     geo.js les données · mesh.js les formes · render.js la 3D · hud.js les étiquettes
   Dans la vraie application, on remplacera ce dossier par une vraie carte 3D
   (Mapbox, MapLibre…) en gardant les mêmes commandes.
   ========================================================================== */

(function () {
  const U = App.util, X = App.glx, G = App.geo;
  const DEG = Math.PI / 180;
  const ZMIN = .006, ZMAX = 4.5;                   // zoom : pixels par mètre
  const PITCH = 57 * DEG, BEARING = -18 * DEG;     // inclinaison et orientation de départ
  const FOLLOW = 1.9;                              // zoom quand la caméra suit un minicar
  const VAN_PX = 34;                               // à l'écran, un minicar ne fait jamais moins de 34 pixels de long
  const WHITE = [.97, .97, .98];
  const CAR_COLORS = [[.93, .94, .96], [.93, .94, .96], [.76, .78, .81], [.34, .36, .4], [.13, .14, .17], [.17, .23, .4], [.52, .13, .13], [.95, .43, .1], [.95, .43, .1], [.97, .78, .18]];

  const smooth = t => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease5 = t => t * t * t * (t * (t * 6 - 15) + 10);    // départ et arrivée en douceur
  const turnTo = (from, to) => { let d = (to - from) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

  /* Les couleurs des étiquettes et de la carte à plat, lues dans css/tokens.css (variables --map-…) */
  function readPalette(el, mode) {
    const cs = getComputedStyle(el), v = (name, def) => cs.getPropertyValue(name).trim() || def;
    return {
      land: v('--map-land', '#E7ECF6'), street: v('--map-street', '#F6F8FC'), road: v('--map-road', '#FFFFFF'), roadEdge: v('--map-road-edge', '#C9D3E5'),
      water: v('--map-water', '#4DA9F2'), park: v('--map-park', '#CDE9D5'), sand: v('--map-sand', '#F4EDDC'), label: v('--map-label', '#66738F'),
      pill: v('--map-pill', '#FFFFFF'), pillInk: v('--map-pill-ink', '#1B2336'), routeEdge: v('--map-route-edge', '#FFFFFF'),
      ink: v('--ink', '#000000'), bg: v('--bg', '#FFFFFF'), info: v('--info', '#276EF1'), accent: v('--accent', '#FFC72C'), ink3: v('--ink-3', '#999999'),
      dark: mode === 'dark'
    };
  }

  /* ---------- La 3D partagée ----------
     Préparer la ville en 3D demande du travail au téléphone. On ne le fait donc qu'une fois :
     toutes les cartes de l'application empruntent le même <canvas>, chacune à son tour, et la
     nouvelle carte repart de la vue de la précédente. Changer d'écran ne recharge rien. */
  let shared = null, no3d = false, losses = 0;     // shared : { canvas, scene, owner, view }
  function borrow(owner) {
    if (shared && shared.scene.lost) { shared = null; if (++losses > 2) no3d = true; }
    if (no3d) return null;
    if (!shared) {
      const canvas = document.createElement('canvas');
      canvas.className = 'map__canvas';
      canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Carte d’Abidjan et de Grand-Bassam');
      const scene = App.Scene(canvas);
      if (!scene) { no3d = true; return null; }    // pas de 3D sur cet appareil : les cartes seront à plat
      shared = { canvas, scene, owner: null, view: null };
    }
    if (shared.owner && shared.owner !== owner) shared.owner.release();
    shared.owner = owner;
    shared.scene.clearRoutes();
    return shared;
  }

  App.Map = function (container, opts) {
    opts = opts || {};
    G.load();
    const L = App.logic, isStatic = !!opts.static, bare = isStatic || !!opts.bare;      // bare : ni boutons ni gestes (écran d'ouverture)
    const cam = new X.Camera(), probe = new X.Camera();
    cam.x = 2330; cam.y = -4310; cam.zoom = 1.4; cam.bearing = isStatic ? 0 : BEARING; cam.pitch = isStatic ? 0 : PITCH;
    const sh = isStatic ? null : borrow({ release }), scene = sh ? sh.scene : null, flat = !scene;
    if (sh && sh.view) Object.assign(cam, sh.view);          // on repart de la vue de la carte précédente
    if (flat) cam.pitch = 0;

    const markers = {};       // clé → { type, pos, o }
    let view = 'all';         // qui regarde la carte : 'school' (étudiant), 'work' (employé), 'all' (les autres)
    const routes = {};        // clé → { pts, style, color, reveal }
    const picks = [];         // zones cliquables de la dernière image
    const turn = {};          // clé d'un minicar → l'angle affiché (il tourne en douceur)
    const live = {};          // ligne → où en est son minicar
    const net = {};           // ligne → trajet déjà envoyé au dessin
    const cars = [];          // la circulation
    const p3 = [0, 0, 0], g0 = [0, 0], g1 = [0, 0];
    let alive = true, frozen = false, last = null, dirty = true, anim = null, followKey = null, followPad = null, followZoom = FOLLOW, lastFit = null, topBar = 0, sideEnd = 0, covered = 0;
    let pal = null, palMode = '', lookName = '', lookFrom = '', lookT0 = 0, custom = null;
    let W = 0, H = 0, dpr = 1, raf = 0, lastFrame = 0, lastDraw = 0, speed = 0, lastPos = null, orbit = 0;
    const ownLine = () => (opts.lineId ? L.line(opts.lineId) : null);

    /* ---------- La page : un canvas pour la 3D, un autre par-dessus pour les étiquettes ---------- */
    container.classList.add('map');
    if (isStatic) container.classList.add('map--static');
    container.innerHTML = '<canvas class="map__canvas' + (scene ? ' map__hud" aria-hidden="true' : '" role="img" aria-label="Carte d’Abidjan et de Grand-Bassam') + '"></canvas>' +
      (bare ? '' :
        '<div class="mapctl glass"><button type="button" data-mc="mode" aria-label="Passer en vue à plat ou en relief">2D</button>' +
        '<button type="button" data-mc="locate" aria-label="Recentrer la carte">' + App.icon('target', 20) + '</button>' +
        '<button type="button" data-mc="north" aria-label="Tourner la carte"><svg class="mapctl__needle" width="20" height="20" viewBox="0 0 24 24"><path d="M12 3l5 9H7z" fill="var(--danger)"/><path d="M12 21l-5-9h10z" fill="currentColor" opacity=".35"/></svg></button></div>' +
        '<div class="mapzoom glass" aria-hidden="true"><span>+</span><div class="mapzoom__track"><i class="mapzoom__knob"></i></div><span>−</span></div>');
    // En 3D : le canvas partagé dessous, et celui-ci par-dessus pour les étiquettes. Sinon, celui-ci porte toute la carte à plat.
    const ctx = container.querySelector('canvas').getContext('2d');
    if (scene) container.prepend(sh.canvas);
    const knob = container.querySelector('.mapzoom__knob'), needle = container.querySelector('.mapctl__needle'), modeBtn = container.querySelector('[data-mc="mode"]');
    if (flat && modeBtn) modeBtn.hidden = true;

    function resize() {
      W = container.clientWidth || 390; H = container.clientHeight || 600;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cam.W = W; cam.H = H;
      if (scene) scene.resize(W, H, dpr);
      ctx.canvas.width = Math.round(W * dpr); ctx.canvas.height = Math.round(H * dpr);
      // La place prise en haut de l'écran par l'heure et les boutons : la carte n'y pose pas d'étiquette
      const bar = isStatic || !container.parentNode ? null : container.parentNode.querySelector('.map-top, .welcome__skip');
      topBar = bar ? bar.offsetTop + bar.offsetHeight + 4 : 0;
      // … et, à droite, par les boutons de la carte (sur un petit téléphone, la réglette de zoom n'est pas affichée)
      sideEnd = 0;
      container.querySelectorAll('.mapctl, .mapzoom').forEach(el => { if (el.offsetHeight) sideEnd = Math.max(sideEnd, el.offsetTop + el.offsetHeight + 6); });
      dirty = true;
    }

    /* ---------- La caméra ---------- */
    function clampCam() {
      const b = G.bounds;
      cam.zoom = U.clamp(cam.zoom, ZMIN, ZMAX); cam.pitch = U.clamp(cam.pitch, 0, 80 * DEG);
      cam.x = U.clamp(cam.x, b.x0, b.x1); cam.y = U.clamp(cam.y, b.y0, b.y1);
    }
    /* Va en douceur vers une nouvelle vue. target : { x, y, zoom, bearing, pitch, ox, oy } (ce qu'on ne donne pas ne bouge pas) */
    function animTo(target, ms, ease) {
      const from = {}, to = {}, t0 = performance.now();
      Object.keys(target).forEach(k => { if (target[k] != null && k in cam) { from[k] = cam[k]; to[k] = target[k]; } });
      if (to.bearing != null) to.bearing = from.bearing + turnTo(from.bearing, to.bearing);       // on tourne par le plus court chemin
      if (flat) delete to.pitch;
      // Grand changement de zoom : en descendant, on se place vite au-dessus de l'endroit puis on plonge ; en remontant, l'inverse
      const dive = to.zoom != null ? Math.log(to.zoom / from.zoom) : 0, pw = 1 + Math.min(2.4, Math.abs(dive) * .6);
      anim = now => {
        const t = Math.min(1, (now - t0) / (ms || 700)), e = ease ? ease(t) : 1 - Math.pow(1 - t, 3);
        const ep = dive > 0 ? 1 - Math.pow(1 - e, pw) : Math.pow(e, pw);
        Object.keys(to).forEach(k => { cam[k] = k === 'zoom' ? from[k] * Math.pow(to[k] / from[k], e) : from[k] + (to[k] - from[k]) * (k === 'x' || k === 'y' ? ep : e); });
        if (t >= 1) anim = null;
      };
      dirty = true;
    }
    /* Trouve la vue qui montre tous les points dans la partie libre de l'écran */
    function fitView(points, pad, maxZoom, o) {
      const c = probe, availW = Math.max(60, W - pad.left - pad.right), availH = Math.max(60, H - pad.top - pad.bottom);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      points.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      c.W = W; c.H = H; c.bearing = o.bearing != null ? o.bearing : cam.bearing; c.pitch = flat ? 0 : o.pitch != null ? o.pitch : cam.pitch; c.ox = (pad.left - pad.right) / 2; c.oy = (pad.top - pad.bottom) / 2;
      c.x = (x0 + x1) / 2; c.y = (y0 + y1) / 2;
      c.zoom = U.clamp(Math.min(availW / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0)), ZMIN, maxZoom);
      for (let i = 0; i < 12; i++) {                 // on corrige la vue petit à petit jusqu'à ce que tout tienne
        c.update();
        let sx0 = 1e9, sy0 = 1e9, sx1 = -1e9, sy1 = -1e9;
        points.forEach(p => { c.project(p[0], p[1], 0, p3); sx0 = Math.min(sx0, p3[0]); sx1 = Math.max(sx1, p3[0]); sy0 = Math.min(sy0, p3[1]); sy1 = Math.max(sy1, p3[1]); });
        c.ground((sx0 + sx1) / 2, (sy0 + sy1) / 2, g0); c.ground(W / 2 + c.ox, H / 2 + c.oy, g1);
        c.x += g0[0] - g1[0]; c.y += g0[1] - g1[1];
        const k = Math.min(availW / Math.max(1, sx1 - sx0), availH / Math.max(1, sy1 - sy0));
        c.zoom = U.clamp(c.zoom * (1 + (k - 1) * .8), ZMIN, maxZoom);
      }
      return { x: c.x, y: c.y, zoom: c.zoom, ox: c.ox, oy: c.oy, bearing: c.bearing, pitch: c.pitch };
    }

    /* ---------- Les minicars ---------- */
    function van(key, x, y, target, line, own, dt, out) {
      const st = turn[key] || (turn[key] = { a: target });
      st.a += turnTo(st.a, target) * (1 - Math.exp(-dt * 9));
      cam.project(x, y, 0, p3);
      const hex = line ? L.lineColor(line) : pal.accent;
      out.push({
        key, x: x - Math.sin(st.a) * 1.6, y: y + Math.cos(st.a) * 1.6, a: st.a, line, own,     // il roule à droite
        s: Math.max(1, VAN_PX * Math.max(p3[2], 1) / (6 * cam.focal)), color: X.rgb(hex), css: hex, body: WHITE
      });
    }
    function collectVans(dt) {
      const out = [], own = ownLine();
      Object.keys(markers).forEach(key => {
        const m = markers[key];
        if (m.type === 'car') van(key, m.pos[0], m.pos[1], (m.o.angle || 0) * DEG, m.o.line ? L.line(m.o.line) : own, true, dt, out);
      });
      // Les minicars des autres lignes roulent en direct : un aller, puis un retour
      if (!isStatic && opts.traffic !== false) App.state.lines.forEach((l, i) => {
        if (l.status !== 'published' || !l.route || l.route.length < 2 || (own && l.id === own.id && markers.car)) return;
        const len = U.pathLength(l.route), st = live[l.id] || (live[l.id] = { s: ((i * .37 + .2) % 1) * len, dir: i % 2 ? -1 : 1 });
        st.s += st.dir * U.clamp(46 / cam.zoom, 13, 420) * dt;          // vus de loin, ils avancent plus vite pour rester vivants
        if (st.s >= len) { st.s = len; st.dir = -1; } else if (st.s <= 0) { st.s = 0; st.dir = 1; }
        const p = U.pointAt(l.route, st.s / len);
        van('live-' + l.id, p.pos[0], p.pos[1], (p.angle + (st.dir < 0 ? 180 : 0)) * DEG, l, false, dt, out);
      });
      return out;
    }

    /* ---------- La circulation : des voitures sur les grandes routes proches ---------- */
    function along(r, s, out) {                      // le point situé à « s » mètres du début d'une route
      const a = r.pts, n = a.length / 2;
      for (let i = 1; i < n; i++) {
        const dx = a[i * 2] - a[i * 2 - 2], dy = a[i * 2 + 1] - a[i * 2 - 1], l = Math.hypot(dx, dy);
        if (s <= l || i === n - 1) { const t = l ? Math.min(1, s / l) : 0; out.x = a[i * 2 - 2] + dx * t; out.y = a[i * 2 - 1] + dy * t; out.a = Math.atan2(dy, dx); return; }
        s -= l;
      }
    }
    function traffic(dt) {
      if (!scene || isStatic || opts.traffic === false || cam.zoom < .9 || !G.ready) { cars.length = 0; return cars; }
      cam.ground(W / 2, H * .5, g0);
      const near = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) G.roadsNear(g0[0] + dx * 512, g0[1] + dy * 512).forEach(i => { if (near.indexOf(i) < 0 && !G.roads[i].tunnel && G.roads[i].len > 60) near.push(i); });
      if (!near.length) { cars.length = 0; return cars; }
      while (cars.length < Math.min(44, near.length * 3)) cars.push({ road: -1 });
      cars.forEach(c => {
        let r = G.roads[c.road];
        if (!r || near.indexOf(c.road) < 0 || c.at < 0 || c.at > r.len || Math.hypot(c.x - g0[0], c.y - g0[1]) > 950) {
          c.road = near[(Math.random() * near.length) | 0]; r = G.roads[c.road];
          c.at = Math.random() * r.len; c.dir = r.oneway || Math.random() < .5 ? 1 : -1;
          c.v = (r.c < 2 ? 19 : 9) + Math.random() * 8; c.body = CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
          c.side = r.oneway ? (Math.random() < .5 ? -1.7 : 1.7) : 1.8;
        }
        c.at += c.dir * c.v * dt;                     // « at » : où en est la voiture sur sa route, en mètres
        along(r, U.clamp(c.at, 0, r.len), c);
        if (c.dir < 0) c.a += Math.PI;
        c.x -= Math.sin(c.a) * c.side; c.y += Math.cos(c.a) * c.side;
      });
      return cars;
    }

    /* ---------- Les trajets à dessiner ---------- */
    function styled(key, pts, style, hex, alpha, r) {
      const dots = style === 'soft' || style === 'walk' ? 10 : 0, css = style === 'walk' ? pal.info : style === 'done' ? pal.ink3 : hex;
      return {
        key, pts, css, color: X.rgb(css), alpha, dots, reveal: r ? r.reveal : null, ghost: !dots && style !== 'line',
        width: style === 'line' ? 4.5 : dots ? 4.4 : 5.5, edge: dots ? null : X.rgb(pal.routeEdge), edgeCss: dots ? null : pal.routeEdge
      };                                             // color et edge : pour la 3D ; css et edgeCss : pour la carte à plat
    }
    function routeList() {
      const out = [], own = ownLine(), ownColor = own ? L.lineColor(own) : pal.ink;
      const all = opts.network === 'off' ? 0 : opts.network ? 1 : isStatic ? 0 : 1 - smooth((cam.zoom - .3) / .25);     // de loin, on montre tout le réseau
      if (all > .02) App.state.lines.forEach(l => {
        if (l.status !== 'published' || !l.route || l.route.length < 2 || (own && l.id === own.id && routes.ride)) return;
        if (scene && net[l.id] !== l.route) { scene.route('net-' + l.id, l.route); net[l.id] = l.route; }
        out.push(styled('net-' + l.id, l.route, 'line', L.lineColor(l), all));
      });
      Object.keys(routes).forEach(key => {
        const r = routes[key];
        if (r.pts && r.pts.length > 1) out.push(styled(key, r.pts, r.style, r.color || ownColor, 1, r));
      });
      return out;
    }

    /* ---------- Une image ---------- */
    function draw(now, dt) {
      const mode = document.documentElement.dataset.mode || 'light';
      if (!pal || mode !== palMode) { pal = readPalette(container, mode); palMode = mode; }
      const want = mode === 'dark' ? 'night' : 'day';
      if (want !== lookName) { lookFrom = lookName || want; lookName = want; lookT0 = now; }
      const look = custom || App.Scene.look(lookFrom, lookName, Math.min(1, (now - lookT0) / 700));
      cam.update();
      const vans = collectVans(dt), list = routeList();
      if (scene) {
        last = { look, time: now / 1000, routes: list, vans, cars: traffic(dt) };
        scene.draw(cam, last);
        const v = sh.view || (sh.view = {});
        v.x = cam.x; v.y = cam.y; v.zoom = cam.zoom; v.bearing = cam.bearing; v.pitch = cam.pitch;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      } else App.plan.draw(ctx, dpr, cam, { pal, routes: list, static: isStatic });
      App.hud.draw(ctx, dpr, cam, { view, pal, markers, vans, picks, static: isStatic, flat, controls: sideEnd, top: topBar, bottom: Math.max(0, covered - 12), pois: !isStatic && opts.pois !== false, names: opts.names !== false, now });

      if (knob) knob.style.top = (100 - U.clamp(Math.log(cam.zoom / .012) / Math.log(ZMAX / .012), 0, 1) * 100) + '%';
      if (needle) needle.style.transform = 'rotate(' + (cam.bearing / DEG) + 'deg)';
      if (modeBtn) modeBtn.textContent = cam.pitch > .3 ? '2D' : '3D';
    }

    /* ---------- La boucle d'animation ---------- */
    function frame(now) {
      if (!alive || frozen) return;
      if (!container.isConnected) { api.destroy(); return; }
      if (scene && scene.lost) { alive = false; setTimeout(() => App.router.refresh(), 80); return; }   // la 3D a été coupée par le téléphone : on rouvre l'écran
      raf = requestAnimationFrame(frame);
      if (document.hidden) { lastFrame = now; return; }
      if (container.clientWidth !== W || container.clientHeight !== H) resize();
      const real = Math.min(2, Math.max(0, (now - lastFrame) / 1000));     // le vrai temps écoulé depuis la dernière image
      const dt = Math.min(.1, real);                                       // pour les animations : jamais de grand saut
      lastFrame = now;
      if (anim) { anim(now); dirty = true; }
      const f = followKey && markers[followKey];
      if (f && !anim) {                              // la caméra suit le minicar ; plus il va vite, plus elle prend de la hauteur
        // On compte avec le vrai temps : si le téléphone saute des images, la caméra ne perd pas le minicar
        const k = 1 - Math.exp(-real * 5);
        if (lastPos && real > 0) speed += (U.dist(lastPos, f.pos) / real - speed) * Math.min(1, real * 3);
        cam.x += (f.pos[0] - cam.x) * k; cam.y += (f.pos[1] - cam.y) * k;
        cam.zoom *= Math.pow(U.clamp(340 / Math.max(speed, 1), .5, followZoom) / cam.zoom, 1 - Math.exp(-real * 1.6));
        dirty = true;
      }
      lastPos = f ? f.pos : null;
      if (!f) speed = 0;
      if (orbit && !anim && !flat) { cam.bearing += orbit * dt; dirty = true; }       // la vue tourne lentement autour du point regardé
      // La carte à plat ne se redessine que si quelque chose a changé (ou, en mode secours, douze fois par seconde)
      if (flat && !dirty && palMode === (document.documentElement.dataset.mode || 'light') && (isStatic || now - lastDraw < 80)) return;
      clampCam();
      draw(now, dt);
      dirty = false; lastDraw = now;
    }

    /* Une autre carte emprunte la 3D : celle-ci garde une image fixe, le temps que son écran s'en aille */
    function release() {
      if (frozen) return;
      frozen = true;
      if (!container.isConnected || !last) return;
      try {
        scene.draw(cam, last);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';        // l'image de la 3D se glisse sous les étiquettes
        ctx.drawImage(sh.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.globalCompositeOperation = 'source-over';
      } catch (e) { /* pas d'image fixe : sans gravité */ }
    }

    const api = App.Map.current = {            // App.Map.current : la dernière carte créée (pratique pour les essais)
      el: container,

      /* Pose un marqueur ou met à jour sa position. type : relay | univ | me | car */
      marker(key, type, pos, o) {
        const m = markers[key] || (markers[key] = { key, type, o: {} });
        m.type = type; m.pos = pos; Object.assign(m.o, o || {});
        dirty = true;
        return api;
      },
      removeMarker(key) { delete markers[key]; delete turn[key]; dirty = true; return api; },

      /* Trace un trajet. style : '' (trait plein) | soft | walk | done | line. color : couleur de la ligne */
      route(key, pts, style, color) {
        const old = routes[key];
        if (scene && (!old || old.pts !== pts)) scene.route(key, pts);
        routes[key] = { pts, style: style || '', color, reveal: old && old.pts === pts ? old.reveal : null };
        dirty = true;
        return api;
      },
      removeRoute(key) { if (scene) scene.dropRoute(key); delete routes[key]; dirty = true; return api; },
      /* Fait apparaître un trajet comme s'il se dessinait, en « ms » millisecondes */
      reveal(key, ms) {
        const r = routes[key], t0 = performance.now();
        if (!r) return api;
        r.reveal = 0;
        const tick = now => { if (!alive || routes[key] !== r) return; r.reveal = Math.min(1, (now - t0) / ms); dirty = true; if (r.reveal < 1) requestAnimationFrame(tick); else r.reveal = null; };
        requestAnimationFrame(tick);
        return api;
      },

      /* Les lieux posés sur la carte dépendent de celui qui la regarde :
         - un étudiant voit d'abord les universités (toutes) ; les arrêts restent là, mais atténués ;
         - un employé voit d'abord les arrêts (Adjamé Liberté, Koumassi Grand Carrefour…) et les zones
           de travail ; les universités restent là, mais atténuées ;
         - un chauffeur, un administrateur ou un visiteur voit les arrêts et les destinations des lignes. */
      places(activeRelayId, withLabels) {
        const S = App.state, me = S.role === 'student' ? S.student : S.role ? null : S.signup && S.signup.role === 'student' ? S.signup : null;
        view = !me ? 'all' : (me.kind === 'employee' ? 'work' : 'school');
        Object.keys(markers).forEach(k => { if (markers[k].type === 'univ') delete markers[k]; });
        App.data.relays.forEach(r => {
          const active = r.id === activeRelayId;
          api.marker(r.id, 'relay', r.pos, { active, label: withLabels || active || view === 'work' ? r.name : view === 'school' ? r.name : '', soft: view === 'school' && !active, strong: view === 'work' });
        });
        const served = L.servedUnivs(), isServed = u => served.indexOf(u) >= 0;
        if (view === 'school') L.places('school').forEach(u => { if (u.pos) api.marker(u.id, 'univ', u.pos, { label: u.short, minor: !isServed(u) }); });
        else if (view === 'work') {
          L.places('zone').forEach(u => { if (u.pos) api.marker(u.id, 'univ', u.pos, { label: u.short, zone: true, minor: !isServed(u) }); });
          served.forEach(u => { if (u.pos && u.type !== 'zone') api.marker(u.id, 'univ', u.pos, { label: u.short, soft: true }); });
        } else served.forEach(u => api.marker(u.id, 'univ', u.pos, { label: u.short, zone: u.type === 'zone' }));
        dirty = true;
        return api;
      },

      /* Cadre la vue sur des points. pad : marges en pixels (le panneau du bas cache une partie de l'écran).
         o : { pitch, bearing } pour changer aussi l'inclinaison et l'orientation, { ms } la durée, { ease } le rythme */
      fit(points, pad, animate, o) {
        o = o || {};
        covered = (pad && pad.bottom) || 0;                                                              // la hauteur cachée en bas par la fiche d'info
        pad = Object.assign({ top: flat ? 110 : 150, right: 50, bottom: 60, left: 50 }, pad || {});      // en relief, les marqueurs dépassent vers le haut
        lastFit = { points, pad };
        followKey = null;
        if (!W) resize();
        const target = fitView(points, pad, opts.maxZoom || 2.2, o);
        if (animate) animTo(target, o.ms || 800, o.ease); else { anim = null; Object.assign(cam, target); dirty = true; }
        return api;
      },

      /* La caméra suit un marqueur (le minicar), de près et en relief. o : { pad, zoom, pitch, bearing } */
      follow(key, o) {
        o = o || {};
        const m = markers[key];
        if (!m) return api;
        followPad = o.pad || followPad || {};
        covered = followPad.bottom || 0;
        followZoom = o.zoom || FOLLOW;
        const pad = Object.assign({ top: 110, bottom: 60 }, followPad);
        animTo({ x: m.pos[0], y: m.pos[1], zoom: followZoom, ox: 0, oy: (pad.top - pad.bottom) / 2, pitch: o.pitch, bearing: o.bearing }, 900);
        followKey = key;
        return api;
      },
      unfollow() { followKey = null; return api; },

      /* Réglages de la vue. target : { x, y, zoom, bearing, pitch, ox, oy } ; animate : durée en millisecondes (ou true) */
      view(target, animate, ease) {
        followKey = null;
        if (animate) animTo(target, animate === true ? 700 : animate, ease);
        else { anim = null; Object.keys(target).forEach(k => { if (k in cam && target[k] != null && !(flat && k === 'pitch')) cam[k] = target[k]; }); dirty = true; }
        return api;
      },
      /* La vue tourne lentement toute seule (vitesse en radians par seconde ; 0 pour arrêter) */
      orbit(v) { orbit = v || 0; return api; },
      /* Change la ligne mise en avant (son minicar est celui qu'on pose avec marker('car', …)) */
      line(id) { opts.lineId = id || null; dirty = true; return api; },
      mode3d(on) { animTo(on ? { pitch: PITCH, bearing: BEARING } : { pitch: 0, bearing: 0 }, 700); return api; },
      /* Une ambiance imposée : ambiance('dawn'), ambiance('dawn', 'day', 0.5). Sans rien : celle du thème clair ou sombre. */
      ambiance(a, b, t) { custom = a ? App.Scene.look(a, b, t) : null; dirty = true; return api; },
      /* Demande d'avance les données autour de quelques points, pour qu'elles soient là quand la caméra arrive */
      prefetch(points) { points.forEach(p => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) G.tileAt(p[0] + dx * 1500, p[1] + dy * 1500); }); return api; },
      camera: cam,
      size() { if (!W) resize(); return [W, H]; },
      is3d: !flat,

      /* Fait avancer le minicar le long d'un trajet en « ms » millisecondes : il démarre et s'arrête en douceur.
         o.from : fraction déjà parcourue ; o.onTick(fraction) ; o.onDone() */
      animate(key, pts, ms, o) {
        o = o || {};
        let lo = 0, hi = 1;                          // à quel moment du trajet correspond la fraction déjà parcourue ?
        for (let i = 0; i < 24 && o.from; i++) { const mid = (lo + hi) / 2; if (ease5(mid) < o.from) lo = mid; else hi = mid; }
        const t0 = performance.now() - (o.from ? (lo + hi) / 2 : 0) * ms;
        let stopped = false;
        const tick = now => {
          if (stopped || !alive) return;
          const t = U.clamp((now - t0) / ms, 0, 1), f = ease5(t);
          const p = U.pointAt(pts, f);
          api.marker(key, 'car', p.pos, { angle: p.angle });
          if (o.onTick) o.onTick(f, p);
          if (t < 1) requestAnimationFrame(tick); else if (o.onDone) o.onDone();
        };
        requestAnimationFrame(tick);
        return () => { stopped = true; };
      },

      destroy() {
        if (!alive) return;
        alive = false; cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize); G.offChange(changed);       // la 3D partagée reste ouverte pour la carte suivante
      }
    };

    /* ---------- Les gestes : glisser, pincer, tourner, toucher un minicar ---------- */
    if (!bare) {
      const pts = new Map();
      let moved = 0, pinch = null, grab = null;
      const local = e => { const r = container.getBoundingClientRect(), k = container.clientWidth / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
      const anchor = (sx, sy, gx, gy) => { cam.update(); cam.ground(sx, sy, g1); cam.x += gx - g1[0]; cam.y += gy - g1[1]; };   // garde un point du sol sous le doigt
      container.addEventListener('pointerdown', e => {
        if (e.target.closest('button, .mapzoom')) return;
        const at = local(e);
        pts.set(e.pointerId, at); moved = 0; anim = null;
        cam.update();
        if (pts.size === 1) { cam.ground(at[0], at[1], g0); grab = [g0[0], g0[1]]; }
        if (pts.size === 2) {
          const a = Array.from(pts.values()), mx = (a[0][0] + a[1][0]) / 2, my = (a[0][1] + a[1][1]) / 2;
          cam.ground(mx, my, g0);
          pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), ang: Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]), zoom: cam.zoom, bearing: cam.bearing, gx: g0[0], gy: g0[1] };
        }
        try { container.setPointerCapture(e.pointerId); } catch (err) { /* sans importance */ }
      });
      container.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId), cur = local(e);
        pts.set(e.pointerId, cur);
        if (pts.size === 1 && grab) {
          moved += Math.abs(cur[0] - prev[0]) + Math.abs(cur[1] - prev[1]);
          if (moved > 6) { followKey = null; anchor(cur[0], cur[1], grab[0], grab[1]); }
        } else if (pts.size === 2 && pinch) {
          const a = Array.from(pts.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), ang = Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]);
          cam.zoom = U.clamp(pinch.zoom * d / Math.max(20, pinch.d), ZMIN, ZMAX); cam.bearing = pinch.bearing + (ang - pinch.ang);
          anchor((a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2, pinch.gx, pinch.gy);
          moved = 99; followKey = null;
        }
        dirty = true;
      });
      const end = e => {
        if (!pts.has(e.pointerId)) return;
        const at = pts.get(e.pointerId);
        pts.delete(e.pointerId); pinch = null; grab = null;
        if (pts.size === 1) { const rest = Array.from(pts.values())[0]; cam.update(); cam.ground(rest[0], rest[1], g0); grab = [g0[0], g0[1]]; }
        if (e.type === 'pointerup' && moved < 7 && opts.onPick) {       // un simple toucher : y a-t-il un minicar dessous ?
          const under = picks.filter(k => Math.hypot(k.x - at[0], k.y - at[1]) < k.r);
          const hit = under.find(k => k.what.type === 'car') || under[under.length - 1];   // le minicar passe avant le point relais où il est garé
          if (hit) opts.onPick(hit.what);
        }
      };
      container.addEventListener('pointerup', end);
      container.addEventListener('pointercancel', end);
      container.addEventListener('wheel', e => {
        e.preventDefault();
        anim = null;
        if (e.shiftKey) cam.bearing += e.deltaY > 0 ? .12 : -.12;
        else {
          const at = local(e);
          cam.update(); cam.ground(at[0], at[1], g0);
          const gx = g0[0], gy = g0[1];
          cam.zoom = U.clamp(cam.zoom * (e.deltaY > 0 ? .86 : 1.16), ZMIN, ZMAX);
          anchor(at[0], at[1], gx, gy);
          followKey = null;
        }
        dirty = true;
      }, { passive: false });

      container.querySelector('.mapctl').addEventListener('click', e => {
        const b = e.target.closest('[data-mc]');
        if (!b) return;
        if (b.dataset.mc === 'mode') api.mode3d(cam.pitch < .3);
        else if (b.dataset.mc === 'north') animTo({ bearing: cam.bearing + Math.PI / 4 }, 500);
        else if (opts.onLocate) opts.onLocate();
        else if (lastFit) api.fit(lastFit.points, lastFit.pad, true);
      });
      const track = container.querySelector('.mapzoom__track');
      const slide = e => {
        const r = track.getBoundingClientRect(), t = 1 - U.clamp((e.clientY - r.top) / r.height, 0, 1);
        cam.zoom = .012 * Math.pow(ZMAX / .012, t); anim = null; followKey = null; dirty = true;
      };
      let sliding = false;
      const zoomEl = container.querySelector('.mapzoom');
      zoomEl.addEventListener('pointerdown', e => { sliding = true; slide(e); try { zoomEl.setPointerCapture(e.pointerId); } catch (err) { /* sans importance */ } });
      zoomEl.addEventListener('pointermove', e => { if (sliding) slide(e); });
      zoomEl.addEventListener('pointerup', () => { sliding = false; });
      zoomEl.addEventListener('pointercancel', () => { sliding = false; });
    }
    function changed() { dirty = true; }
    window.addEventListener('resize', resize);
    G.onChange(changed);

    resize();
    lastFrame = performance.now();
    // La première image attend un instant : l'écran a ainsi le temps de régler la vue (fit, view…)
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(frame); });
    if (!isStatic) App.Map.current = api;             // la carte affichée (pratique pour les essais)
    return api;
  };

  /* Petit plan fixe du réseau : toutes les lignes publiées, vues du dessus. pad : marges en pixels */
  App.Map.network = function (el, pad) {
    const map = App.Map(el, { static: true, network: true }), pts = [];
    App.state.lines.forEach(l => { if (l.status === 'published' && l.route) l.route.forEach(p => pts.push(p)); });
    map.places(null, false);
    if (pts.length) map.fit(pts, pad);
    return map;
  };
})();
