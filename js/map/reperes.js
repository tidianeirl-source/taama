/* ==========================================================================
   LES REPÈRES DE LA VILLE
   La carte dessine tous les bâtiments d'Abidjan à partir de leur contour réel
   (OpenStreetMap), mais sans savoir à quoi ils ressemblent. Ici, on indique
   à la main les endroits qui comptent, pour qu'on les reconnaisse :

   App.reperes.list   des bâtiments connus, modelés un par un.
                      at : la position du bâtiment sur la carte, en mètres
                      (même repère que le reste de la carte). Le dessin part
                      du vrai contour du bâtiment trouvé à cet endroit.
   App.reperes.zones  des campus : tous leurs grands bâtiments prennent les
                      mêmes couleurs chaudes, pour que le campus se détache.

   Les formes sont dessinées dans js/map/mesh.js (cherche « REPÈRES »).
   Positions, tailles et orientations viennent d'OpenStreetMap et de
   Wikipédia. Les formes sont simplifiées. Les couleurs viennent de photos de Wikimedia
   Commons (stade orange à toit blanc, Pyramide en béton brun, aérogare blanche) :
   ressemblants, pas exacts au mètre. Pour en ajouter un, copie une ligne et change « at ».
   ========================================================================== */

App.reperes = {
  list: [
    // La cathédrale Saint-Paul du Plateau : la nef en triangle, pointe au nord, sous un toit en éventail…
    { id: 'cathedrale', name: 'Cathédrale Saint-Paul', at: [-4442, -315], model: 'cathedrale', tower: [-4428, -393] },
    // … et sa tour-croix de 70 m, un bâtiment à part juste au nord, reliée au toit par sept haubans
    { id: 'cathedrale-croix', name: 'Croix de la cathédrale Saint-Paul', at: [-4428, -393], r: 12, model: 'croix', h: 70, to: [-4442, -315] },
    // La mosquée du Plateau : coupole bleue et minaret
    { id: 'mosquee-plateau', name: 'Mosquée du Plateau', at: [-3960, 1177], model: 'mosquee' },
    // Le stade Félix Houphouët-Boigny : un ovale de 259 m tourné nord-nord-ouest, entièrement couvert depuis
    // sa rénovation, sièges aux couleurs nationales, piste d'athlétisme autour de la pelouse.
    // c : le centre du terrain ; a, b : demi-longueur et demi-largeur ; axis : la direction du grand axe
    { id: 'stade', name: 'Stade Félix Houphouët-Boigny', at: [-4259, 226], r: 40, model: 'stade', c: [-4260, 196], a: 132, b: 104, axis: [.515, .857] },
    // L'Hôtel Ivoire, à Cocody : la tour blanche de 100 m à l'ouest du complexe, la barre de 14 étages à l'est
    // bar : le centre de la barre, puis sa direction
    { id: 'hotel-ivoire', name: 'Hôtel Ivoire', at: [-2769, 378], r: 40, model: 'hotel', tower: [-2852, 354], bar: [-2707, 388, .99, .139] },
    // La Pyramide, au Plateau : une pyramide tronquée de 62 m sur un plan en triangle
    { id: 'pyramide', name: 'La Pyramide', at: [-4045, 852], model: 'pyramide', h: 62 },
    // L'aéroport Félix Houphouët-Boigny, à Port-Bouët : l'aérogare, allongée comme la piste (axis),
    // deux avions côté tarmac (à l'est), et la tour de contrôle, 230 m plus au nord
    { id: 'aeroport', name: 'Aéroport Félix Houphouët-Boigny', at: [5262, 8356], r: 40, model: 'aerogare', axis: [.391, -.921] },
    { id: 'aeroport-tour', name: 'Tour de contrôle de l’aéroport', at: [5377, 8154], r: 6, model: 'controle' },
    // Deux grandes tours du Plateau, aux façades vitrées couleur bronze : la plus haute du quartier
    // administratif (112 m) et le siège de la Banque africaine de développement (94 m)
    { id: 'tour-plateau', name: 'Tour du quartier administratif', at: [-4778, -259], model: 'tour', wall: '#B58E6B', roof: '#8A6B50' },
    { id: 'bad', name: 'Banque africaine de développement', at: [-4669, -166], model: 'tour', wall: '#B58E6B', roof: '#8A6B50' }
  ],

  zones: [
    { id: 'ufhb', name: 'Université Félix Houphouët-Boigny', at: [-1354, -1795], r: 560, min: 300 },
    { id: 'una', name: 'Université Nangui Abrogoua', at: [-4524, -6821], r: 330, min: 300 },
    { id: 'iugb', name: 'IUGB, Grand-Bassam', at: [25844, 12628], r: 270, min: 200 },
    { id: 'iit', name: 'IIT, VITIB de Grand-Bassam', at: [24560, 11030], r: 240, min: 200 }
  ],
  // Les couleurs d'un campus : murs sable, toits de tuile
  campus: { wall: ['#F6E7CB', '#F1DCBA', '#F8EDD8', '#EFD3A8'], roof: ['#C96F4E', '#D58562', '#B9603F', '#CF7A58'] },
  // Les grandes tours (50 m et plus) : verre bleuté, bronze ou béton clair, comme au Plateau
  tall: ['#9DB9DA', '#C7A98A', '#F4F1EA', '#8FA3B8', '#B4CBE6', '#D9C3A6']
};
