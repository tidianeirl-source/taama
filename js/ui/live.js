/* ==========================================================================
   LE SUIVI HORS DE L'APPLICATION
   Deux façons de suivre son minicar sans rester sur la carte :
     - la pastille noire en haut de l'écran, dès qu'on quitte le suivi ;
     - l'écran verrouillé, avec une carte « en direct ».
   Tout est simulé : dans la vraie application, ce seront les « Activités en
   direct » d'iOS et les notifications permanentes d'Android.
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  let island = null, lock = null, timer = null;

  /* Où en est le trajet de l'étudiante ? On le calcule à partir de l'heure de départ,
     sans la carte, pour pouvoir l'afficher partout. Renvoie null s'il n'y a pas de trajet en cours. */
  function status() {
    const st = S() && S().role === 'student' ? S().student : null;
    if (!st || !st.sub || !st.trip || !st.trip.time) return null;
    const L = App.logic, trip = st.trip, line = L.line(st.sub.lineId);
    if (!line || trip.phase === 'idle' || trip.phase === 'done') return null;
    const tp = L.tripPlan(line, trip.kind), pickup = tp.pickup, drop = tp.drop;      // tient compte d'une montée en route
    const sim = App.config.sim, dep = U.toMin(trip.time) + (trip.lateMin || 0) + tp.startOff;
    const o = { line, pickup, drop, stops: [{ name: 'Minicar', time: 'en route' }, { name: pickup, time: U.fromMin(dep) }, { name: drop, time: U.fromMin(dep + tp.rideMin) }] };
    if (trip.phase === 'approach') {
      const f = U.clamp((Date.now() - trip.t0) / sim.approach, 0, 1);
      o.stops[0].time = f < 1 ? 'en route' : 'arrivé';
      return Object.assign(o, { title: f < 1 ? 'Ton minicar arrive' : 'Ton minicar est là', next: pickup, eta: f < 1 ? Math.max(1, Math.ceil((1 - f) * 6)) + ' min' : 'Là', progress: f * 50 });
    }
    if (trip.phase === 'arrived') { o.stops[0].time = 'arrivé'; return Object.assign(o, { title: 'Ton minicar est là', next: pickup, eta: 'Là', progress: 50 }); }
    const f = U.clamp((Date.now() - trip.t0) / sim.ride, 0, 1);
    o.stops[0].time = 'tu es à bord';
    return Object.assign(o, { title: 'En route vers ' + drop, next: drop, eta: f < 1 ? Math.max(1, Math.ceil((1 - f) * tp.rideMin)) + ' min' : 'Arrivé', progress: 50 + f * 50 });
  }

  /* Sans trajet en cours, l'écran verrouillé annonce le prochain départ */
  function upcoming() {
    const st = S() && S().role === 'student' ? S().student : null;
    if (!st || !st.sub) return null;
    const L = App.logic, line = L.line(st.sub.lineId);
    if (!line) return null;
    const dep = L.nextDeparture(), tp = L.tripPlan(line, dep.kind), pickup = tp.pickup, drop = tp.drop;
    const at = U.fromMin(U.toMin(dep.time) + tp.startOff);
    return {
      line, pickup, drop, title: 'Prochain départ' + (dep.tomorrow ? ', demain' : ''), next: pickup, eta: at, progress: 0,
      stops: [{ name: 'Minicar', time: 'au dépôt' }, { name: pickup, time: at }, { name: drop, time: U.fromMin(U.toMin(at) + tp.rideMin) }]
    };
  }

  /* ---------- La pastille en haut de l'écran ---------- */
  function paintIsland() {
    const s = status(), cur = App.router && App.router.current;
    const show = !!s && !lock && cur && cur.name !== 's.track';
    if (!island) {
      island = document.createElement('button');
      island.className = 'island';
      island.setAttribute('aria-label', 'Revenir au suivi du minicar');
      island.addEventListener('click', () => { ui.closeAll(); App.go('s.track'); });
      document.getElementById('phone').appendChild(island);
    }
    island.classList.toggle('is-on', show);
    document.getElementById('phone').classList.toggle('has-island', show);   // sur téléphone, les écrans lui laissent une bande en haut
    if (show) island.innerHTML = '<span class="island__badge" style="background:' + App.logic.lineColor(s.line) + ';color:' + App.logic.lineInk(s.line) + '">' + esc(App.logic.lineBadge(s.line)) + '</span>' +
      '<span class="island__txt">' + esc(s.next.length > 10 ? 'Ton arrêt' : s.next) + '</span><b>' + esc(s.eta) + '</b>';   // la pastille est petite : un nom long devient « Ton arrêt »
  }

  /* ---------- L'écran verrouillé ---------- */
  function paintLock() {
    if (!lock) return;
    const s = status() || upcoming();
    lock.querySelector('.lock__time').textContent = U.fromMin(S().clock);
    const act = lock.querySelector('.lock__act');
    if (!s) { act.hidden = true; return; }
    act.hidden = false;
    act.style.setProperty('--lc', App.logic.lineColor(s.line));
    act.style.setProperty('--lc-ink', App.logic.lineInk(s.line));
    if (act.dataset.title !== s.title) {            // on ne redessine la carte que si l'étape change
      act.dataset.title = s.title;
      act.innerHTML = '<div class="lock__row"><span class="lc__badge">' + esc(App.logic.lineBadge(s.line)) + '</span>' +
        '<div class="lc__main"><span>' + esc(s.pickup + ' → ' + s.drop) + '</span><b>' + esc(s.title) + '</b></div>' +
        '<b class="lock__eta"></b></div>' + ui.liveTrack(s.stops, s.progress) +
        '<div class="lock__foot"><span>Prochain arrêt : <b>' + esc(s.next) + '</b></span><span class="lock__live"><i></i>En direct</span></div>';
    }
    act.querySelector('.lock__eta').textContent = s.eta;
    ui.liveProgress(act, s.progress);
  }

  function openLock() {
    if (lock) return;
    ui.closeAll();
    lock = document.createElement('div');
    lock.className = 'lock';
    lock.innerHTML = '<div class="lock__date">' + esc(App.config.demoDay) + '</div><div class="lock__time"></div>' +
      '<div class="lock__grow"></div><button class="lock__act" aria-label="Ouvrir le suivi du minicar"></button>' +
      '<div class="lock__tools"><span>' + icon('torch', 22) + '</span><button class="lock__open">Touche pour déverrouiller</button><span>' + icon('camera', 22) + '</span></div>';
    const phone = document.getElementById('phone');
    phone.appendChild(lock);
    phone.classList.add('is-locked');
    requestAnimationFrame(() => lock.classList.add('is-on'));
    lock.querySelector('.lock__open').addEventListener('click', () => closeLock());
    lock.querySelector('.lock__act').addEventListener('click', () => closeLock(status() ? 's.track' : null));
    let y0 = null;                                  // glisser vers le haut déverrouille aussi
    lock.addEventListener('pointerdown', e => { y0 = e.clientY; });
    lock.addEventListener('pointerup', e => { if (y0 !== null && y0 - e.clientY > 70) closeLock(); y0 = null; });
    paintLock(); paintIsland();
  }

  function closeLock(go) {
    if (!lock) return;
    const el = lock;
    lock = null;
    el.classList.remove('is-on');
    document.getElementById('phone').classList.remove('is-locked');
    setTimeout(() => el.remove(), 420);
    if (go && App.router.current && App.router.current.name !== go) App.go(go);
    paintIsland();
  }

  App.live = { status, lock: openLock, unlock: closeLock, refresh() { paintIsland(); paintLock(); } };

  // On met à jour la pastille et l'écran verrouillé deux fois par seconde
  timer = setInterval(() => { if (S()) { paintIsland(); paintLock(); } }, 500);
})();
