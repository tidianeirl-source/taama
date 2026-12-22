/* ==========================================================================
   VÉRIFICATION D'IDENTITÉ
   Un seul écran « kyc » affiche les étapes une par une, avec une barre de
   progression. La liste des étapes dépend du profil (étudiant, employé ou chauffeur).
   L'appareil photo et la galerie sont simulés.
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const L = App.logic;
  const S = () => App.state;
  const acc = () => S()[S().role];

  const COMMUNES = ['Cocody', 'Yopougon', 'Abobo', 'Adjamé', 'Koumassi', 'Marcory', 'Port-Bouët', 'Bingerville', 'Grand-Bassam'];
  const NIVEAUX = ['Licence 1', 'Licence 2', 'Licence 3', 'Master 1', 'Master 2'];

  /* La liste des étapes, selon le profil */
  function steps(role) {
    const docs = L.docs(role, acc());
    const doc = id => ({ type: 'doc', doc: docs.find(d => d.id === id) });
    // Employé : identité, travail, badge (ou carte professionnelle, ou attestation), selfie, quartier
    if (role === 'student' && L.isEmployee(acc())) return [
      { type: 'form', form: 'identite', title: 'Ton identité', short: 'Identité' },
      { type: 'form', form: 'travail', title: 'Ton travail', short: 'Entreprise, poste et lieu de travail' },
      doc('badge'), doc('selfie'),
      { type: 'form', form: 'quartier', title: 'Ton quartier', short: 'Quartier' },
      { type: 'summary' }
    ];
    if (role === 'student') return [
      { type: 'form', form: 'identite', title: 'Ton identité', short: 'Identité' },
      { type: 'form', form: 'etudes', title: 'Tes études', short: 'Études' },
      doc('carte_recto'), doc('carte_verso'), doc('selfie'),
      { type: 'form', form: 'quartier', title: 'Ton quartier', short: 'Quartier' },
      { type: 'summary' }
    ];
    return [
      { type: 'form', form: 'identite', title: 'Ton identité', short: 'Identité' },
      doc('cni_recto'), doc('cni_verso'), doc('permis'), doc('carte_grise'), doc('assurance'), doc('visite'),
      doc('car_avant'), doc('car_arriere'), doc('car_interieur'),
      { type: 'form', form: 'vehicule', title: 'Ton minicar', short: 'Minicar, plaque et places' },
      doc('selfie'),
      { type: 'summary' }
    ];
  }

  function nearRelays(commune) {
    const list = App.data.relays.filter(r => r.commune === commune);
    return list.length ? list : App.data.relays.slice(0, 2);
  }

  /* ---------- Contenu des étapes « formulaire » ---------- */
  function formHtml(form, a) {
    if (form === 'identite') return '<div class="stack">' +
      ui.field({ label: 'Nom', id: 'f-nom', value: a.nom, attrs: 'autocomplete="family-name"' }) +
      ui.field({ label: 'Prénom', id: 'f-prenom', value: a.prenom, attrs: 'autocomplete="given-name"' }) +
      (S().role === 'student' ? ui.field({ label: 'Date de naissance', id: 'f-birth', type: 'date', value: a.birth }) : '') +
      '</div>' + ui.note('Écris ton nom comme sur ta pièce d’identité.', '', 'info').replace('class="note', 'style="margin-top:16px" class="note');

    // Le champ « destination » ouvre la recherche par nom ou par sigle (js/ui/picker.js)
    const place = (label, kind) => '<div class="field"><span class="field__label">' + label + '</span>' +
      '<button type="button" class="pickfield" data-act="place" data-kind="' + kind + '">' + icon('search', 18) +
      '<span class="pickfield__val">' + esc(a.univOther || (L.univ(a.univ) || {}).name || 'Choisir dans la liste') + '</span>' + icon('chevron', 18) + '</button></div>';

    if (form === 'travail') return '<div class="stack">' +
      ui.field({ label: 'Entreprise', id: 'f-entreprise', value: a.entreprise, placeholder: 'Exemple : Nimba Conseil' }) +
      ui.field({ label: 'Poste', id: 'f-poste', value: a.poste, placeholder: 'Exemple : Comptable' }) +
      place('Lieu de travail', 'zone') + '</div>' +
      ui.note('À l’étape suivante, tu prends en photo ton badge ou ta carte professionnelle. Sans badge, une attestation de travail suffit.', '', 'info').replace('class="note', 'style="margin-top:16px" class="note');

    if (form === 'etudes') return '<div class="stack">' +
      place('Université ou grande école', 'school') +
      ui.field({ label: 'Filière', id: 'f-filiere', value: a.filiere }) +
      ui.select({ label: 'Niveau', id: 'f-niveau', value: a.niveau, options: NIVEAUX }) + '</div>';

    if (form === 'quartier') {
      const commune = a.commune || 'Cocody';
      return '<div class="stack">' +
        ui.select({ label: 'Commune', id: 'f-commune', value: commune, options: COMMUNES }) +
        ui.field({ label: 'Quartier', id: 'f-quartier', value: a.quartier, placeholder: 'Exemple : Riviera Palmeraie' }) + '</div>' +
        '<p class="small muted" style="margin:12px 0 18px">Pas besoin de ton adresse exacte : le quartier suffit pour trouver les points relais proches.</p>' +
        '<div class="card" id="near"></div>';
    }

    // vehicule
    return '<div class="stack">' +
      ui.field({ label: 'Plaque d’immatriculation', id: 'f-plate', value: a.plate, attrs: 'autocapitalize="characters"' }) +
      ui.field({ label: 'Modèle du minicar', id: 'f-vehicle', value: a.vehicle }) +
      '<div class="field"><span class="field__label">Nombre de places pour les passagers</span><div class="card rowx rowx--between">' +
      '<span class="muted">Sans compter le chauffeur</span><div class="stepper"><button class="iconbtn iconbtn--soft" data-act="less" aria-label="Moins">' + icon('minus') + '</button>' +
      '<span class="stepper__val" id="f-seats">' + a.seats + '</span><button class="iconbtn iconbtn--soft" data-act="more" aria-label="Plus">' + icon('plus') + '</button></div></div></div></div>';
  }

  /* Enregistre les champs d'une étape « formulaire ». Renvoie un message si quelque chose manque. */
  function saveForm(form, ctx, a) {
    const val = id => { const el = ctx.$('#' + id); return el ? el.value.trim() : ''; };
    if (form === 'identite') {
      if (!val('f-nom') || !val('f-prenom')) return 'Indique ton nom et ton prénom';
      a.nom = val('f-nom'); a.prenom = val('f-prenom');
      if (ctx.$('#f-birth')) { if (!val('f-birth')) return 'Indique ta date de naissance'; a.birth = val('f-birth'); }
    } else if (form === 'etudes') {
      if (!val('f-filiere')) return 'Indique ta filière';
      a.filiere = val('f-filiere'); a.niveau = val('f-niveau');          // l'université est déjà enregistrée par la recherche
    } else if (form === 'travail') {
      if (!val('f-entreprise')) return 'Indique le nom de ton entreprise';
      if (!val('f-poste')) return 'Indique ton poste';
      a.entreprise = val('f-entreprise'); a.poste = val('f-poste');
    } else if (form === 'quartier') {
      if (!val('f-quartier')) return 'Indique ton quartier';
      a.commune = val('f-commune'); a.quartier = val('f-quartier');
    } else {
      if (!val('f-plate')) return 'Indique la plaque du minicar';
      a.plate = val('f-plate').toUpperCase(); a.vehicle = val('f-vehicle') || 'Minicar';
      a.seats = Number(ctx.$('#f-seats').textContent);
    }
    return '';
  }

  /* ---------- Contenu d'une étape « document » ---------- */
  function docHtml(doc, a) {
    const done = a.docs && a.docs[doc.id];
    return '<h1 class="h1">' + esc(doc.label) + '</h1><p class="lead" style="margin:8px 0 22px">' + esc(doc.tip) + '</p>' +
      '<div class="docframe' + (done ? ' is-done' : '') + (doc.kind === 'selfie' ? ' docframe--selfie' : '') + '">' +
      (done ? App.art.doc(doc.kind, a) + '<span class="chip chip--ok docframe__chip">' + icon('check', 14) + 'Photo enregistrée</span>'
        : '<span class="docframe__empty">' + icon(doc.kind === 'selfie' ? 'user' : 'camera', 34) + '<span>Aucune photo pour l’instant</span></span>') +
      '</div>';
  }

  /* Appareil photo simulé : un cadre guide, un déclencheur, puis l'aperçu */
  function openCamera(doc, a, onDone) {
    const guide = '<div class="cam__guide cam__guide--' + doc.kind + '"></div>';
    ui.modal(
      '<div class="cam"><div class="cam__top"><button class="iconbtn iconbtn--flat" data-close aria-label="Fermer">' + icon('close', 24) + '</button><b>' + esc(doc.label) + '</b><span style="width:44px"></span></div>' +
      '<div class="cam__view">' + guide + '<p class="cam__hint">' + (doc.kind === 'selfie' ? 'Place ton visage dans l’ovale' : 'Place le document dans le cadre') + '</p></div>' +
      '<div class="cam__bar"><button class="cam__shutter" data-act="shoot" aria-label="Prendre la photo"></button></div></div>',
      {
        full: true, cls: 'modal--cam',
        actions: {
          shoot(btn, m) {
            const view = m.$('.cam__view');
            view.insertAdjacentHTML('beforeend', '<div class="cam__flash"></div>');
            m.$('.cam__guide').innerHTML = App.art.doc(doc.kind, a);
            m.$('.cam__guide').classList.add('is-shot');
            m.$('.cam__hint').textContent = 'La photo est-elle nette et lisible ?';
            m.$('.cam__bar').innerHTML = '<button class="btn btn--soft" data-act="retry">Reprendre</button><button class="btn" data-act="use">Utiliser cette photo</button>';
          },
          retry(btn, m) { m.close(); openCamera(doc, a, onDone); },
          use(btn, m) { m.close(); onDone(); }
        }
      }
    );
  }

  /* Galerie simulée */
  function openGallery(doc, a, onDone) {
    const kinds = [doc.kind, 'paper', 'car', 'card', 'selfie', 'paper'];
    ui.modal(
      '<h2 class="h2">Choisis une photo</h2><p class="muted small" style="margin:4px 0 14px">Galerie du téléphone (simulée)</p>' +
      '<div class="gallery">' + kinds.map((k, i) => '<button data-act="pick" aria-label="Photo ' + (i + 1) + '">' + App.art.doc(k, a) + (i === 0 ? '<span class="chip chip--dark">Récente</span>' : '') + '</button>').join('') + '</div>' +
      '<button class="btn btn--soft mt" data-close>Annuler</button>',
      { actions: { pick(btn, m) { m.close(); onDone(); } } }
    );
  }

  /* ---------- L'écran des étapes ---------- */
  App.screen('kyc', {
    render(ctx) {
      const role = S().role, a = acc();
      a.docs = a.docs || {};

      // Cas particulier : renvoyer un seul document refusé
      if (ctx.params.resend) {
        const doc = L.docs(role, a).find(d => d.id === ctx.params.resend);
        const done = a.docs[doc.id] === 'new';
        return ui.head('Document à renvoyer') + '<div class="body">' + docHtml(doc, { docs: done ? a.docs : {}, id: a.id, prenom: a.prenom, nom: a.nom, g: a.g }) + '</div>' +
          '<div class="foot">' + (done ? '<button class="btn" data-act="resend">Renvoyer le document</button><button class="btn btn--text" data-act="camera">Reprendre la photo</button>'
            : '<button class="btn" data-act="camera">' + icon('camera', 20) + 'Prendre une photo</button><button class="btn btn--soft" data-act="gallery">' + icon('image', 20) + 'Importer depuis la galerie</button>') + '</div>';
      }

      const list = steps(role), i = ctx.params.step === 'last' ? list.length - 1 : Number(ctx.params.step) || 0, step = list[i];
      const top = '<header class="head">' +
        (i === 0 ? '<button class="iconbtn iconbtn--flat" data-act="later" aria-label="Fermer">' + icon('close', 24) + '</button>' : '<button class="iconbtn iconbtn--flat" data-back aria-label="Étape précédente">' + icon('back', 24) + '</button>') +
        '<h1 class="head__title">Vérification</h1><button class="btn btn--text" data-act="later" style="width:auto;font-size:14px;padding:0 10px">Plus tard</button></header>' +
        '<div class="kyc__progress"><div class="progress"><i style="width:' + Math.round((i + 1) / list.length * 100) + '%"></i></div>' +
        '<span class="small muted">Étape ' + (i + 1) + ' sur ' + list.length + '</span></div>';

      if (step.type === 'form') return top +
        '<div class="body"><h1 class="h1" style="margin-bottom:20px">' + step.title + '</h1>' + formHtml(step.form, a) + '</div>' +
        '<div class="foot foot--nav">' + (i > 0 ? '<button class="navback" data-back aria-label="Étape précédente">' + icon('back', 22) + '</button>' : '<span></span>') +
        '<button class="btn btn--next" data-act="next">Suivant' + icon('arrow', 20) + '</button></div>';

      if (step.type === 'doc') {
        const done = a.docs[step.doc.id];
        return top + '<div class="body">' + docHtml(step.doc, a) + '</div><div class="foot">' +
          (done ? '<button class="btn" data-act="next">Continuer</button><button class="btn btn--text" data-act="camera">Reprendre la photo</button>'
            : '<button class="btn" data-act="camera">' + icon('camera', 20) + 'Prendre une photo</button><button class="btn btn--soft" data-act="gallery">' + icon('image', 20) + 'Importer depuis la galerie</button>') + '</div>';
      }

      // Récapitulatif
      const rows = list.filter(s => s.type !== 'summary').map(s => {
        const ok = s.type === 'form' || a.docs[s.doc.id];
        return ui.row({ icon: ok ? 'check' : 'alert', tone: ok ? 'ok' : 'warn', title: s.type === 'form' ? s.short: s.doc.label, sub: ok ? (s.type === 'form' ? 'Renseigné' : 'Photo enregistrée') : 'Photo manquante' });
      }).join('');
      return top + '<div class="body"><h1 class="h1">Tout est prêt ?</h1><p class="lead" style="margin:8px 0 12px">Vérifie la liste, puis envoie ton dossier.</p>' + rows +
        '<p class="small muted" style="margin-top:14px">En envoyant, tu confirmes que ces informations sont exactes. Tes documents servent uniquement à vérifier ton identité.</p></div>' +
        '<div class="foot"><button class="btn" data-act="submit">Envoyer pour vérification</button></div>';
    },

    mount(ctx) {
      const role = S().role, a = acc();
      const list = steps(role), i = ctx.params.step === 'last' ? list.length - 1 : Number(ctx.params.step) || 0, step = list[i];
      const resendDoc = ctx.params.resend ? L.docs(role, a).find(d => d.id === ctx.params.resend) : null;
      const doc = resendDoc || (step && step.doc);

      const captured = () => {
        a.docs[doc.id] = resendDoc ? 'new' : true;
        App.store.save();
        ctx.refresh();   // la photo s'affiche avec sa pastille « Photo enregistrée »
      };

      ctx.on('later', () => ui.confirm({
        title: 'Continuer plus tard ?', icon: 'clock',
        text: 'Tu peux déjà explorer l’application. ' + (role === 'student' ? 'Pour t’abonner à une ligne' : 'Pour publier une ligne') + ', il faudra terminer la vérification.',
        yes: 'Explorer l’application', no: 'Rester ici',
        onYes() { App.go(App.homeScreen(), {}, { root: true }); }
      }));
      // Choisir son école ou son lieu de travail : recherche par nom ou sigle, ou « pas dans la liste »
      ctx.on('place', btn => ui.pickPlace({
        kind: btn.dataset.kind,
        onPick(u, other) {
          a.univ = u.id; a.univOther = other || '';
          App.store.save();
          btn.querySelector('.pickfield__val').textContent = other || u.name;
        }
      }));
      ctx.on('camera', () => openCamera(doc, a, captured));
      ctx.on('gallery', () => openGallery(doc, a, captured));
      ctx.on('less', () => { const el = ctx.$('#f-seats'); el.textContent = Math.max(6, Number(el.textContent) - 1); });
      ctx.on('more', () => { const el = ctx.$('#f-seats'); el.textContent = Math.min(30, Number(el.textContent) + 1); });

      ctx.on('next', () => {
        if (step.type === 'form') {
          const error = saveForm(step.form, ctx, a);
          if (error) { ui.toast(error, 'alert'); return; }
          App.store.save();
        }
        App.go('kyc', { step: i + 1 });
      });

      const send = btn => {
        btn.disabled = true; btn.textContent = 'Envoi du dossier…';
        App.api.submitKyc(role).then(() => App.go('kyc.pending', {}, { root: true, anim: 'push' }));
      };
      ctx.on('submit', btn => {
        const missing = L.docs(role, a).filter(d => !a.docs[d.id]);
        if (missing.length) { ui.toast('Il manque : ' + missing[0].label, 'alert'); return; }
        send(btn);
      });
      ctx.on('resend', send);

      // Étape « quartier » : affiche les points relais proches de la commune choisie
      const near = ctx.$('#near');
      if (near) {
        const paint = () => {
          const rel = nearRelays(ctx.$('#f-commune').value);
          near.innerHTML = '<b>' + rel.length + ' point' + (rel.length > 1 ? 's' : '') + ' relais près de toi</b>' +
            rel.map(r => '<div class="rowx small" style="margin-top:8px">' + icon('pin', 17) + '<span>' + esc(r.name) + '</span></div>').join('');
        };
        ctx.$('#f-commune').addEventListener('change', paint);
        paint();
      }
    }
  });

  /* ---------- Vérification en cours, compte validé, ou document à renvoyer ---------- */
  App.screen('kyc.pending', {
    live: true,
    render() {
      const role = S().role, a = acc();
      const canBack = App.router.depth > 1;
      const head = canBack ? ui.head('') : '<header class="head"></header>';
      const explore = '<button class="btn btn--soft" data-go="' + App.homeScreen() + '" data-root>' + (role === 'student' ? 'Explorer les lignes en attendant' : 'Préparer mes lignes en attendant') + '</button>';

      if (a.verif === 'approved') return head + '<div class="body center verif">' + App.art.illus('succes') +
        '<h1 class="h1">Compte validé</h1><p class="lead">' + (role === 'student' ? 'Tes documents sont vérifiés. Tu peux maintenant t’abonner à une ligne.' : 'Tes documents sont vérifiés. Tu peux maintenant publier tes lignes.') + '</p>' +
        '<div style="margin-top:10px">' + ui.verified(role === 'student' ? (L.isEmployee(a) ? 'Profil employé vérifié' : 'Profil étudiant vérifié') : 'Profil chauffeur vérifié') + '</div></div>' +
        '<div class="foot"><button class="btn" data-go="' + App.homeScreen() + '" data-root>' + (role === 'student' ? 'Trouver ma ligne' : 'Aller à l’accueil') + '</button></div>';

      if (a.verif === 'rejected') {
        const doc = L.docs(role, a).find(d => d.id === a.rejectedDoc);
        return head + '<div class="body verif"><span class="row__icon row__icon--warn" style="width:64px;height:64px;border-radius:20px">' + icon('alert', 30) + '</span>' +
          '<h1 class="h1" style="margin-top:18px">Un document est à renvoyer</h1><p class="lead">Le reste de ton dossier est bon. Il manque seulement une photo plus nette.</p>' +
          '<div class="card card--line" style="margin-top:18px"><div class="rowx"><div class="docthumb">' + App.art.doc(doc.kind, a) + '</div><div class="grow"><b>' + esc(doc.label) + '</b>' +
          '<span class="small muted" style="display:block">La photo est floue : on ne peut pas lire le texte.</span></div></div></div></div>' +
          '<div class="foot"><button class="btn" data-go="kyc" data-resend="' + doc.id + '">Reprendre la photo</button>' + explore + '</div>';
      }

      if (a.verif === 'none') return head + '<div class="body center verif">' + App.art.illus('verification') +
        '<h1 class="h1">Termine la vérification</h1><p class="lead">Quelques photos de tes documents, et ton compte est prêt.</p></div>' +
        '<div class="foot"><button class="btn" data-go="kyc" data-step="0">Reprendre la vérification</button>' + explore + '</div>';

      return head + '<div class="body center verif">' + App.art.illus('verification') +
        '<h1 class="h1">Vérification en cours</h1><p class="lead">On vérifie tes documents. Tu reçois une notification dès que ton compte est validé, en général en moins de 24 heures.</p>' +
        '<ul class="checks checks--steps"><li class="is-ok">Documents reçus</li><li class="is-run">Contrôle des documents</li><li>Validation du compte</li></ul></div>' +
        '<div class="foot">' + explore + '</div>';
    }
  });
})();
