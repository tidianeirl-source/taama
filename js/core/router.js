/* ==========================================================================
   LA NAVIGATION ENTRE LES ÉCRANS
   Chaque écran est déclaré avec App.screen('nom', { render, mount }).
     - render(ctx) renvoie le HTML de l'écran ;
     - mount(ctx) branche les boutons une fois l'écran affiché.
   App.go('nom') ouvre un écran, App.back() revient au précédent.
   Le routeur garde la pile des écrans ouverts et anime les transitions.
   ========================================================================== */

(function () {
  const stack = [];          // pile des écrans ouverts : [{ name, params, anim }]
  let current = null;        // écran affiché : { entry, el, cleanups }
  let host = null;
  let lastNav = { name: '', at: 0 };

  const ANIMS = {
    push: ['is-enter-right', 'is-exit-left'],
    back: ['is-enter-left', 'is-exit-right'],
    up: ['is-enter-up', null],
    down: [null, 'is-exit-down'],
    fade: ['is-enter-fade', 'is-exit-fade'],
    none: [null, null]
  };
  const REVERSE = { push: 'back', up: 'down', fade: 'fade', none: 'none' };

  /* Déclare un écran */
  App.screen = function (name, def) { App.screens[name] = def; };

  /* Fabrique l'élément HTML d'un écran et son « contexte » (ctx) */
  function create(entry) {
    const def = App.screens[entry.name];
    if (!def) throw new Error('Écran inconnu : ' + entry.name);
    const el = document.createElement('section');
    el.className = 'screen ' + (def.cls || '');
    el.dataset.screen = entry.name;

    const cleanups = [];
    const handlers = {};
    const ctx = {
      name: entry.name,
      params: entry.params,
      el,
      $: sel => el.querySelector(sel),
      $$: sel => Array.from(el.querySelectorAll(sel)),
      /* ctx.on('nom', fn) : fn est appelée quand on clique un élément data-act="nom" */
      on(act, fn) { handlers[act] = fn; },
      onLeave(fn) { cleanups.push(fn); },
      timeout(fn, ms) { const t = setTimeout(fn, ms); cleanups.push(() => clearTimeout(t)); return t; },
      interval(fn, ms) { const t = setInterval(fn, ms); cleanups.push(() => clearInterval(t)); return t; },
      refresh() { App.router.refresh(); }
    };

    el.innerHTML = def.render(ctx);
    el.addEventListener('click', e => {
      const t = e.target.closest('[data-act]');
      if (t && el.contains(t) && handlers[t.dataset.act]) handlers[t.dataset.act](t, e);
    });
    return { entry, el, cleanups, mount() { if (def.mount) def.mount(ctx); } };
  }

  function leave(node) { node.cleanups.forEach(fn => fn()); }

  /* Affiche un écran en animant le précédent */
  function show(entry, anim) {
    host = host || document.getElementById('screens');
    const [enterCls, exitCls] = ANIMS[anim] || ANIMS.none;
    const old = current;
    const node = create(entry);

    if (enterCls) node.el.classList.add(enterCls);
    // Au retour, le nouvel écran se glisse SOUS l'ancien ; sinon il passe au-dessus
    if (old && (anim === 'back' || anim === 'down')) host.insertBefore(node.el, old.el);
    else host.appendChild(node.el);
    current = node;
    node.mount();

    if (old) leave(old);
    if (anim === 'none' || !anim) { if (old) old.el.remove(); return; }

    void node.el.offsetWidth;                       // force le navigateur à prendre en compte l'état de départ
    requestAnimationFrame(() => {
      if (enterCls) node.el.classList.remove(enterCls);
      if (old && exitCls) old.el.classList.add(exitCls);
    });
    if (old) setTimeout(() => old.el.remove(), 400);
  }

  App.router = {
    get current() { return current ? current.entry : null; },
    get depth() { return stack.length; },

    /* opts.root : vide la pile (écran d'accueil) ; opts.replace : remplace l'écran courant ;
       opts.anim : push (défaut) | up | fade | none */
    go(name, params, opts) {
      opts = opts || {};
      const now = Date.now();
      if (lastNav.name === name && now - lastNav.at < 350) return;   // évite le double appui
      lastNav = { name, at: now };

      const anim = opts.anim || (opts.root ? 'fade' : 'push');
      const entry = { name, params: params || {}, anim };
      if (opts.root) stack.length = 0;
      else if (opts.replace) stack.pop();
      stack.push(entry);
      show(entry, current ? anim : 'none');
      App.ui.closeAll();
    },

    back() {
      if (stack.length < 2) { App.router.go(App.homeScreen(), {}, { root: true }); return; }
      const gone = stack.pop();
      show(stack[stack.length - 1], REVERSE[gone.anim] || 'back');
    },

    /* Redessine l'écran courant sans animation (après un changement de données) */
    refresh() {
      if (!current) return;
      const scroller = current.el.querySelector('.body');
      const top = scroller ? scroller.scrollTop : 0;
      const old = current;
      const node = create(old.entry);
      leave(old);
      host.replaceChild(node.el, old.el);
      current = node;
      node.mount();
      const s2 = node.el.querySelector('.body');
      if (s2) s2.scrollTop = top;
    },

    /* Redessine seulement si l'écran a demandé à suivre les changements (live: true) */
    refreshLive() {
      if (current && App.screens[current.entry.name].live) App.router.refresh();
    }
  };

  App.go = App.router.go;
  App.back = App.router.back;
})();
