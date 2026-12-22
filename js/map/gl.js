/* ==========================================================================
   LES OUTILS POUR DESSINER EN 3D
   WebGL est la partie du navigateur qui dessine avec la carte graphique du
   téléphone. Ce fichier regroupe les gestes répétitifs :
     App.glx.context()   ouvre WebGL sur un <canvas>
     App.glx.program()   prépare un « programme » : les calculs faits pour
                         chaque point puis pour chaque pixel
     App.glx.Camera      la caméra : où elle est, ce qu'elle regarde, et la
                         conversion entre un point de la ville et un pixel
   Repère de la ville : x vers l'est, y vers le sud, z vers le haut, en mètres.
   ========================================================================== */

(function () {
  const X = App.glx = {};

  /* ---------- Ouvrir WebGL (renvoie null si l'appareil ne sait pas faire) ---------- */
  X.context = function (canvas) {
    const opt = { antialias: true, alpha: false, stencil: true, depth: true, powerPreference: 'high-performance' };
    let gl = null;
    try { gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt); } catch (e) { gl = null; }
    if (!gl) return null;
    const a = gl.getContextAttributes();
    const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!a || !a.stencil || !hi || !hi.precision) return null;        // il nous faut le pochoir et des calculs précis
    return gl;
  };

  /* ---------- Préparer un programme ---------- */
  const HEAD = 'precision highp float;\n';
  X.program = function (gl, vs, fs, attribs) {
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, HEAD + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Carte 3D : ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
    attribs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Carte 3D : ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const info = gl.getActiveUniform(p, i);
      u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    return { p, u, n: attribs.length };
  };

  /* Choisit un programme et ouvre le bon nombre d'entrées */
  X.use = function (gl, prog) {
    gl.useProgram(prog.p);
    const on = gl.__inputs || 0;
    for (let i = on; i < prog.n; i++) gl.enableVertexAttribArray(i);
    for (let i = prog.n; i < on; i++) gl.disableVertexAttribArray(i);
    gl.__inputs = prog.n;
    return prog.u;
  };

  X.buffer = function (gl, data, dynamic) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    return b;
  };
  X.indices = function (gl, data) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  };

  /* ---------- Les couleurs : '#RRGGBB' → [rouge, vert, bleu] entre 0 et 1 ---------- */
  X.rgb = function (hex) {
    let h = String(hex || '').trim().replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    if (h.length !== 6 || isNaN(n)) return [.5, .5, .5];
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  };
  X.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  X.css = c => 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')';

  /* ==========================================================================
     LA CAMÉRA
     x, y     le point de la ville qu'elle regarde
     zoom     nombre de pixels pour un mètre, à cet endroit
     bearing  rotation de la carte (0 = le nord en haut)
     pitch    inclinaison (0 = vue du dessus, 1 radian ≈ 57° = vue en relief)
     ox, oy   décalage en pixels du point regardé (quand un panneau cache le bas de l'écran)
     ========================================================================== */
  const FOV = 36 * Math.PI / 180, F = 1 / Math.tan(FOV / 2);

  function Camera() {
    this.x = 0; this.y = 0; this.zoom = 1; this.bearing = 0; this.pitch = 0; this.ox = 0; this.oy = 0;
    this.W = 1; this.H = 1;
    this.m = new Float32Array(16);                 // la matrice : ville → écran
    this.eye = [0, 0, 1];                          // la position de la caméra
    this.r = [1, 0, 0]; this.u = [0, -1, 0]; this.v = [0, 0, -1];   // sa droite, son haut, sa direction
    this.D = 1; this.near = .1; this.far = 10; this.focal = 1;
    this.fog = [1.5, 2.8];                         // début et fin de la brume, en multiples de la distance D
    this.horizon = -9;                             // hauteur de l'horizon à l'écran (1 = tout en haut ; au-delà : invisible)
  }

  Camera.prototype.update = function () {
    const cb = Math.cos(this.bearing), sb = Math.sin(this.bearing), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const focal = this.focal = this.H / 2 * F;
    const D = this.D = focal / Math.max(this.zoom, 1e-6);
    const r = this.r, u = this.u, v = this.v, e = this.eye, m = this.m;
    r[0] = cb; r[1] = -sb; r[2] = 0;
    u[0] = -sb * cp; u[1] = -cb * cp; u[2] = sp;
    v[0] = -sb * sp; v[1] = -cb * sp; v[2] = -cp;
    e[0] = this.x - v[0] * D; e[1] = this.y - v[1] * D; e[2] = -v[2] * D;

    // Plus la caméra est penchée, plus on voit loin : la brume recule
    const t = Math.min(1, Math.max(0, (this.pitch - 1.02) / .3)), k = t * t * (3 - 2 * t);
    this.fog[0] = 1.45 + k * 1.2; this.fog[1] = 2.8 + k * 9;
    const near = this.near = D * .1, far = this.far = D * this.fog[1] * 1.02;
    this.horizon = sp > .05 ? cp / sp * F - 2 * this.oy / this.H : 99;

    const a = this.W / this.H, A = (far + near) / (far - near), B = -2 * far * near / (far - near);
    const cx = 2 * this.ox / this.W, cy = -2 * this.oy / this.H;
    const tr = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), tu = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), tv = -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
    for (let i = 0; i < 3; i++) {
      m[i * 4] = F / a * r[i] + cx * v[i];
      m[i * 4 + 1] = F * u[i] + cy * v[i];
      m[i * 4 + 2] = A * v[i];
      m[i * 4 + 3] = v[i];
    }
    m[12] = F / a * tr + cx * tv; m[13] = F * tu + cy * tv; m[14] = A * tv + B; m[15] = tv;
  };

  /* Un point de la ville → un pixel. out = [x écran, y écran, distance]. Renvoie false s'il est derrière la caméra. */
  Camera.prototype.project = function (x, y, z, out) {
    const e = this.eye, r = this.r, u = this.u, v = this.v, dx = x - e[0], dy = y - e[1], dz = z - e[2];
    const d = dx * v[0] + dy * v[1] + dz * v[2], w = d > 1e-3 ? d : 1e-3;
    out[0] = this.W / 2 + this.ox + (dx * r[0] + dy * r[1] + dz * r[2]) / w * this.focal;
    out[1] = this.H / 2 + this.oy - (dx * u[0] + dy * u[1] + dz * u[2]) / w * this.focal;
    out[2] = d;
    return d > this.near;
  };

  /* Un pixel → le point du sol qui se trouve dessous. Renvoie false si le pixel montre le ciel. */
  Camera.prototype.ground = function (sx, sy, out) {
    const e = this.eye, r = this.r, u = this.u, v = this.v;
    const dx = (sx - this.ox - this.W / 2) / this.focal, dy = -(sy - this.oy - this.H / 2) / this.focal;
    let dz = r[2] * dx + u[2] * dy + v[2], ok = true;
    const lim = -e[2] / (this.D * this.fog[1]);
    if (dz > lim) { dz = lim; ok = false; }
    const t = -e[2] / dz;
    out[0] = e[0] + (r[0] * dx + u[0] * dy + v[0]) * t;
    out[1] = e[1] + (r[1] * dx + u[1] * dy + v[1]) * t;
    return ok;
  };

  X.Camera = Camera;
  X.F = F;
})();
