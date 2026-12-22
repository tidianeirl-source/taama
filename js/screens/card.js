/* ==========================================================================
   MA CARTE, ET LA PAGE « CARTES »
   - écran « card » : la carte virtuelle du passager ou du chauffeur. On la
     touche, elle se retourne.
   - écran « card.edit » : l'atelier. On compose sa carte (fond, motif, dessin
     au doigt, surnom, photo), puis on commande la carte physique (simulé).
   - App.cardsPage : une page plein écran, hors du téléphone, qui montre les
     7 modèles de cartes à imprimer, recto et verso.
   Le dessin des cartes est dans js/ui/cards.js.
   ========================================================================== */

(function () {
  const U = App.util;
  const L = App.logic;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const S = () => App.state;
  const K = App.cards;
  const PRICES = App.config.cardPrices;

  const me = () => (S().role === 'driver' ? S().driver : S().student);
  /* Un salarié dont l'entreprise a pris l'offre entreprise reçoit le modèle premium */
  const sponsored = p => S().role !== 'driver' && L.isEmployee(p) && p.entreprise && p.entreprise === S().company.name;
  const modelFor = p => sponsored(p) ? 'entreprise' : (p.cardModel || (p.cardOrder ? p.cardOrder.model : 'qr-soleil'));

  /* ---------- Ma carte ---------- */
  App.screen('card', {
    live: true,
    render() {
      const p = me(), role = S().role === 'driver' ? 'driver' : 'student';
      const h = K.holder(p, role), model = K.model(modelFor(p)), order = p.cardOrder;
      const face = side => '<div class="flip__face flip__face--' + side + '">' + K.svg(model, side, h) + '</div>';

      let status;
      if (sponsored(p)) status = ui.note('<strong>Carte offerte par ' + esc(p.entreprise) + '.</strong> Ton employeur a pris l’offre entreprise : ta carte physique est commandée avec celles de tes collègues.', 'ok', 'brief');
      else if (!order) status = ui.note('Tu n’as pas encore de carte physique. Elle est utile quand ton téléphone n’a plus de batterie.', '', 'info');
      else if (order.status === 'ordered') status = ui.note('<strong>Carte commandée.</strong> ' + (order.tech === 'nfc' ? 'Carte NFC sans contact' : 'Carte avec QR code') + ', prête sous 5 jours. Ton chauffeur te la remet au point relais.', 'info', 'clock');
      else status = ui.note('<strong>Carte physique active.</strong> Présente-la à la montée : elle remplace ton téléphone.', 'ok', 'check');

      return ui.head('Ma carte') +
        '<div class="body"><button class="flip" id="flip" aria-label="Retourner la carte"><span class="flip__inner">' + face('recto') + face('verso') + '</span></button>' +
        '<p class="small muted center" style="margin:10px 0 14px">' + icon('refresh', 15).replace('class="ic"', 'class="ic" style="display:inline;vertical-align:-3px;margin-right:5px"') + 'Touche la carte pour la retourner</p>' +
        status +
        '<div class="card" style="margin-top:12px"><div class="rowx rowx--between" style="padding:5px 0"><span class="muted">Titulaire</span><b>' + esc(h.name) + '</b></div>' +
        '<div class="rowx rowx--between" style="padding:5px 0"><span class="muted">Type</span><b>' + esc(h.type) + '</b></div>' +
        '<div class="rowx rowx--between" style="padding:5px 0"><span class="muted">Numéro</span><b class="num">' + esc(h.number) + '</b></div>' +
        '<div class="rowx rowx--between" style="padding:5px 0"><span class="muted">Valable jusqu’au</span><b class="num">' + esc(h.until) + '</b></div></div></div>' +
        '<div class="foot">' +
        (!order && !sponsored(p) ? '<button class="btn" data-go="card.edit" data-order="1">' + icon('card', 20) + 'Commander ma carte physique</button>'
          : '<button class="btn" data-go="card.edit">' + icon('edit', 20) + 'Personnaliser ma carte</button>') +
        (order && order.status === 'ordered' ? '<button class="btn btn--soft" data-act="received">J’ai reçu ma carte</button>'
          : !order && !sponsored(p) ? '<button class="btn btn--soft" data-go="card.edit">' + icon('edit', 20) + 'Personnaliser ma carte</button>'
          : S().role === 'driver' ? '' : '<button class="btn btn--soft" data-go="s.qr">' + icon('qr', 20) + 'Afficher mon QR code</button>') + '</div>';
    },
    mount(ctx) {
      const p = me();
      ctx.$('#flip').addEventListener('click', e => e.currentTarget.classList.toggle('is-flipped'));
      ctx.on('received', () => { p.cardOrder.status = 'active'; App.store.save(); ui.toast('Carte physique activée'); ctx.refresh(); });
    }
  });

  /* ---------- Personnaliser ma carte ----------
     Un petit atelier : la carte en haut, cinq onglets en dessous.
       Fond    un modèle Taama, une couleur, un dégradé, ou sa propre photo
       Motif   un motif léger par-dessus le fond
       Dessin  dessiner au doigt directement sur la carte
       Texte   un surnom à la place du nom en grand
       Carte   la photo d'identité, et NFC ou QR code
     Rien n'est enregistré tant que le bouton du bas n'est pas touché :
     les choix vivent dans « draft », et paint() redessine la carte. */

  /* Recadre une photo au format voulu et la réduit : elle doit tenir dans la mémoire du navigateur.
     bias : 0 garde le haut de l'image, .5 le milieu */
  function readPhoto(file, W, H, bias) {
    return new Promise((ok, fail) => {
      if (!file || !/^image\//.test(file.type)) return fail(new Error('type'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const scale = Math.max(W / img.width, H / img.height), w = img.width * scale, h = img.height * scale;
        c.getContext('2d').drawImage(img, (W - w) / 2, (H - h) * bias, w, h);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', .8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('lecture')); };
      img.src = url;
    });
  }

  const LOOK_FILL = { soleil: 'soleil', nuit: 'noir', clair: 'blanc' };   // la couleur qui correspond à chaque modèle Taama
  const MAX_STROKES = 80;

  App.screen('card.edit', {
    cls: 'screen--cardedit',
    render(ctx) {
      const p = me(), fixed = sponsored(p), order = p.cardOrder;
      const ordering = !order && !fixed && ctx.params.order;
      const printed = order && order.status === 'active';
      const tabs = fixed ? [] : [['fond', 'Fond'], ['motif', 'Motif'], ['dessin', 'Dessin'], ['texte', 'Texte'], ['carte', 'Carte']];
      const swatch = f => '<button class="swatch" data-act="fill" data-k="' + f.id + '" aria-pressed="false" aria-label="' + esc(f.label) + '" title="' + esc(f.label) + '" style="background:' +
        (f.c.length > 1 ? 'linear-gradient(135deg,' + f.c.join(',') + ')' : f.c[0]) + '"></button>';
      const file = (id, ic, label, cam) => '<label class="btn btn--s ' + (cam ? 'btn--soft' : 'btn--dark') + ' cardedit__file">' + icon(ic, 18) + '<span>' + label + '</span><input type="file" id="' + id + '" accept="image/*"' + (cam ? ' capture="user"' : '') + '></label>';
      const tile = (tech, title, text) => '<button class="plan" data-act="tech" data-t="' + tech + '" aria-pressed="false"><span class="plan__radio"></span>' +
        '<span class="grow"><b>' + title + '</b><span class="small muted" style="display:block">' + text + '</span></span><span class="plan__price"><b>' + U.money(PRICES[tech]) + '</b></span></button>';

      const idPhoto = '<h2 class="section-title">Ta photo d’identité</h2><div class="rowx" style="gap:8px;flex-wrap:wrap">' +
        file('ce-file', 'image', 'Choisir une photo') + file('ce-cam', 'camera', 'Prendre une photo', true) +
        '<button class="btn btn--s btn--soft" data-act="nophoto" id="ce-remove" hidden>Retirer</button></div>' +
        '<p class="small muted" style="margin-top:8px">Visage de face, bien éclairé. Le chauffeur te reconnaît avec elle. Dans la maquette, tes photos restent sur ton téléphone.</p>';

      return ui.head(ordering ? 'Commander ma carte' : 'Personnaliser ma carte') +
        '<div class="ce__stage"><div class="cardedit__preview" id="ce-preview"></div></div>' +
        (tabs.length ? '<div class="tabs ce__tabs" role="tablist">' + tabs.map((t, i) => '<button role="tab" data-act="tab" data-t="' + t[0] + '" aria-selected="' + (i === 0) + '">' + t[1] + '</button>').join('') + '</div>' : '') +
        '<div class="body">' +
        (fixed ? idPhoto + ui.note('La couleur et le type de carte sont choisis par ' + esc(p.entreprise) + ' : c’est le modèle entreprise.', 'info', 'brief').replace('class="note', 'style="margin-top:16px" class="note') :

          '<div class="ce__panel" data-panel="fond"><h2 class="section-title">Modèles Taama</h2><div class="pills">' +
          Object.keys(K.LOOKS).map(k => '<button class="pill" data-act="look" data-k="' + k + '" aria-pressed="false"><i class="lookdot" style="background:' + K.LOOKS[k].bg + '"></i>' + K.LOOKS[k].label + '</button>').join('') + '</div>' +
          '<h2 class="section-title">Couleurs</h2><div class="swatches">' + K.FILLS.filter(f => f.c.length === 1).map(swatch).join('') + '</div>' +
          '<h2 class="section-title">Dégradés</h2><div class="swatches">' + K.FILLS.filter(f => f.c.length > 1).map(swatch).join('') + '</div>' +
          '<h2 class="section-title">Ta propre image</h2><div class="rowx" style="gap:8px;flex-wrap:wrap">' + file('ce-bg', 'image', 'Mettre une photo en fond') +
          '<button class="btn btn--s btn--soft" data-act="nobg" id="ce-nobg" hidden>Retirer</button></div>' +
          '<p class="small muted" style="margin-top:8px">Une photo à toi : un paysage, ton quartier, ton équipe. Elle couvre toute la carte.</p></div>' +

          '<div class="ce__panel" data-panel="motif" hidden><h2 class="section-title">Un motif par-dessus le fond</h2><div class="pills">' +
          K.PATTERNS.map(m => '<button class="pill" data-act="pattern" data-k="' + m.id + '" aria-pressed="false">' + m.label + '</button>').join('') + '</div></div>' +

          '<div class="ce__panel" data-panel="dessin" hidden><h2 class="section-title">Dessine avec ton doigt sur la carte</h2><div class="swatches">' +
          K.PENS.map(c => '<button class="swatch swatch--pen" data-act="pen" data-c="' + c + '" aria-pressed="false" aria-label="Couleur du trait" style="background:' + c + '"></button>').join('') + '</div>' +
          '<div class="pills" style="margin-top:12px"><button class="pill" data-act="width" data-w="7" aria-pressed="false">Trait fin</button><button class="pill" data-act="width" data-w="14" aria-pressed="false">Trait moyen</button>' +
          '<button class="pill" data-act="width" data-w="26" aria-pressed="false">Trait épais</button></div>' +
          '<div class="rowx" style="gap:8px;margin-top:14px"><button class="btn btn--s btn--soft" data-act="undo">' + icon('refresh', 18) + 'Annuler le dernier trait</button><button class="btn btn--s btn--soft" data-act="clear">Tout effacer</button></div></div>' +

          '<div class="ce__panel" data-panel="texte" hidden><h2 class="section-title">Un surnom sur la carte</h2>' +
          ui.field({ label: 'Surnom (18 lettres au plus)', id: 'ce-nick', value: '', placeholder: 'Exemple : La Reine du Campus', attrs: 'maxlength="18" autocomplete="off"' }) +
          '<p class="small muted" style="margin-top:8px">Il s’affiche en grand. Ton vrai nom reste écrit juste en dessous, pour le contrôle à la montée.</p></div>' +

          '<div class="ce__panel" data-panel="carte" hidden>' + idPhoto +
          (printed ? '<p class="small muted" style="margin-top:14px">Ta carte physique est déjà imprimée : les changements se voient sur ta carte dans l’appli.</p>'
            : '<h2 class="section-title">Le type de carte</h2><div class="stack stack--s">' + tile('nfc', 'Carte NFC, sans contact', 'Tu l’approches du téléphone du chauffeur.') + tile('qr', 'Carte avec QR code', 'Le chauffeur scanne le code imprimé au dos.') + '</div>') +
          (ordering ? '<p class="small muted" style="margin-top:14px">Format carte bancaire. Ton chauffeur te la remet au point relais, sous 5 jours. Paiement Mobile Money simulé.</p>' : '') + '</div>') +
        '</div><div class="foot"><button class="btn" data-act="save"></button></div>';
    },

    mount(ctx) {
      const p = me(), role = S().role === 'driver' ? 'driver' : 'student', fixed = sponsored(p), order = p.cardOrder;
      const cur = K.model(modelFor(p)), d0 = p.cardDesign;
      const ordering = !order && !fixed && ctx.params.order;
      const preview = ctx.$('#ce-preview'), btn = ctx.$('[data-act="save"]');
      let tab = 'fond', pen = { c: K.PENS[0], w: 14 };

      // Le brouillon. classic = vrai : un des trois modèles Taama, sans design libre.
      const draft = {
        classic: fixed || !(d0 && d0.fill), look: cur.look, tech: cur.tech, photo: p.cardPhoto || '',
        fill: d0 && d0.fill || LOOK_FILL[cur.look], bgPhoto: d0 && d0.bgPhoto || '', pattern: d0 && d0.pattern || 'aucun',
        strokes: d0 && Array.isArray(d0.strokes) ? d0.strokes.map(k => ({ c: k.c, w: k.w, p: k.p.slice() })) : [], nick: d0 && d0.nick || ''
      };
      if (!fixed && draft.strokes.length) pen.c = draft.strokes[draft.strokes.length - 1].c;
      const design = () => draft.classic ? null : { fill: draft.fill, bgPhoto: draft.fill === 'photo' ? draft.bgPhoto : '', pattern: draft.pattern, strokes: draft.strokes, nick: draft.nick.trim() };
      /* Dès qu'on touche au motif, au dessin ou au surnom, on quitte le modèle Taama pour le design libre */
      const free = () => { if (draft.classic) { draft.classic = false; draft.fill = LOOK_FILL[draft.look]; } };

      const press = (sel, test) => ctx.$$(sel).forEach(b => b.setAttribute('aria-pressed', !!test(b)));
      const paint = () => {
        const model = fixed ? cur : K.model(draft.tech + '-' + draft.look);
        preview.innerHTML = K.svg(model, 'recto', K.holder(Object.assign({}, p, { cardPhoto: draft.photo, cardDesign: design() }), role));
        press('[data-act="look"]', b => draft.classic && b.dataset.k === draft.look);
        press('[data-act="fill"]', b => !draft.classic && b.dataset.k === draft.fill);
        press('[data-act="pattern"]', b => b.dataset.k === (draft.classic ? 'aucun' : draft.pattern));
        press('[data-act="pen"]', b => b.dataset.c === pen.c);
        press('[data-act="width"]', b => Number(b.dataset.w) === pen.w);
        ctx.$$('[data-act="tech"]').forEach(b => { const on = b.dataset.t === draft.tech; b.setAttribute('aria-pressed', on); b.classList.toggle('is-selected', on); });
        ctx.$('#ce-remove').hidden = !draft.photo;
        const nobg = ctx.$('#ce-nobg'); if (nobg) nobg.hidden = draft.classic || draft.fill !== 'photo';
        btn.textContent = ordering ? 'Commander : ' + U.money(PRICES[draft.tech]) : 'Enregistrer';
      };

      /* Les onglets */
      ctx.on('tab', b => {
        tab = b.dataset.t;
        ctx.$$('[data-act="tab"]').forEach(x => x.setAttribute('aria-selected', x === b));
        ctx.$$('.ce__panel').forEach(x => { x.hidden = x.dataset.panel !== tab; });
        preview.classList.toggle('is-draw', tab === 'dessin');
        ctx.$('.body').scrollTop = 0;
      });

      /* Fond */
      ctx.on('look', b => { draft.classic = true; draft.look = b.dataset.k; paint(); });
      ctx.on('fill', b => { draft.classic = false; draft.fill = b.dataset.k; paint(); });
      ctx.on('nobg', () => { draft.fill = LOOK_FILL[draft.look]; draft.bgPhoto = ''; paint(); });
      const pick = (sel, w, h, bias, done) => {
        const input = ctx.$(sel);
        if (input) input.addEventListener('change', e => {
          const f = e.target.files && e.target.files[0];
          e.target.value = '';
          if (f) readPhoto(f, w, h, bias).then(done).catch(() => ui.toast('Cette image ne peut pas être lue. Choisis une photo JPG ou PNG.', 'alert'));
        });
      };
      pick('#ce-bg', 856, 540, .5, data => { draft.classic = false; draft.fill = 'photo'; draft.bgPhoto = data; paint(); ui.toast('Photo mise en fond de carte'); });
      pick('#ce-file', 320, 400, .3, data => { draft.photo = data; paint(); ui.toast('Photo ajoutée sur la carte'); });
      pick('#ce-cam', 320, 400, .3, data => { draft.photo = data; paint(); ui.toast('Photo ajoutée sur la carte'); });
      ctx.on('nophoto', () => { draft.photo = ''; paint(); });

      /* Motif, texte, type */
      ctx.on('pattern', b => { free(); draft.pattern = b.dataset.k; paint(); });
      const nick = ctx.$('#ce-nick');
      if (nick) { nick.value = draft.nick; nick.addEventListener('input', () => { free(); draft.nick = nick.value; paint(); }); }
      ctx.on('tech', b => { draft.tech = b.dataset.t; paint(); });

      /* Dessin : on suit le doigt (ou la souris) sur la carte. Les points sont convertis en unités de carte. */
      ctx.on('pen', b => { pen.c = b.dataset.c; paint(); });
      ctx.on('width', b => { pen.w = Number(b.dataset.w); paint(); });
      ctx.on('undo', () => { draft.strokes.pop(); paint(); });
      ctx.on('clear', () => { draft.strokes = []; paint(); });
      let live = null;
      const point = e => { const r = preview.getBoundingClientRect(); return [Math.round(U.clamp((e.clientX - r.left) / r.width, 0, 1) * K.W), Math.round(U.clamp((e.clientY - r.top) / r.height, 0, 1) * K.H)]; };
      preview.addEventListener('pointerdown', e => {
        if (tab !== 'dessin' || fixed) return;
        e.preventDefault();
        if (draft.strokes.length >= MAX_STROKES) return ui.toast('La carte est pleine : annule un trait pour continuer', 'alert');
        if (draft.classic) { free(); paint(); }
        const pt = point(e), line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        line.setAttribute('fill', 'none'); line.setAttribute('stroke', pen.c); line.setAttribute('stroke-width', pen.w);
        line.setAttribute('stroke-linecap', 'round'); line.setAttribute('stroke-linejoin', 'round');
        preview.querySelector('svg').appendChild(line);
        live = { c: pen.c, w: pen.w, p: [pt[0], pt[1], pt[0], pt[1]], line };
        line.setAttribute('points', live.p.join(' '));
        try { preview.setPointerCapture(e.pointerId); } catch (err) { /* vieux navigateur : le trait s'arrête au bord */ }
      });
      preview.addEventListener('pointermove', e => {
        if (!live) return;
        const pt = point(e), n = live.p.length;
        if (Math.abs(pt[0] - live.p[n - 2]) + Math.abs(pt[1] - live.p[n - 1]) < 5 || n > 800) return;   // on ne garde pas les points trop proches
        live.p.push(pt[0], pt[1]);
        live.line.setAttribute('points', live.p.join(' '));
      });
      const end = () => { if (!live) return; draft.strokes.push({ c: live.c, w: live.w, p: live.p }); live = null; paint(); };
      preview.addEventListener('pointerup', end);
      preview.addEventListener('pointercancel', end);

      /* Enregistrer, ou commander */
      const keep = () => {
        const before = { photo: p.cardPhoto, design: p.cardDesign, model: p.cardModel };
        if (draft.photo) p.cardPhoto = draft.photo; else delete p.cardPhoto;
        if (!fixed) {
          p.cardModel = draft.tech + '-' + draft.look;
          if (design()) p.cardDesign = design(); else delete p.cardDesign;
          if (p.cardOrder && p.cardOrder.status === 'ordered') { p.cardOrder.tech = draft.tech; p.cardOrder.model = p.cardModel; }
        }
        // La mémoire du navigateur est petite : si la photo n'y tient pas, on revient en arrière et on le dit
        try { localStorage.setItem('taama-essai', JSON.stringify(p)); localStorage.removeItem('taama-essai'); }
        catch (err) {
          p.cardPhoto = before.photo; p.cardDesign = before.design; p.cardModel = before.model;
          ui.toast('Photo trop lourde pour ce téléphone : choisis-en une autre', 'alert');
          return false;
        }
        return true;
      };
      ctx.on('save', () => {
        if (!ordering) { if (keep()) { App.store.save(); ui.toast('Carte enregistrée'); App.back(); } return; }
        const go = () => {
          btn.disabled = true; btn.textContent = 'Paiement en cours…';
          App.api.pay(PRICES[draft.tech], 'carte').then(res => {
            if (!keep()) { btn.disabled = false; paint(); return; }
            p.cardOrder = { tech: draft.tech, model: p.cardModel, status: 'ordered', ref: res.ref };
            if (S().role !== 'driver') S().payments.unshift({ id: 'p' + Date.now(), date: '7 déc. 2026', label: 'Carte physique ' + (draft.tech === 'nfc' ? 'NFC' : 'QR code'), detail: 'Remise au point relais', amount: PRICES[draft.tech], operator: 'Mobile Money', ref: res.ref });
            App.store.save();
            ui.toast('Carte commandée');
            App.back();
          });
        };
        // Sans photo d'identité, la carte est imprimée sans visage : on le dit avant de payer
        if (draft.photo) go();
        else ui.confirm({ icon: 'image', tone: 'info', title: 'Commander sans photo d’identité ?', text: 'Le chauffeur te reconnaît plus vite avec ta photo. Tu peux l’ajouter dans l’onglet « Carte ».', yes: 'Commander sans photo', no: 'Ajouter ma photo', onYes: go });
      });
      paint();
    }
  });

  /* ======================================================================
     LA PAGE « CARTES » : les modèles à imprimer
     ====================================================================== */
  const host = () => document.getElementById('cardspage');

  /* Les titulaires d'exemple : une étudiante, un employé, un chauffeur */
  function samples() {
    const D = App.data, find = (list, id) => list.find(x => x.id === id);
    const aya = K.holder(Object.assign({}, find(D.students, 'e01')), 'student');
    const adama = K.holder(Object.assign({}, find(D.students, 'm01')), 'student');
    const ibrahim = K.holder(Object.assign({}, find(D.drivers, 'd1')), 'driver');
    return { 'nfc-soleil': aya, 'nfc-nuit': ibrahim, 'nfc-clair': adama, 'qr-soleil': adama, 'qr-nuit': aya, 'qr-clair': ibrahim, entreprise: adama };
  }

  function pageHtml() {
    const name = esc(App.config.appName), who = samples();
    const block = m => '<article class="cardsheet"><div class="cardsheet__pair"><figure>' + K.svg(m, 'recto', who[m.id]) + '<figcaption>Recto</figcaption></figure>' +
      '<figure>' + K.svg(m, 'verso', who[m.id]) + '<figcaption>Verso</figcaption></figure></div>' +
      '<h3>' + esc(m.name) + '</h3><p>' + (m.premium ? 'Pour l’offre entreprise : le logo de l’entreprise cliente en haut à droite, le poste du salarié sous son nom.'
        : m.tech === 'nfc' ? 'Sans contact. Le symbole des ondes au recto, la zone NFC au verso.' : 'Le QR code personnel au verso. Aucune puce : la moins chère à produire.') + '</p></article>';
    const spec = (a, b) => '<div><span>' + a + '</span><b>' + b + '</b></div>';

    return '<div class="pitch__bar"><span class="rowx" style="gap:10px">' + App.art.logo(34) + '<b>' + name + ', les cartes</b></span>' +
      '<button class="btn btn--dark btn--s" data-cards-close>' + icon('close', 18) + 'Fermer</button></div>' +
      '<div class="pitch__scroll"><div class="pitch__page">' +
      '<header class="cardshero"><h1>Une carte pour monter, même téléphone éteint.</h1>' +
      '<p>Chaque passager et chaque chauffeur peut avoir une carte physique, au format d’une carte bancaire. Le chauffeur la lit à la montée : sans contact (NFC) ou par son QR code.</p>' +
      '<a class="btn" href="cartes.html" target="_blank" rel="noopener" style="width:auto;padding:0 26px;display:inline-flex">' + icon('doc', 20) + 'Ouvrir la planche à imprimer</a></header>' +

      '<section><h2>Trois modèles NFC</h2><div class="cardsgrid">' + K.MODELS.filter(m => m.tech === 'nfc' && !m.premium).map(block).join('') + '</div></section>' +
      '<section><h2>Trois modèles QR code</h2><div class="cardsgrid">' + K.MODELS.filter(m => m.tech === 'qr').map(block).join('') + '</div></section>' +
      '<section><h2>Le modèle entreprise</h2><div class="cardsgrid cardsgrid--one">' + K.MODELS.filter(m => m.premium).map(block).join('') + '</div></section>' +

      '<section><h2>Pour l’imprimeur</h2><div class="cardspec">' +
      spec('Format fini', '85,6 × 54 mm') + spec('Coins arrondis', 'rayon 3 mm') + spec('Fond perdu', '3 mm tout autour') +
      spec('Fichier', 'PDF vectoriel, recto puis verso') + spec('Couleurs', 'jaune #FFC72C, noir, blanc') + spec('Support', 'PVC 0,76 mm, à confirmer') + '</div>' +
      '<p class="pitch__note">Sur chaque carte : le logo, le nom et la photo du titulaire, le type (étudiant, employé, chauffeur), l’établissement ou l’entreprise, le numéro de carte et la date de validité. Les noms et les numéros sont des exemples. Dans la maquette, la photo est remplacée par les initiales.</p></section>' +

      '<footer class="pitch__foot"><button class="btn" data-cards-close style="width:auto;padding:0 26px">Revenir à la maquette</button></footer>' +
      '</div></div>';
  }

  App.cardsPage = {
    open() {
      const el = host();
      ui.closeAll();
      if (App.pitch) App.pitch.close();
      el.innerHTML = pageHtml();
      el.hidden = false;
      void el.offsetWidth;
      el.classList.add('is-open');
      el.querySelector('.pitch__scroll').scrollTop = 0;
    },
    close() {
      const el = host();
      if (el.hidden) return;
      el.classList.remove('is-open');
      setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 300);
    }
  };

  host().addEventListener('click', e => { if (e.target.closest('[data-cards-close]')) App.cardsPage.close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') App.cardsPage.close(); });
})();
