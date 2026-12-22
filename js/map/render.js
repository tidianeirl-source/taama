/* ==========================================================================
   LE DESSIN DE LA VILLE EN 3D
   App.Scene(canvas) dessine une image de la ville, dans cet ordre :
     1. le ciel, puis le sol : terre, verdure, sable, eau
     2. les routes, les ombres des bâtiments, les trajets
     3. les bâtiments (murs, fenêtres, toits), les arbres, les voitures
     4. les minicars, toujours visibles par-dessus le reste
   Chaque « programme » ci-dessous a deux parties : la première place les
   points à l'écran, la seconde choisit la couleur de chaque pixel (lumière du
   soleil, fenêtres, brume au loin…).
   Les ambiances (jour, aube, nuit) sont à la fin du fichier : App.Scene.look().
   ========================================================================== */

(function () {
  const X = App.glx, G = App.geo, M = App.mesh;
  const DEG = Math.PI / 180;
  const BLOCK = 512;
  const ZOOM_CITY = .42;                           // en dessous de ce zoom, on ne montre plus les bâtiments
  const ZOOM_DETAIL = 1.2;                         // au-dessus, les bâtiments proches ont tous leurs détails
  const MIN_PX = [1.5, 1.3, 1.1, .8, .55, .3, .25, .2, .25];   // largeur minimale d'une route à l'écran, par classe

  const FOG = 'uniform vec3 uFogCol; uniform vec2 uFog; varying float vDepth;\n' +
    'vec3 fogged(vec3 c) { return mix(c, uFogCol, smoothstep(uFog.x, uFog.y, vDepth)); }\n';

  const SRC = {
    /* --- une surface plate d'une seule couleur (terre, verdure, sable, ombres) --- */
    flat: [['aPos'],
      'attribute vec2 aPos; uniform mat4 uM; uniform vec4 uRect; varying float vDepth; varying vec2 vW;\n' +
      'void main() { vW = uRect.xy + aPos * uRect.zw; gl_Position = uM * vec4(vW, 0.0, 1.0); vDepth = gl_Position.w; }',
      FOG + 'uniform vec4 uColor;\n' +
      'void main() { float f = smoothstep(uFog.x, uFog.y, vDepth); gl_FragColor = vec4(mix(uColor.rgb, uFogCol, f), uColor.a * (1.0 - f * step(uColor.a, .99))); }'],

    /* --- l'eau : des vaguelettes de près, le reflet du soleil de loin --- */
    water: [['aPos'],
      'attribute vec2 aPos; uniform mat4 uM; uniform vec4 uRect; varying float vDepth; varying vec2 vW;\n' +
      'void main() { vW = uRect.xy + aPos * uRect.zw; gl_Position = uM * vec4(vW, 0.0, 1.0); vDepth = gl_Position.w; }',
      FOG + 'uniform vec3 uWater, uReflet, uEye, uSun, uGlintCol; uniform float uTime, uFocal, uGlint; varying vec2 vW;\n' +
      'void main() {\n' +
      '  vec3 V = normalize(vec3(vW, 0.0) - uEye);\n' +
      '  float near = clamp((uFocal * 5.0 / vDepth - 3.0) / 6.0, 0.0, 1.0);\n' +
      '  float w1 = dot(vW, vec2(1.1, .5)) + uTime * 1.3, w2 = dot(vW, vec2(-.4, 1.3)) - uTime * 1.6, w3 = dot(vW, vec2(.21, -.13)) + uTime * .7;\n' +
      '  vec2 g = vec2(1.1, .5) * cos(w1) + vec2(-.4, 1.3) * cos(w2) + vec2(.21, -.13) * 2.0 * cos(w3);\n' +
      '  vec3 n = normalize(vec3(-g * .09 * near, 1.0));\n' +
      '  float graze = pow(1.0 - max(-V.z, 0.0), 3.0);\n' +
      '  vec3 col = mix(uWater, uReflet, graze * .7) * (1.0 + (n.x - n.y) * .5);\n' +
      '  float spec = pow(max(dot(reflect(V, n), uSun), 0.0), mix(18.0, 140.0, near));\n' +
      '  col += uGlintCol * spec * uGlint;\n' +
      '  gl_FragColor = vec4(fogged(col), 1.0);\n' +
      '}'],

    /* --- le pochoir : on ne dessine rien, on compte seulement les recouvrements --- */
    stencil: [['aPos'],
      'attribute vec2 aPos; uniform mat4 uM; void main() { gl_Position = uM * vec4(aPos, 0.0, 1.0); }',
      'void main() { gl_FragColor = vec4(0.0); }'],

    /* --- les routes : des rubans dont la largeur ne descend jamais sous quelques pixels --- */
    road: [['aPos', 'aNorm', 'aDC'],
      'attribute vec2 aPos; attribute vec2 aNorm; attribute vec2 aDC;\n' +
      'uniform mat4 uM; uniform float uHalf[9]; uniform float uMinPx[9]; uniform vec4 uCol[9]; uniform float uFocal; uniform vec2 uGrow;\n' +
      'varying vec4 vCol; varying float vDepth; varying vec4 vT;\n' +
      'void main() {\n' +
      '  float c = floor(aDC.y * .5 + .01), side = aDC.y - c * 2.0 > .5 ? 1.0 : -1.0;\n' +
      '  int ci = int(c + .5);\n' +
      '  vec4 centre = uM * vec4(aPos, 0.0, 1.0);\n' +
      '  float ppm = uFocal / max(centre.w, .001);\n' +
      '  float hw = max(uHalf[ci], uMinPx[ci] / ppm) + uGrow.x + uGrow.y / ppm;\n' +
      '  gl_Position = uM * vec4(aPos + aNorm * (side * hw), 0.0, 1.0);\n' +
      '  vCol = uCol[ci]; vDepth = gl_Position.w; vT = vec4(side, aDC.x, hw * ppm, c < 3.5 ? 1.0 : 0.0);\n' +
      '}',
      FOG + 'uniform vec4 uMark; varying vec4 vCol; varying vec4 vT;\n' +
      'void main() {\n' +
      '  if (vCol.a < .01) discard;\n' +
      '  float line = clamp((.05 - abs(vT.x)) * vT.z + .5, 0.0, 1.0) * step(fract(vT.y / 9.0), .45);\n' +
      '  float m = line * uMark.a * vT.w * clamp((vT.z - 6.0) / 6.0, 0.0, 1.0);\n' +
      '  gl_FragColor = vec4(fogged(mix(vCol.rgb, uMark.rgb, m)), vCol.a);\n' +
      '}'],

    /* --- les trajets : toujours la même épaisseur à l'écran, pleins ou en pointillés --- */
    line: [['aPos', 'aNorm', 'aDC'],
      'attribute vec2 aPos; attribute vec2 aNorm; attribute vec2 aDC;\n' +
      'uniform mat4 uM; uniform float uFocal, uWidth; varying float vDepth; varying vec3 vT;\n' +
      'void main() {\n' +
      '  float side = aDC.y > .5 ? 1.0 : -1.0;\n' +
      '  vec4 centre = uM * vec4(aPos, 0.0, 1.0);\n' +
      '  float ppm = uFocal / max(centre.w, .001);\n' +
      '  gl_Position = uM * vec4(aPos + aNorm * (side * uWidth / ppm), 0.0, 1.0);\n' +
      '  vDepth = gl_Position.w; vT = vec3(side, aDC.x, ppm);\n' +
      '}',
      FOG + 'uniform vec4 uColor; uniform vec3 uDash; uniform float uWidth; varying vec3 vT;\n' +
      'void main() {\n' +
      '  if (vT.y > uDash.z) discard;\n' +
      '  float a = uColor.a;\n' +
      '  if (uDash.x > 0.0) {\n' +
      '    float ph = fract(vT.y / uDash.x) - .5;\n' +
      '    a *= clamp(uWidth - length(vec2(ph * uDash.x * vT.z, vT.x * uWidth)) + .5, 0.0, 1.0);\n' +
      '  }\n' +
      '  float f = smoothstep(uFog.x, uFog.y, vDepth);\n' +
      '  gl_FragColor = vec4(mix(uColor.rgb, uFogCol, f * .5), a * (1.0 - f * .7));\n' +
      '}'],

    /* --- les bâtiments : lumière du soleil, fenêtres, lumières la nuit --- */
    building: [['aPos', 'aNormal', 'aColor', 'aUV'],
      'attribute vec3 aPos; attribute vec4 aNormal; attribute vec4 aColor; attribute vec2 aUV;\n' +
      'uniform mat4 uM; uniform float uRise;\n' +
      'varying vec3 vColor; varying vec3 vN; varying vec4 vUV; varying float vDepth; varying float vSeed;\n' +
      'void main() {\n' +
      '  float z = aPos.z * uRise;\n' +
      '  gl_Position = uM * vec4(aPos.xy, z, 1.0);\n' +
      '  vN = aNormal.xyz; vSeed = aNormal.w; vColor = aColor.rgb;\n' +
      '  vUV = vec4(aUV / 64.0, z, floor(aColor.a * 255.0 + .5)); vDepth = gl_Position.w;\n' +
      '}',
      FOG + 'uniform vec3 uSun, uSunCol, uSky, uGlass, uLit; uniform float uNight, uFocal;\n' +
      'varying vec3 vColor; varying vec3 vN; varying vec4 vUV; varying float vSeed;\n' +
      'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
      'void main() {\n' +
      '  vec3 n = normalize(vN), base = vColor;\n' +
      '  float mat = vUV.w, wall = step(.5, mat), glow = 0.0;\n' +
      '  if (mat > .5 && mat < 2.5) {\n' +                                   // un mur à fenêtres
      '    vec2 id = floor(vUV.xy), c = fract(vUV.xy);\n' +
      '    vec2 lo = mat < 1.5 ? vec2(.27, .2) : vec2(.07, .1), hi = mat < 1.5 ? vec2(.73, .68) : vec2(.93, .86);\n' +
      '    float sharp = clamp(uFocal / vDepth * 1.1 - .9, 0.0, 1.0);\n' +   // de loin, les fenêtres se fondent dans le mur
      '    float inside = step(lo.x, c.x) * step(c.x, hi.x) * step(lo.y, c.y) * step(c.y, hi.y);\n' +
      '    float w = mix((hi.x - lo.x) * (hi.y - lo.y), inside, sharp);\n' +
      '    float r = hash(id + vSeed * 57.0);\n' +
      '    base = mix(base, uGlass * (.82 + .36 * r), w * (mat < 1.5 ? .82 : .92));\n' +
      '    glow = w * mix(.36, step(.64, r), sharp);\n' +                    // la nuit, une fenêtre sur trois est allumée
      '  }\n' +
      '  float hemi = .5 + .5 * n.z;\n' +
      '  vec3 light = uSky * mix(.78, 1.0, hemi) + uSunCol * max(dot(n, uSun), 0.0);\n' +
      '  float ao = mix(1.0, mix(.8, 1.0, clamp(vUV.z / 6.0, 0.0, 1.0)), wall);\n' +   // le pied des murs est un peu plus sombre
      '  vec3 col = base * light * ao;\n' +
      '  col += uLit * glow * uNight;\n' +
      '  col += vec3(1.0, .62, .32) * (uNight * wall * .15 * (1.0 - clamp(vUV.z / 10.0, 0.0, 1.0)));\n' +   // lueur des lampadaires
      '  gl_FragColor = vec4(fogged(col), 1.0);\n' +
      '}'],

    /* --- l'ombre des bâtiments : on couche chaque point au sol, dans la direction opposée au soleil --- */
    shadow: [['aPos'],
      'attribute vec3 aPos; uniform mat4 uM; uniform vec3 uShadow;\n' +
      'void main() { gl_Position = uM * vec4(aPos.xy + aPos.z * uShadow.z * uShadow.xy, 0.0, 1.0); }',
      'void main() { gl_FragColor = vec4(0.0); }'],

    /* --- les arbres : un disque tourné vers la caméra, éclairé comme une boule --- */
    tree: [['aTree', 'aCorner'],
      'attribute vec4 aTree; attribute vec3 aCorner; uniform mat4 uM; uniform vec3 uRight, uUp; uniform float uRise;\n' +
      'varying vec3 vC; varying float vDepth;\n' +
      'void main() {\n' +
      '  vec3 p = vec3(aTree.xy, aTree.z * uRise) + (uRight * aCorner.x + uUp * aCorner.y) * (aTree.w * uRise);\n' +
      '  gl_Position = uM * vec4(p, 1.0); vC = aCorner; vDepth = gl_Position.w;\n' +
      '}',
      FOG + 'uniform vec3 uRight, uUp, uBack, uSun, uTreeA, uTreeB; uniform float uSunK; varying vec3 vC;\n' +
      'void main() {\n' +
      '  vec2 c = vC.xy; float kind = floor(vC.z), s = fract(vC.z), a = atan(c.y, c.x), edge;\n' +
      '  if (kind > .5) edge = .32 + .68 * pow(abs(cos(a * 3.5 + s * 6.28)), 1.5);\n' +             // cocotier : une étoile de palmes
      '  else edge = .87 + .13 * sin(a * 5.0 + s * 40.0) * sin(a * 3.0 + s * 17.0);\n' +            // feuillage : un contour bosselé
      '  float r2 = dot(c, c);\n' +
      '  if (r2 > edge * edge) discard;\n' +
      '  vec3 n = normalize(uRight * c.x + uUp * c.y + uBack * sqrt(max(1.0 - r2, 0.0)));\n' +
      '  float k = .6 + .34 * (.5 + .5 * n.z) + uSunK * max(dot(n, uSun), 0.0);\n' +
      '  gl_FragColor = vec4(fogged(mix(uTreeA, uTreeB, s) * k), 1.0);\n' +
      '}'],
    treeShadow: [['aTree', 'aCorner'],
      'attribute vec4 aTree; attribute vec3 aCorner; uniform mat4 uM; uniform vec3 uShadow; varying vec2 vC;\n' +
      'void main() { vC = aCorner.xy; gl_Position = uM * vec4(aTree.xy + aTree.z * uShadow.z * uShadow.xy + aCorner.xy * aTree.w * .92 * uShadow.z, 0.0, 1.0); }',
      'varying vec2 vC; void main() { if (dot(vC, vC) > 1.0) discard; gl_FragColor = vec4(0.0); }'],

    /* --- les halos de lumière : lampadaires la nuit --- */
    glow: [['aLamp'],
      'attribute vec4 aLamp; uniform mat4 uM; uniform vec3 uRight, uUp; uniform vec4 uShape; uniform float uFocal;\n' +
      'varying vec2 vC; varying float vDepth;\n' +
      'void main() {\n' +
      '  vec3 centre = vec3(aLamp.xy, uShape.y);\n' +
      '  float r = max(uShape.x, uShape.w * (uM * vec4(centre, 1.0)).w / uFocal);\n' +
      '  vec3 off = uShape.z > .5 ? vec3(aLamp.zw, 0.0) : uRight * aLamp.z + uUp * aLamp.w;\n' +
      '  gl_Position = uM * vec4(centre + off * r, 1.0); vC = aLamp.zw; vDepth = gl_Position.w;\n' +
      '}',
      'uniform vec4 uColor; uniform vec2 uFog; varying vec2 vC; varying float vDepth;\n' +
      'void main() { float f = max(1.0 - dot(vC, vC), 0.0); gl_FragColor = vec4(uColor.rgb * (f * f * uColor.a * (1.0 - smoothstep(uFog.x, uFog.y, vDepth))), 1.0); }'],

    /* --- les véhicules --- */
    car: [['aPos', 'aNormal', 'aSlot'],
      'attribute vec3 aPos; attribute vec3 aNormal; attribute float aSlot;\n' +
      'uniform mat4 uM; uniform vec4 uAt; uniform float uScale; uniform vec3 uPal[6];\n' +
      'varying vec3 vN; varying vec3 vCol; varying float vEmit; varying float vDepth;\n' +
      'void main() {\n' +
      '  vec3 p = aPos * uScale;\n' +
      '  gl_Position = uM * vec4(uAt.x + p.x * uAt.z - p.y * uAt.w, uAt.y + p.x * uAt.w + p.y * uAt.z, p.z, 1.0);\n' +
      '  vN = vec3(aNormal.x * uAt.z - aNormal.y * uAt.w, aNormal.x * uAt.w + aNormal.y * uAt.z, aNormal.z);\n' +
      '  vCol = uPal[int(aSlot + .5)]; vEmit = step(3.5, aSlot); vDepth = gl_Position.w;\n' +
      '}',
      FOG + 'uniform vec3 uSun, uSunCol, uSky; uniform float uMin, uFogK; varying vec3 vN; varying vec3 vCol; varying float vEmit;\n' +
      'void main() {\n' +
      '  vec3 n = normalize(vN);\n' +
      '  vec3 col = vCol * (uSky * mix(.72, 1.0, .5 + .5 * n.z) + uSunCol * max(dot(n, uSun), 0.0));\n' +
      '  col = mix(max(col, vCol * uMin), vCol, vEmit);\n' +
      '  gl_FragColor = vec4(mix(col, fogged(col), uFogK), 1.0);\n' +
      '}'],

    /* --- sous un véhicule : son ombre ; devant lui la nuit : le faisceau des phares --- */
    blob: [['aPos'],
      'attribute vec2 aPos; uniform mat4 uM; uniform vec4 uAt; uniform vec4 uBox; varying vec2 vC;\n' +
      'void main() {\n' +
      '  vec2 p = uBox.xy + aPos * uBox.zw; vC = aPos;\n' +
      '  gl_Position = uM * vec4(uAt.x + p.x * uAt.z - p.y * uAt.w, uAt.y + p.x * uAt.w + p.y * uAt.z, 0.0, 1.0);\n' +
      '}',
      'uniform vec4 uColor; uniform float uBeam; varying vec2 vC;\n' +
      'void main() {\n' +
      '  vec2 q = abs(vC); float a;\n' +
      '  if (uBeam > .5) { float t = vC.x * .5 + .5; a = (1.0 - t) * (1.0 - t) * (1.0 - smoothstep(mix(.2, .6, t), mix(.4, 1.0, t), q.y)); }\n' +
      '  else a = (1.0 - smoothstep(.55, 1.0, q.x)) * (1.0 - smoothstep(.45, 1.0, q.y));\n' +
      '  gl_FragColor = vec4(uColor.rgb * (uBeam > .5 ? a * uColor.a : 1.0), a * uColor.a);\n' +
      '}'],

    /* --- le ciel, visible seulement quand la caméra regarde vers l'horizon --- */
    sky: [['aPos'],
      'attribute vec2 aPos; varying vec2 vP; void main() { vP = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }',
      'uniform vec3 uFogCol, uZenith, uGlow; uniform vec4 uSunAt; uniform float uHorizon; varying vec2 vP;\n' +
      'void main() {\n' +
      '  vec3 col = mix(uFogCol, uZenith, 1.0 - exp(-max(vP.y - uHorizon, 0.0) * 2.4));\n' +
      '  vec2 d = (vP - uSunAt.xy) * vec2(uSunAt.w, 1.0); float d2 = dot(d, d);\n' +
      '  col += uGlow * (uSunAt.z * (exp(-d2 * 7.0) * .55 + exp(-d2 * 60.0) * .5 + smoothstep(.0034, .0022, d2)));\n' +
      '  gl_FragColor = vec4(col, 1.0);\n' +
      '}']
  };

  /* ======================================================================
     UNE SCÈNE : tout ce qu'il faut pour dessiner sur un <canvas>
     ====================================================================== */
  App.Scene = function (canvas) {
    const gl = X.context(canvas);
    if (!gl) return null;
    const P = {};
    try { Object.keys(SRC).forEach(k => { P[k] = X.program(gl, SRC[k][1], SRC[k][2], SRC[k][0]); }); }
    catch (e) { if (window.console) console.warn(e.message); return null; }

    const unit = X.buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const blocks = new Map();                       // 'gx,gy' → ce qui a été envoyé à la carte graphique pour ce carré
    const routes = {};                              // clé → ruban d'un trajet
    const models = {};
    let ground = null, groundVersion = -1, frameNo = 0, bytes = 0, lost = false;
    const tmp = [0, 0, 0], corners = [[0, 0], [0, 0], [0, 0], [0, 0]];
    const colA = new Float32Array(36), colB = new Float32Array(36), halfs = new Float32Array(M.HALF), minPx = new Float32Array(MIN_PX), pal = new Float32Array(18);

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });

    /* ---------- Le fond : surfaces et grandes routes, envoyées une seule fois ---------- */
    function prepareGround() {
      if (!G.ready || groundVersion === G.baseVersion) return;
      if (ground) [ground.water, ground.green, ground.sand, ground.roads].forEach(b => gl.deleteBuffer(b));
      const s = M.surfaces(), r = M.majorRoads();
      ground = {
        water: X.buffer(gl, s.water), waterN: s.water.length / 2, green: X.buffer(gl, s.green), greenN: s.green.length / 2,
        sand: X.buffer(gl, s.sand), sandN: s.sand.length / 2, roads: X.buffer(gl, r.data), roadN: r.count, roadSplit: r.split
      };
      groundVersion = G.baseVersion;
    }

    /* ---------- Les carrés de ville visibles ---------- */
    function visibleBlocks(cam) {
      const out = [], I = G.info;
      if (!I || cam.zoom < ZOOM_CITY) return out;
      cam.ground(0, 0, corners[0]); cam.ground(cam.W, 0, corners[1]); cam.ground(cam.W, cam.H, corners[2]); cam.ground(0, cam.H, corners[3]);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      corners.forEach(c => { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); });
      const gx0 = Math.max(0, Math.floor((x0 - 300 - I.x0) / BLOCK)), gx1 = Math.min(I.nx * 8 - 1, Math.floor((x1 + 300 - I.x0) / BLOCK));
      const gy0 = Math.max(0, Math.floor((y0 - 300 - I.y0) / BLOCK)), gy1 = Math.min(I.ny * 8 - 1, Math.floor((y1 + 300 - I.y0) / BLOCK));
      if ((gx1 - gx0 + 1) * (gy1 - gy0 + 1) > 6000) return out;
      const far = cam.D * cam.fog[1];
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const cx = I.x0 + (gx + .5) * BLOCK, cy = I.y0 + (gy + .5) * BLOCK;
        cam.project(cx, cy, 0, tmp);
        const d = tmp[2];
        if (d > far + 380 || d < -380) continue;
        const m = 420 * cam.focal / Math.max(d, 60);
        if (tmp[0] < -m || tmp[0] > cam.W + m || tmp[1] < -m - 160 || tmp[1] > cam.H + m) continue;
        out.push({ gx, gy, d });
      }
      out.sort((a, b) => a.d - b.d);
      if (out.length > 150) out.length = 150;
      return out;
    }

    function dropMesh(m) { if (m) { gl.deleteBuffer(m.vbo); gl.deleteBuffer(m.ibo); bytes -= m.bytes; } }
    function dropBlock(key) {
      const b = blocks.get(key);
      if (!b) return;
      dropMesh(b.mesh);
      if (b.extras) { [b.extras.roads, b.extras.trees, b.extras.lamps].forEach(v => v && gl.deleteBuffer(v)); bytes -= b.extras.bytes; }
      blocks.delete(key);
    }

    /* Prépare les carrés visibles, un peu à chaque image pour ne jamais bloquer l'animation */
    function prepareBlocks(list, cam, now) {
      const t0 = performance.now();
      for (let i = 0; i < list.length; i++) {
        const v = list[i], key = v.gx + ',' + v.gy;
        let b = blocks.get(key);
        if (!b) { b = { mesh: null, lod: -1, extras: null, born: 0, empty: false, noExtras: false, used: 0 }; blocks.set(key, b); }
        b.used = frameNo; v.b = b;
        const busy = performance.now() - t0 > 7;
        if (!b.extras && !b.noExtras && !busy) {
          const e = M.extras(v.gx, v.gy);
          if (e === false) b.noExtras = true;
          else if (e) {
            b.extras = {
              roads: e.roadCount ? X.buffer(gl, e.roads) : null, roadN: e.roadCount, trees: e.treeCount ? X.buffer(gl, e.trees) : null, treeN: e.treeCount,
              lamps: e.lampCount ? X.buffer(gl, e.lamps) : null, lampN: e.lampCount, bytes: e.roads.byteLength + e.trees.byteLength + e.lamps.byteLength
            };
            bytes += b.extras.bytes;
            if (!b.born) b.born = now;
          }
        }
        if (b.empty) continue;
        const want = cam.zoom >= ZOOM_DETAIL && v.d < cam.D * (b.lod === 1 ? 2.1 : 1.8) ? 1 : 0;
        if (b.lod !== want && !(performance.now() - t0 > 7)) {
          const m = M.block(v.gx, v.gy, want);
          if (m === false) b.empty = true;
          else if (m) {
            dropMesh(b.mesh);
            b.mesh = { vbo: X.buffer(gl, m.vtx), ibo: X.indices(gl, m.idx), chunks: m.chunks, bytes: m.bytes };
            b.lod = want; bytes += m.bytes;
            if (!b.born) b.born = now;
          }
        }
      }
      // On libère la mémoire des carrés qu'on ne regarde plus
      if (blocks.size > 260 || bytes > 90e6) {
        const old = [];
        blocks.forEach((b, key) => { if (b.used < frameNo - 30) old.push([b.used, key]); });
        old.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < old.length && (blocks.size > 180 || bytes > 60e6); i++) dropBlock(old[i][1]);
      }
    }

    /* ---------- Petits gestes de dessin ---------- */
    const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, unit); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const fogOf = (u, cam, look) => { gl.uniform3fv(u.uFogCol, look.fog); gl.uniform2f(u.uFog, cam.fog[0] * cam.D, cam.fog[1] * cam.D); };
    function flat(cam, look, color, alpha) {
      const u = X.use(gl, P.flat);
      gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
      gl.uniform4f(u.uRect, cam.x, cam.y, cam.far * 1.5, cam.far * 1.5);
      gl.uniform4f(u.uColor, color[0], color[1], color[2], alpha);
      quad();
    }
    /* Remplit une surface compliquée : d'abord le pochoir, puis la couleur là où le pochoir est marqué */
    function surface(cam, buf, n, paint) {
      if (!n) return;
      gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false);
      gl.stencilFunc(gl.ALWAYS, 0, 255);
      gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
      const u = X.use(gl, P.stencil);
      gl.uniformMatrix4fv(u.uM, false, cam.m);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.colorMask(true, true, true, true);
      gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
      paint();
      gl.disable(gl.STENCIL_TEST);
    }
    function ribbonPointers() {
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
    }
    function blockPointers(m, c, all) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, c.v0 * 24);
      if (all) {
        gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, c.v0 * 24 + 12);
        gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, c.v0 * 24 + 16);
        gl.vertexAttribPointer(3, 2, gl.SHORT, false, 24, c.v0 * 24 + 20);
      }
      gl.drawElements(gl.TRIANGLES, c.count, gl.UNSIGNED_SHORT, c.i0 * 2);
    }
    const riseOf = (b, now, k) => { const t = Math.min(1, (now - b.born) / 650); return (1 - Math.pow(1 - t, 3)) * k; };

    function model(name) {
      if (!models[name]) { const m = M.vehicle(name); models[name] = { vbo: X.buffer(gl, m.data), n: m.count }; }
      return models[name];
    }
    function vehicles(cam, look, list, name, fogK) {
      if (!list.length) return;
      const m = model(name), u = X.use(gl, P.car);
      gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
      gl.uniform3fv(u.uSun, look.sun); gl.uniform3fv(u.uSunCol, look.sunCol); gl.uniform3fv(u.uSky, look.sky);
      gl.uniform1f(u.uMin, name === 'van' ? .5 : .2); gl.uniform1f(u.uFogK, fogK);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
      list.forEach(v => {
        const body = v.body || [1, 1, 1], c = v.color || body;
        pal.set(body, 0); pal.set(c, 3); pal.set(look.carGlass, 6); pal.set([.09, .1, .13], 9); pal.set(look.night > .15 ? [1, .96, .8] : [.93, .94, .96], 12); pal.set(look.night > .15 ? [1, .2, .16] : [.75, .16, .14], 15);
        gl.uniform3fv(u.uPal, pal);
        gl.uniform4f(u.uAt, v.x, v.y, Math.cos(v.a), Math.sin(v.a)); gl.uniform1f(u.uScale, v.s || 1);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      });
    }
    function blobs(cam, look, list, len, wid) {
      if (!list.length) return;
      const u = X.use(gl, P.blob);
      gl.uniformMatrix4fv(u.uM, false, cam.m);
      gl.bindBuffer(gl.ARRAY_BUFFER, unit); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.uBeam, 0); gl.uniform4f(u.uColor, look.shade[0] * .5, look.shade[1] * .5, look.shade[2] * .5, .2 + look.shadeA);
      list.forEach(v => {
        const s = v.s || 1;
        gl.uniform4f(u.uAt, v.x, v.y, Math.cos(v.a), Math.sin(v.a)); gl.uniform4f(u.uBox, 0, 0, len * .62 * s, wid * .78 * s);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      if (look.night > .15) {                        // les phares
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(u.uBeam, 1); gl.uniform4f(u.uColor, 1, .9, .62, .42 * look.night);
        list.forEach(v => {
          const s = v.s || 1;
          gl.uniform4f(u.uAt, v.x, v.y, Math.cos(v.a), Math.sin(v.a)); gl.uniform4f(u.uBox, (len * .5 + 8) * s, 0, 8 * s, 4.6 * s);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      }
    }
    function drawRoute(cam, look, r, ghost) {
      const g = routes[r.key];
      if (!g || !g.count) return;
      const u = X.use(gl, P.line);
      gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
      gl.uniform1f(u.uFocal, cam.focal);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo); ribbonPointers();
      const reveal = r.reveal == null ? 1e9 : r.reveal * g.length;
      if (r.edge && !ghost) {
        gl.uniform1f(u.uWidth, r.width / 2 + 1.7); gl.uniform4f(u.uColor, r.edge[0], r.edge[1], r.edge[2], r.alpha == null ? 1 : r.alpha);
        gl.uniform3f(u.uDash, 0, 0, reveal);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, g.count);
      }
      gl.uniform1f(u.uWidth, r.width / 2);
      gl.uniform4f(u.uColor, r.color[0], r.color[1], r.color[2], (r.alpha == null ? 1 : r.alpha) * (ghost ? .3 : 1));
      gl.uniform3f(u.uDash, r.dots ? r.dots / cam.zoom : 0, 0, reveal);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, g.count);
    }

    /* ======================================================================
       UNE IMAGE
       S : { look, time, routes: [...], vans: [...], cars: [...] }
       ====================================================================== */
    function draw(cam, S) {
      if (lost) return;
      const look = S.look, now = performance.now();
      frameNo++;
      prepareGround();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE);
      gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255);
      gl.clearColor(look.fog[0], look.fog[1], look.fog[2], 1); gl.clearStencil(0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.frontFace(gl.CW);

      // --- le ciel ---
      if (cam.horizon < 1.05) {
        const u = X.use(gl, P.sky), s = look.sun, r = cam.r, uu = cam.u, v = cam.v;
        const d = s[0] * v[0] + s[1] * v[1] + s[2] * v[2];
        gl.uniform3fv(u.uFogCol, look.fog); gl.uniform3fv(u.uZenith, look.zenith); gl.uniform3fv(u.uGlow, look.glow);
        gl.uniform1f(u.uHorizon, cam.horizon);
        gl.uniform4f(u.uSunAt, d > .01 ? (s[0] * r[0] + s[1] * r[1] + s[2] * r[2]) / d * X.F * cam.H / cam.W + 2 * cam.ox / cam.W : 9,
          d > .01 ? (s[0] * uu[0] + s[1] * uu[1] + s[2] * uu[2]) / d * X.F - 2 * cam.oy / cam.H : 9, d > .01 ? look.glowA : 0, cam.W / cam.H);
        quad();
      }

      // --- le sol ---
      flat(cam, look, look.land, 1);
      if (!ground) return;
      const zoom = cam.zoom, city = Math.min(1, Math.max(0, (zoom - ZOOM_CITY) / .2)), cityK = city * city * (3 - 2 * city);
      surface(cam, ground.green, ground.greenN, () => flat(cam, look, look.green, 1));
      surface(cam, ground.sand, ground.sandN, () => flat(cam, look, look.sand, 1));
      surface(cam, ground.water, ground.waterN, () => {
        const u = X.use(gl, P.water);
        gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
        gl.uniform4f(u.uRect, cam.x, cam.y, cam.far * 1.5, cam.far * 1.5);
        gl.uniform3fv(u.uWater, look.water); gl.uniform3fv(u.uReflet, look.reflet); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, look.sun);
        gl.uniform3fv(u.uGlintCol, look.glow); gl.uniform1f(u.uGlint, look.glint); gl.uniform1f(u.uTime, S.time % 3600); gl.uniform1f(u.uFocal, cam.focal);
        quad();
      });

      const list = visibleBlocks(cam);
      prepareBlocks(list, cam, now);

      // --- les routes : d'abord tous les bords, puis tous les revêtements ---
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      {
        const u = X.use(gl, P.road), small = Math.min(1, Math.max(0, (zoom - ZOOM_CITY) / .3));
        const fade = (z0, z1) => Math.min(1, Math.max(0, (zoom - z0) / (z1 - z0)));
        const alpha = [1, 1, 1, fade(.006, .012), fade(.012, .03), small, small * .9, small * .7, small * .8];
        for (let c = 0; c < 9; c++) {
          const fill = c < 5 ? look.road : c === 8 ? look.sand : look.street, edge = look.edge;
          colA.set([edge[0], edge[1], edge[2], c < 6 ? alpha[c] : 0], c * 4);
          colB.set([fill[0], fill[1], fill[2], alpha[c]], c * 4);
        }
        gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
        gl.uniform1fv(u.uHalf, halfs); gl.uniform1fv(u.uMinPx, minPx); gl.uniform1f(u.uFocal, cam.focal);
        gl.uniform4f(u.uMark, look.mark[0], look.mark[1], look.mark[2], 1);
        const pass = (cols, grow, bridges) => {
          gl.uniform4fv(u.uCol, cols); gl.uniform2f(u.uGrow, grow ? .7 : 0, grow ? 1 : 0);
          if (!bridges) list.forEach(v => {
            const e = v.b.extras;
            if (!e || !e.roads) return;
            gl.bindBuffer(gl.ARRAY_BUFFER, e.roads); ribbonPointers(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, e.roadN);
          });
          gl.bindBuffer(gl.ARRAY_BUFFER, ground.roads); ribbonPointers();
          if (!bridges) gl.drawArrays(gl.TRIANGLE_STRIP, 0, ground.roadSplit);
          else if (ground.roadN > ground.roadSplit) gl.drawArrays(gl.TRIANGLE_STRIP, ground.roadSplit, ground.roadN - ground.roadSplit);
        };
        pass(colA, true, false); pass(colB, false, false); pass(colA, true, true); pass(colB, false, true);
      }

      // --- les ombres portées ---
      const sl = Math.max(look.sun[2], .3), sx = -look.sun[0] / sl, sy = -look.sun[1] / sl;
      if (look.shadeA > .01 && cityK > 0 && list.length) {
        gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        let u = X.use(gl, P.shadow);
        gl.uniformMatrix4fv(u.uM, false, cam.m);
        list.forEach(v => {
          const m = v.b.mesh;
          if (!m) return;
          gl.uniform3f(u.uShadow, sx, sy, riseOf(v.b, now, cityK));
          m.chunks.forEach(c => blockPointers(m, c, false));
        });
        u = X.use(gl, P.treeShadow);
        gl.uniformMatrix4fv(u.uM, false, cam.m);
        list.forEach(v => {
          const e = v.b.extras;
          if (!e || !e.trees || v.d > cam.D * 2.2) return;
          gl.uniform3f(u.uShadow, sx, sy, riseOf(v.b, now, cityK));
          gl.bindBuffer(gl.ARRAY_BUFFER, e.trees);
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
          gl.drawArrays(gl.TRIANGLES, 0, e.treeN);
        });
        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
        flat(cam, look, look.shade, look.shadeA);
        gl.disable(gl.STENCIL_TEST);
      }

      // --- les trajets ---
      S.routes.forEach(r => drawRoute(cam, look, r, false));

      // --- la nuit : les flaques de lumière des lampadaires ---
      const lampsOn = look.night > .15 && cityK > 0;
      const lamps = (shape, color) => {
        const u = X.use(gl, P.glow);
        gl.uniformMatrix4fv(u.uM, false, cam.m); gl.uniform2f(u.uFog, cam.fog[0] * cam.D, cam.fog[1] * cam.D);
        gl.uniform3fv(u.uRight, cam.r); gl.uniform3fv(u.uUp, cam.u); gl.uniform1f(u.uFocal, cam.focal);
        gl.uniform4fv(u.uShape, shape); gl.uniform4fv(u.uColor, color);
        list.forEach(v => {
          const e = v.b.extras;
          if (!e || !e.lamps) return;
          gl.bindBuffer(gl.ARRAY_BUFFER, e.lamps); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
          gl.drawArrays(gl.TRIANGLES, 0, e.lampN);
        });
      };
      if (lampsOn) { gl.blendFunc(gl.ONE, gl.ONE); lamps([17, 0, 1, 0], [1, .66, .3, .2 * look.night * cityK]); }

      // --- l'ombre des véhicules et leurs phares ---
      blobs(cam, look, S.cars, 4.2, 1.74);
      blobs(cam, look, S.vans, 6, 2.1);
      gl.disable(gl.BLEND);

      // --- les bâtiments ---
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (cityK > 0 && list.length) {
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
        let u = X.use(gl, P.building);
        gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
        gl.uniform3fv(u.uSun, look.sun); gl.uniform3fv(u.uSunCol, look.sunCol); gl.uniform3fv(u.uSky, look.sky);
        gl.uniform3fv(u.uGlass, look.glass); gl.uniform3fv(u.uLit, look.lit); gl.uniform1f(u.uNight, look.night); gl.uniform1f(u.uFocal, cam.focal);
        list.forEach(v => {
          const m = v.b.mesh;
          if (!m) return;
          gl.uniform1f(u.uRise, riseOf(v.b, now, cityK));
          m.chunks.forEach(c => blockPointers(m, c, true));
        });
        gl.disable(gl.CULL_FACE);

        // --- les arbres ---
        u = X.use(gl, P.tree);
        gl.uniformMatrix4fv(u.uM, false, cam.m); fogOf(u, cam, look);
        gl.uniform3fv(u.uRight, cam.r); gl.uniform3fv(u.uUp, cam.u); gl.uniform3f(u.uBack, -cam.v[0], -cam.v[1], -cam.v[2]);
        gl.uniform3fv(u.uSun, look.sun); gl.uniform3fv(u.uTreeA, look.treeA); gl.uniform3fv(u.uTreeB, look.treeB); gl.uniform1f(u.uSunK, look.treeSun);
        list.forEach(v => {
          const e = v.b.extras;
          if (!e || !e.trees) return;
          gl.uniform1f(u.uRise, riseOf(v.b, now, cityK));
          gl.bindBuffer(gl.ARRAY_BUFFER, e.trees);
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
          gl.drawArrays(gl.TRIANGLES, 0, e.treeN);
        });
      }

      // --- la circulation, puis les halos des lampadaires ---
      vehicles(cam, look, S.cars, 'car', 1);
      if (lampsOn) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
        lamps([1.5, 8, 0, 1.6], [1, .82, .5, .95 * look.night * cityK]);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }

      // --- les trajets restent devinables derrière les immeubles ---
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (cityK > 0) S.routes.forEach(r => { if (r.ghost) drawRoute(cam, look, r, true); });
      gl.disable(gl.BLEND);

      // --- les minicars, par-dessus tout ---
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      vehicles(cam, look, S.vans, 'van', 0);
      gl.disable(gl.DEPTH_TEST);
    }

    return {
      gl,
      get lost() { return lost; },
      resize(w, h, dpr) {
        const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }      // changer la taille efface l'image : on évite si rien ne change
      },
      draw,
      /* Enregistre (ou remplace) le ruban d'un trajet */
      route(key, pts) {
        const old = routes[key];
        if (!pts || pts.length < 2) { if (old) { gl.deleteBuffer(old.vbo); delete routes[key]; } return; }
        const r = M.ribbon(pts), vbo = old ? old.vbo : gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, r.data, gl.DYNAMIC_DRAW);
        routes[key] = { vbo, count: r.count, length: r.length };
      },
      dropRoute(key) { if (routes[key]) { gl.deleteBuffer(routes[key].vbo); delete routes[key]; } },
      clearRoutes() { Object.keys(routes).forEach(k => { gl.deleteBuffer(routes[k].vbo); delete routes[k]; }); },
      /* Combien de carrés de ville attendent encore leurs données ? (utile pour savoir si la vue est complète) */
      pending(cam) { let n = 0; visibleBlocks(cam).forEach(v => { const b = blocks.get(v.gx + ',' + v.gy); if (!b || (!b.mesh && !b.empty) || (!b.extras && !b.noExtras)) n++; }); return n; },
      dispose() {
        Array.from(blocks.keys()).forEach(dropBlock);
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
        lost = true;
      }
    };
  };

  /* ======================================================================
     LES AMBIANCES : couleurs et lumière du jour, de l'aube et de la nuit
     ====================================================================== */
  const sunAt = (azimut, hauteur) => [Math.sin(azimut * DEG) * Math.cos(hauteur * DEG), -Math.cos(azimut * DEG) * Math.cos(hauteur * DEG), Math.sin(hauteur * DEG)];
  const LOOKS = {
    day: {
      land: '#E7ECF6', street: '#F6F8FC', road: '#FFFFFF', edge: '#C9D3E5', mark: '#C6D0E3', water: '#4DA9F2', reflet: '#A9D6FA', green: '#CDE9D5', sand: '#F4EDDC',
      shade: '#34467A', shadeA: .2, fog: '#E4ECF8', zenith: '#8DBEF5', glow: '#FFF6DC', glowA: 0, glint: .3,
      sun: sunAt(128, 40), sunCol: [.34, .29, .2], sky: [.74, .79, .9], glass: '#7B91B6', lit: '#FFD98A', night: 0,
      treeA: '#56B67B', treeB: '#8EDBA8', treeSun: .22, carGlass: '#2B3550'
    },
    dawn: {
      land: '#EBDDD9', street: '#F6ECE8', road: '#FFF7F1', edge: '#D8C4C2', mark: '#D9C8C8', water: '#6B8DC6', reflet: '#FFD3A6', green: '#C7DBC3', sand: '#F1E0C8',
      shade: '#463C6C', shadeA: .2, fog: '#F7CDAB', zenith: '#6C8DCC', glow: '#FFB56E', glowA: 1, glint: 1.5,
      sun: sunAt(100, 9), sunCol: [.44, .28, .13], sky: [.66, .66, .8], glass: '#8A8FB0', lit: '#FFD98A', night: .32,
      treeA: '#62A777', treeB: '#98C692', treeSun: .3, carGlass: '#2B3550'
    },
    night: {
      land: '#0F1A4B', street: '#142159', road: '#20327A', edge: '#0A123A', mark: '#3A4E9C', water: '#060C2C', reflet: '#1A2866', green: '#0E3447', sand: '#18224F',
      shade: '#000000', shadeA: 0, fog: '#0C1542', zenith: '#040820', glow: '#DCE6FF', glowA: 0, glint: .1,
      sun: sunAt(250, 55), sunCol: [.03, .05, .1], sky: [.115, .165, .4], glass: '#7B91B6', lit: '#FFD98A', night: 1,
      treeA: '#1C6A70', treeB: '#2A8C8A', treeSun: .1, carGlass: '#0B1230'
    }
  };
  Object.keys(LOOKS).forEach(k => { const L = LOOKS[k]; Object.keys(L).forEach(p => { if (typeof L[p] === 'string') L[p] = X.rgb(L[p]); }); });

  /* App.Scene.look('day') ou App.Scene.look('dawn', 'day', 0.4) : un mélange entre deux ambiances */
  App.Scene.look = function (a, b, t) {
    const A = LOOKS[a] || LOOKS.day;
    if (!b || !t) return A;
    const B = LOOKS[b] || LOOKS.day, out = {};
    if (t >= 1) return B;
    Object.keys(A).forEach(p => { out[p] = typeof A[p] === 'number' ? A[p] + (B[p] - A[p]) * t : X.mix3(A[p], B[p], t); });
    const l = Math.hypot(out.sun[0], out.sun[1], out.sun[2]) || 1;
    out.sun = [out.sun[0] / l, out.sun[1] / l, out.sun[2] / l];
    return out;
  };
  X.mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  App.Scene.ZOOM_CITY = ZOOM_CITY;
})();
