/* ==========================================================================
   CHOISIR UNE DESTINATION (école ou zone de travail)
   Une fenêtre plein écran avec un champ de recherche. On trouve un lieu par
   son nom (« Nangui »), son sigle (« UNA », « ufhb ») ou sa commune
   (« Yopougon »). Tout en bas : « Mon établissement n'est pas dans la liste ».

   Utilisation :
     App.ui.pickPlace({
       kind: 'school' | 'zone' | rien (tout),
       onPick(lieu, autreNom) { ... }     // autreNom : rempli si la personne a écrit un lieu absent de la liste
     });
   ========================================================================== */

(function () {
  const U = App.util;
  const esc = U.esc;
  const icon = App.icon;
  const ui = App.ui;
  const L = App.logic;

  /* « Félix Houphouët-Boigny » → « felix houphouet boigny » : on cherche sans accents ni majuscules */
  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'\-,.()]/g, ' ');
  /* Le sigle fabriqué avec les initiales : « Université Nangui Abrogoua » → « una » */
  const initials = name => plain(name).split(/\s+/).filter(w => w.length > 2).map(w => w[0]).join('');

  ui.pickPlace = function (opts) {
    opts = opts || {};
    const zone = opts.kind === 'zone';
    const all = L.places().filter(u => !opts.kind || zone === L.isZone(u))
      .map(u => ({ u, text: plain([u.short, u.name, u.commune].join(' ')) + ' ' + initials(u.name) }));
    const what = zone ? 'zone de travail' : opts.kind === 'school' ? 'établissement' : 'lieu';

    function listHtml(q) {
      const words = plain(q).split(/\s+/).filter(Boolean);
      const found = all.filter(x => words.every(w => x.text.includes(w)));
      if (!found.length) return '<div class="empty" style="padding:34px 0 10px">' + icon('search', 34) + '<b>Aucun résultat pour « ' + esc(q) + ' »</b>' +
        '<span>Vérifie l’orthographe, ou ajoute ton ' + what + ' avec le bouton en bas.</span></div>';
      return found.map(x => ui.row({
        icon: L.isZone(x.u) ? 'brief' : 'cap',
        title: esc(x.u.name),
        sub: esc(x.u.short) + (x.u.commune ? ', ' + esc(x.u.commune) : '') + (x.u.approx ? '<br><span style="color:var(--warn)">Adresse du site à confirmer</span>' : ''),
        attrs: 'data-act="pick" data-id="' + x.u.id + '"', chevron: false
      })).join('');
    }

    const m = ui.modal(
      '<div class="pick"><div class="pick__top"><button class="iconbtn iconbtn--flat" data-close aria-label="Fermer">' + icon('close', 24) + '</button>' +
      '<b>' + (zone ? 'Ton lieu de travail' : opts.kind === 'school' ? 'Ton établissement' : 'Où vas-tu ?') + '</b><span style="width:44px"></span></div>' +
      '<div class="searchbar">' + icon('search', 20) + '<input id="pk-q" type="search" placeholder="Nom ou sigle : UFHB, Nangui, Plateau…" aria-label="Rechercher par nom ou par sigle" autocomplete="off"></div>' +
      '<p class="small muted" id="pk-count" style="margin:10px 2px 2px"></p>' +
      '<div class="pick__list" id="pk-list"></div>' +
      '<div class="pick__foot"><button class="btn btn--soft" data-act="other">' + icon('plus', 20) + (zone ? 'Ma zone n’est pas dans la liste' : 'Mon établissement n’est pas dans la liste') + '</button></div></div>',
      {
        full: true, cls: 'modal--pick',
        actions: {
          pick(btn, mod) { mod.close(); opts.onPick(L.univ(btn.dataset.id), ''); },

          /* Le lieu manque : on demande son nom et sa commune, et on enregistre la demande */
          other(btn, mod) {
            const typed = mod.$('#pk-q') ? mod.$('#pk-q').value.trim() : '';
            mod.set('<div class="pick"><div class="pick__top"><button class="iconbtn iconbtn--flat" data-close aria-label="Fermer">' + icon('close', 24) + '</button><b>Ajouter un ' + what + '</b><span style="width:44px"></span></div>' +
              '<p class="lead" style="margin:6px 0 18px">Écris son nom : on l’ajoute à la liste après vérification, en général sous 48 heures. Tu peux continuer ton inscription tout de suite.</p>' +
              '<div class="stack">' + ui.field({ label: 'Nom complet', id: 'pk-name', value: typed, placeholder: zone ? 'Exemple : Zone industrielle de Koumassi' : 'Exemple : Institut supérieur de Bassam' }) +
              ui.field({ label: 'Commune ou quartier', id: 'pk-commune', value: '', placeholder: 'Exemple : Cocody' }) + '</div>' +
              '<div class="pick__foot"><button class="btn" data-act="send">Envoyer la demande</button></div></div>');
          },
          send(btn, mod) {
            const name = mod.$('#pk-name').value.trim();
            if (name.length < 3) return ui.toast('Écris le nom du ' + what, 'alert');
            App.state.placeRequests.push({ name: name, commune: mod.$('#pk-commune').value.trim(), kind: opts.kind || 'place', when: 'Aujourd’hui' });
            App.store.save();
            mod.close();
            ui.toast('Demande envoyée : ' + name);
            opts.onPick(L.univ('autre'), name);
          }
        }
      });

    const paint = () => {
      const q = m.$('#pk-q').value.trim();
      m.$('#pk-list').innerHTML = listHtml(q);
      m.$('#pk-count').textContent = q ? '' : all.length + (zone ? ' zones de travail' : opts.kind === 'school' ? ' universités et grandes écoles, campus par campus' : ' écoles et zones de travail');
    };
    m.$('#pk-q').addEventListener('input', paint);
    paint();
    return m;
  };
})();
