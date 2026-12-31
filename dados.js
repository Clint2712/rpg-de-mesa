// Desenha os dados em 3D num canvas e faz cada um parar no número sorteado pelo servidor.
(() => {
  const F = (1 + Math.sqrt(5)) / 2, K = Math.cos(Math.PI / 5);
  const sinais = (...v) => v.reduce((l, x) => l.flatMap(p => x ? [[...p, x], [...p, -x]] : [[...p, 0]]), [[]]);
  const ciclos = l => l.flatMap(([a, b, c]) => [[a, b, c], [c, a, b], [b, c, a]]);
  const VERTICES = {
    4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
    6: sinais(1, 1, 1),
    8: ciclos(sinais(1, 0, 0)),
    10: [[0, 0, 1.1], [0, 0, -1.1], ...Array.from({ length: 10 }, (_, i) =>
      [Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), (i % 2 ? 1.1 : -1.1) * (1 - K) / (1 + K)])],
    12: [...sinais(1, 1, 1), ...ciclos(sinais(0, 1 / F, F))],
    20: ciclos(sinais(0, 1, F))
  };
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const uni = a => { const n = Math.hypot(...a); return a.map(x => x / n); };
  const aplicar = (m, v) => m.map(l => esc(l, v));
  const mult = (a, b) => a.map(l => [0, 1, 2].map(j => l[0] * b[0][j] + l[1] * b[1][j] + l[2] * b[2][j]));
  function giro([x, y, z], g) {
    const c = Math.cos(g), s = Math.sin(g), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  }

  // Encontra as faces: cada plano por 3 vértices que deixa todos os outros de um lado só.
  const solidos = {};
  function solido(lados) {
    if (solidos[lados]) return solidos[lados];
    const raio = Math.max(...VERTICES[lados].map(v => Math.hypot(...v)));
    const vs = VERTICES[lados].map(v => v.map(x => x / raio)), faces = [], vistas = new Set();
    for (let a = 0; a < vs.length; a++) for (let b = a + 1; b < vs.length; b++) for (let c = b + 1; c < vs.length; c++) {
      let n = vet(sub(vs[b], vs[a]), sub(vs[c], vs[a]));
      if (Math.hypot(...n) < 1e-6) continue;
      n = uni(n);
      if (esc(n, vs[a]) < 0) n = n.map(x => -x);
      const d = esc(n, vs[a]);
      if (vs.some(v => esc(n, v) > d + 1e-6)) continue;
      const ids = vs.flatMap((v, i) => Math.abs(esc(n, v) - d) < 1e-6 ? [i] : []);
      if (vistas.has(ids + "")) continue;
      vistas.add(ids + "");
      const pontos = ids.map(i => vs[i]);
      const centro = [0, 1, 2].map(k => pontos.reduce((s, p) => s + p[k], 0) / pontos.length);
      const alvo = lados === 6 ? pontos[0].map((x, k) => (x + pontos.find(p => Math.abs(Math.hypot(...sub(p, pontos[0])) - 2 / Math.sqrt(3)) < 1e-6)[k]) / 2) : pontos[0];
      const cima = uni(sub(alvo, centro)), dir = vet(cima, n);
      const ang = p => Math.atan2(esc(sub(p, centro), cima), esc(sub(p, centro), dir));
      pontos.sort((p, q) => ang(p) - ang(q));
      const interno = Math.min(...pontos.map((p, i) => {
        const q = pontos[(i + 1) % pontos.length];
        return Math.hypot(...vet(sub(q, p), sub(centro, p))) / Math.hypot(...sub(q, p));
      }));
      faces.push({ n, centro, cima, dir, pontos, interno });
    }
    return solidos[lados] = faces;
  }

  const DEITA = { 4: [.45, .5], 6: [.46, .44], 8: [.2, .3], 10: [.1, .2] }; // quanto o dado fica de lado ao parar
  const INCLINA = mult(giro([1, 0, 0], .2), giro([0, 1, 0], -.2)), LUZ = uni([-.4, .7, 1]);

  // d100 são dois dados de 10: dezena e unidade (00 e 0 valem 100).
  // "base" é o d6 do combate: vem primeiro e em vermelho, porque é ele que decide o crítico.
  function preparar(lados, resultados, base, extras, morte) {
    const um = (l, valor, textos) => {
      const f = solido(l)[valor];
      const lado = Math.random() < .5 ? -1 : 1, [cx, cy] = DEITA[l] || [.24, .2];
      const jeito = morte ? INCLINA : mult(giro([0, 0, 1], (Math.random() - .5) * .2), mult(giro([1, 0, 0], cx), giro([0, 1, 0], cy * lado)));
      return { faces: solido(l), textos, alvo: valor, fim: mult(jeito, [f.dir, f.cima, f.n]), sorte: Math.random() * 40,
        eixo: uni([Math.random() - .5, Math.random() - .5, Math.random() * .4 + .1]), voltas: 11 + Math.random() * 5, atraso: Math.random() * .12 };
    };
    const dez = Array.from({ length: 10 }, (_, i) => i);
    const comum = l => Array.from({ length: l }, (_, i) => i + 1 + (l > 8 && (i === 5 || i === 8) ? "." : ""));
    const grupo = (l, saiu) => saiu.flatMap(r => l === 100
      ? [um(10, Math.floor(r / 10) % 10, dez.map(i => i + "0")), um(10, r % 10, dez.map(String))]
      : [um(l, r - 1, comum(l))]);
    return [...(base ? [{ ...um(6, base - 1, comum(6)), base }] : []), ...grupo(lados, resultados), ...(extras || []).flatMap(e => grupo(e.lados, e.resultados))];
  }

  // O dado da morte é de pedra preta com runas em brasa: seis faces lado a lado na imagem, a última com a caveira.
  const MORTE = { h: 0, s: 12, l: 14, morte: true }, FACE = 256;
  let faces;
  const carregarFaces = () => faces ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { faces = null; ok(null); }; i.src = "visual/dado-morte.webp"; });
  // Raios que saltam das bordas do dado.
  function raios(ctx, x, y, r, forca) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round"; ctx.shadowColor = "#ff2010"; ctx.shadowBlur = r * .2;
    for (let i = 0; i < 6; i++) {
      let g = (i + Math.random()) * Math.PI / 3, q = r * .72, px = x + Math.cos(g) * q, py = y + Math.sin(g) * q;
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let k = 0; k < 4; k++) { g += Math.random() * 1.6 - .8; q = r * (.08 + Math.random() * .14); ctx.lineTo(px += Math.cos(g) * q, py += Math.sin(g) * q); }
      ctx.globalAlpha = forca * (.5 + Math.random() * .5);
      ctx.strokeStyle = "#ff3a22"; ctx.lineWidth = r * .035; ctx.stroke();
      ctx.strokeStyle = "#ffc9b5"; ctx.lineWidth = r * .012; ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Dado de resina âmbar, igual às imagens dos botões da sala ----------
  // Algarismos da Alegreya Sans (largura e contorno, 1000 por quadratim).
  const ALGARISMOS = { "0": [521, "M480 -301Q480 -151 422 -71Q363 9 253 9Q150 9 95 -66Q40 -142 40 -284Q40 -433 100 -514Q159 -594 269 -594Q371 -594 426 -518Q480 -442 480 -301ZM143 -293Q143 -200 172 -154Q201 -108 260 -108Q319 -108 348 -152Q377 -197 377 -286Q377 -378 348 -424Q319 -469 259 -469Q200 -469 172 -426Q143 -382 143 -293Z"], "1": [374, "M272 -580 264 -208 270 0H136L142 -194L141 -442L15 -413L6 -420V-526L252 -594Z"], "2": [498, "M417 -455Q417 -410 390 -356Q362 -302 299 -223L212 -109L214 -105H369L465 -113L472 -103L457 6L330 0H87L48 2L41 -3V-85L181 -250Q238 -320 262 -356Q286 -393 286 -423Q286 -448 269 -464Q252 -481 220 -481Q187 -481 150 -462Q112 -442 79 -407H65L42 -511Q147 -594 253 -594Q325 -594 371 -556Q417 -519 417 -455Z"], "3": [440, "M380 -459Q380 -419 358 -381Q335 -343 286 -316V-312Q396 -281 396 -179Q396 -124 365 -82Q334 -39 277 -16Q220 8 146 8Q92 8 39 -2L31 -106L40 -114Q97 -93 151 -93Q206 -93 238 -115Q269 -137 269 -176Q269 -209 246 -228Q223 -246 178 -247H108L101 -255L104 -347L148 -348Q186 -349 216 -372Q245 -395 245 -431Q245 -459 227 -474Q209 -488 177 -488Q149 -488 121 -476Q93 -465 59 -441H45L25 -538Q108 -596 205 -596Q284 -596 332 -558Q380 -521 380 -459Z"], "4": [504, "M467 -140 385 -141 390 -10 383 0 280 7 273 -2 276 -142H117L30 -140L22 -151V-236L264 -586H387L384 -244H465L473 -233ZM136 -244H278L277 -436H269Z"], "5": [438, "M399 -583 386 -480 377 -471 285 -481H170L167 -371L229 -358Q317 -340 356 -301Q394 -262 394 -198Q394 -136 362 -89Q330 -42 272 -16Q215 9 140 9Q89 9 29 -3L21 -106L31 -116Q91 -93 150 -93Q205 -93 236 -116Q268 -140 268 -181Q268 -214 245 -234Q222 -253 170 -263L74 -280L65 -290L67 -573L83 -589L141 -586H287L391 -592Z"], "6": [481, "M449 -187Q449 -133 424 -88Q400 -43 352 -16Q304 10 237 10Q138 10 85 -50Q32 -109 32 -215Q32 -337 108 -436Q184 -535 323 -596H330L422 -537V-524Q316 -484 258 -442Q199 -400 175 -342L182 -333Q227 -361 283 -361Q361 -361 405 -312Q449 -262 449 -187ZM330 -171Q330 -218 308 -243Q286 -268 244 -268Q200 -268 153 -238V-217Q153 -146 174 -112Q194 -77 243 -77Q284 -77 307 -102Q330 -126 330 -171Z"], "7": [426, "M136 -586H350L399 -587V-491L241 -138L184 11L77 -19L69 -39L270 -476H114L23 -468L16 -479L25 -589Z"], "8": [493, "M430 -449Q430 -404 406 -372Q381 -339 336 -314V-307Q388 -283 418 -251Q447 -219 447 -166Q447 -85 388 -38Q330 9 233 9Q142 9 92 -33Q41 -75 41 -142Q41 -194 72 -228Q102 -262 157 -284V-290Q112 -313 86 -346Q60 -379 60 -430Q60 -506 114 -550Q168 -595 258 -595Q339 -595 384 -556Q430 -517 430 -449ZM169 -434Q169 -401 192 -382Q215 -362 258 -345Q290 -363 308 -383Q326 -403 326 -434Q326 -466 306 -484Q285 -503 249 -503Q211 -503 190 -484Q169 -466 169 -434ZM152 -159Q152 -123 176 -102Q201 -80 244 -80Q288 -80 312 -102Q337 -123 337 -156Q337 -190 312 -210Q287 -229 235 -250Q195 -235 174 -215Q152 -195 152 -159Z"], "9": [480, "M452 -372Q452 -250 376 -150Q300 -51 161 9H154L63 -50V-63Q168 -102 226 -144Q285 -187 309 -245L302 -253Q254 -225 201 -225Q124 -225 80 -274Q35 -324 35 -399Q35 -453 60 -498Q84 -543 132 -570Q180 -596 247 -596Q346 -596 399 -537Q452 -478 452 -372ZM331 -349V-370Q331 -441 310 -475Q290 -509 241 -509Q200 -509 178 -485Q155 -461 155 -415Q155 -368 176 -344Q198 -319 240 -319Q284 -319 331 -349Z"], ".": [229, "M183 -67Q183 -33 164 -13Q145 7 112 7Q79 7 62 -11Q44 -29 44 -62Q44 -95 64 -115Q83 -135 117 -135Q148 -135 166 -117Q183 -99 183 -67Z"] };
  // Cada dado é um sólido de bordas arredondadas: fumaça e âmbar por dentro, quinas de ouro e número em relevo.
  const RESINA = `precision highp float;
uniform vec3 N[L]; uniform vec4 A[L]; uniform vec4 B[L]; uniform mat3 M; uniform float d, k, aro, px, fim, alvo, sorte;
uniform vec3 f1, f2, a1, a2; uniform sampler2D num; varying vec2 v;
float h(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec2 e = vec2(0, 1);
  return mix(mix(mix(h(i), h(i + e.yxx), f.x), mix(h(i + e.xyx), h(i + e.yyx), f.x), f.y), mix(mix(h(i + e.xxy), h(i + e.yxy), f.x), mix(h(i + e.xyy), h(i + e.yyy), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p) * .62 + n3(p * 2.1 + 3.) * .27 + n3(p * 4.3 + 7.) * .11; }
void main() {
  vec3 o = vec3(v, 0.) * M, z = vec3(0., 0., 1.) * M;
  float t = 9., perto = 9., fundura = 0.;
  for (int i = 0; i < L; i++) { float a = dot(N[i], z); if (a > .001) t = min(t, (d - dot(N[i], o)) / a); }
  t = min(t, 1.);
  for (int j = 0; j < 5; j++) { // desce até a superfície arredondada
    float s = 0., g = 0., c = 0., m = -9.;
    for (int i = 0; i < L; i++) m = max(m, dot(N[i], o + z * t) - d);
    for (int i = 0; i < L; i++) { float e = exp((dot(N[i], o + z * t) - d - m) / k), x = dot(N[i], z); s += e; g += e * x; c += e * x * x; }
    float f = m + k * log(s); g /= s;
    if (f < perto) { perto = f; fundura = g * g * k / max(2. * (c / s - g * g), .0001) - f; } // quanto o raio entra no dado: perto de zero é a borda
    t -= f / max(g, .12);
  }
  float cobre = smoothstep(0., px * 1.4, fundura) * step(perto, px);
  if (cobre <= 0.) { gl_FragColor = vec4(0.); return; }
  vec3 q = o + z * t, n = vec3(0.); float um = -9., dois = -9., qual = 0.; vec4 a = A[0], b = B[0];
  for (int i = 0; i < L; i++) {
    float x = dot(N[i], q) - d; n += N[i] * exp((x + .03) / k);
    if (x > um) { dois = um; um = x; a = A[i]; b = B[i]; qual = float(i); } else dois = max(dois, x);
  }
  n = normalize(n); vec3 w = M * n;
  float beira = um - dois, quina = exp(-beira / (k * 1.5)), halo = exp(-beira / (k * 5.));
  vec3 luz = normalize(vec3(-.35, .75, .62)), meio = normalize(luz + vec3(0., 0., 1.));
  float claro = max(dot(w, luz), 0.);
  vec2 uv = vec2(dot(q, a.xyz) - a.w, dot(q, b.xyz) - b.w) / aro; // -1 a 1 dentro da face
  float fumo = fbm(q * 3.4 + sorte), fundo = fbm((q - z * .34 - n * .1) * vec3(2.5, 2.5, 2.5) + sorte + 5.);
  float brasa = smoothstep(.44, .92, fundo + .24 * -v.y + .10 * -uv.y + .10 * (1. - claro));
  vec3 c = mix(f1, f2, smoothstep(.25, .75, fumo) * (.35 + .75 * claro));
  c = mix(c, mix(a1, a2, brasa * brasa * (.55 + .6 * fumo)), smoothstep(.0, .75, brasa)) * (.66 + .55 * claro);
  c += a1 * .42 * halo * (1. - claro * .4); c += a1 * .16; // a luz de dentro nunca some
  c *= .95 + .1 * n3(q * 38.);
  vec3 ouro = mix(a1 * .75 + .12, vec3(1., .86, .56), smoothstep(.45, .98, dot(w, normalize(vec3(-.1, .45, 1.)))));
  c = mix(c, ouro, quina * .85);
  c += vec3(1., .9, .7) * (pow(max(dot(w, meio), 0.), 60.) * .42 + pow(max(dot(w, meio), 0.), 9.) * .07);
  if (max(abs(uv.x), abs(uv.y)) < .98) {
    float lin = floor(qual / 5.); vec2 cel = vec2(qual - lin * 5., lin), u = uv * vec2(.5, -.5) + .5;
    vec3 cx = vec3(1., 0., 0.) * M, cy = vec3(0., 1., 0.) * M; // sombra e brilho do entalhe seguem a luz, não a face
    vec2 cima = vec2(dot(cy - cx * .5, a.xyz), -dot(cy - cx * .5, b.xyz)) * .022;
    float nu = texture2D(num, (cel + u) / vec2(5., 4.)).a, so = texture2D(num, (cel + clamp(u + cima, .01, .99)) / vec2(5., 4.)).a, br = texture2D(num, (cel + clamp(u - cima, .01, .99)) / vec2(5., 4.)).a;
    float forca = smoothstep(.1, .3, dot(cross(a.xyz, b.xyz), z)) * mix(1., .58, fim * step(.5, abs(qual - alvo)));
    c *= 1. - .72 * max(br, so) * (1. - nu) * forca;
    vec3 tinta = vec3(1., .88, .62) * (.84 + .30 * claro) + vec3(.35, .28, .14) * max(nu - so, 0.) - vec3(.10, .14, .16) * max(nu - br, 0.);
    c = mix(c, tinta, nu * forca);
  }
  gl_FragColor = vec4(min(c, 1.) * cobre, cobre);
}`;
  let quadro3d, gl;
  const programas = {};
  function programa(l) {
    if (programas[l]) return programas[l];
    const x = gl.createProgram();
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 v; uniform float folga; void main() { v = p * folga; gl_Position = vec4(p, 0., 1.); }"], [gl.FRAGMENT_SHADER, `#define L ${l}\n${RESINA}`]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(x, s);
    }
    gl.bindAttribLocation(x, 0, "p"); gl.linkProgram(x);
    if (!gl.getProgramParameter(x, gl.LINK_STATUS)) throw Error("dado 3D");
    const u = {};
    for (const n of ["N", "A", "B", "M", "d", "k", "aro", "px", "fim", "alvo", "sorte", "f1", "f2", "a1", "a2", "folga"]) u[n] = gl.getUniformLocation(x, n);
    return programas[l] = { x, u };
  }
  const CORES = {
    jogador: { f1: [.13, .075, .045], f2: [.47, .34, .23], a1: [.66, .23, .03], a2: [1, .64, .13] },
    mestre: { f1: [.15, .10, .045], f2: [.56, .43, .25], a1: [.72, .42, .05], a2: [1, .84, .36] },
    base: { f1: [.14, .035, .035], f2: [.50, .20, .18], a1: [.66, .045, .04], a2: [1, .32, .16] }
  };
  const FOLGA = 1.06;
  // Desenha todos os dados lado a lado numa imagem só; null se o aparelho não tiver WebGL.
  function resina(dados, r) {
    try {
      if (!gl || gl.isContextLost()) {
        quadro3d = document.createElement("canvas"); for (const l in programas) delete programas[l];
        gl = quadro3d.getContext("webgl", { alpha: true, antialias: false, depth: false });
        if (!gl) return null;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST);
      }
      // Os números de cada tipo de dado, uma casa por face.
      const folhas = {};
      for (const d of dados) {
        const nome = d.faces.length + "|" + d.textos[0];
        d.folha = folhas[nome] ??= (() => {
          const lado = Math.max(24, Math.ceil(d.faces[0].interno * 2 * r)), c = document.createElement("canvas"), x = c.getContext("2d"), t = gl.createTexture();
          c.width = lado * 5; c.height = lado * 4;
          d.textos.forEach((texto, i) => {
            const letras = [...String(texto)], corpo = lado / 2 * (letras.filter(l => l !== ".").length > 1 ? 1.22 : d.faces.length === 6 ? 1.75 : 1.5) / 1000;
            x.setTransform(corpo, 0, 0, corpo, (i % 5 + .5) * lado, (Math.floor(i / 5) + .5) * lado);
            x.translate(-letras.filter(l => l !== ".").reduce((s, l) => s + ALGARISMOS[l][0], 0) / 2, 322);
            for (const l of letras) { x.fill(new Path2D(ALGARISMOS[l][1])); x.translate(ALGARISMOS[l][0], 0); }
          });
          gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
          for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          return t;
        })();
        const p = d.faces.flatMap(f => [f.n]);
        d.planos = new Float32Array(p.flat()); d.lados = new Float32Array(d.faces.flatMap(f => [...f.dir, esc(f.centro, f.dir)])); d.alturas = new Float32Array(d.faces.flatMap(f => [...f.cima, esc(f.centro, f.cima)]));
        programa(d.faces.length);
      }
      const col = Math.ceil(Math.sqrt(dados.length));
      let lado = 0;
      const medir = escala => { lado = Math.ceil(r * 2 * FOLGA * escala); quadro3d.width = lado * col; quadro3d.height = lado * Math.ceil(dados.length / col); };
      medir(window.telaLenta ? .55 : 1);
      return {
        medir, imagem: quadro3d, casa: i => [i % col * lado, Math.floor(i / col) * lado, lado],
        soltar: () => Object.values(folhas).forEach(t => gl.deleteTexture(t)),
        pintar(giros, fins, cor) {
          dados.forEach((d, i) => {
            const { x, u } = programa(d.faces.length), y = quadro3d.height - (Math.floor(i / col) + 1) * lado, m = giros[i], c = d.base ? CORES.base : cor;
            gl.useProgram(x); gl.viewport(i % col * lado, y, lado, lado); gl.scissor(i % col * lado, y, lado, lado); gl.bindTexture(gl.TEXTURE_2D, d.folha);
            gl.uniform3fv(u.N, d.planos); gl.uniform4fv(u.A, d.lados); gl.uniform4fv(u.B, d.alturas);
            gl.uniformMatrix3fv(u.M, false, [0, 1, 2].flatMap(j => m.map(l => l[j])));
            gl.uniform1f(u.d, esc(d.faces[0].n, d.faces[0].centro)); gl.uniform1f(u.k, d.faces.length === 6 ? .052 : d.faces.length === 4 ? .03 : .02); gl.uniform1f(u.aro, d.faces[0].interno);
            gl.uniform1f(u.px, 2 * FOLGA / lado); gl.uniform1f(u.folga, FOLGA); gl.uniform1f(u.fim, fins[i]); gl.uniform1f(u.alvo, d.alvo); gl.uniform1f(u.sorte, d.sorte);
            for (const n of ["f1", "f2", "a1", "a2"]) gl.uniform3fv(u[n], c[n]);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          });
        }
      };
    } catch { gl = null; return null; }
  }

  function desenhar(ctx, d, x, y, r, t, cores) {
    const falta = Math.pow(1 - t, 2.2), m = mult(giro(d.eixo, falta * d.voltas), d.fim);
    ctx.lineJoin = "round";
    d.faces.forEach((f, i) => {
      const n = aplicar(m, f.n);
      if (n[2] <= .001) return;
      const claro = .5 + .5 * Math.max(0, esc(n, LUZ));
      ctx.beginPath();
      for (const p of f.pontos) { const q = aplicar(m, p); ctx.lineTo(x + q[0] * r, y - q[1] * r); }
      ctx.closePath();
      if (cores.morte) { ctx.fillStyle = `hsl(${cores.h} ${cores.s}% ${cores.l * claro}%)`; ctx.strokeStyle = "#0b0708"; ctx.lineWidth = r * .025; }
      else { // âmbar: a luz atravessa o dado e as bordas são de ouro
        const q = aplicar(m, f.centro), g = ctx.createRadialGradient(x + q[0] * r - r * .1, y - q[1] * r + r * .25, r * .05, x + q[0] * r, y - q[1] * r, r * .95);
        g.addColorStop(0, `hsl(${cores.h + 8} ${cores.s}% ${cores.l * claro * 1.25}%)`); g.addColorStop(.5, `hsl(${cores.h} ${cores.s}% ${cores.l * claro * .72}%)`); g.addColorStop(1, `hsl(${cores.h - 8} ${cores.s}% ${cores.l * claro * .34}%)`);
        ctx.fillStyle = g; ctx.strokeStyle = `hsl(42 78% ${74 * claro}%)`; ctx.lineWidth = r * .05;
      }
      ctx.fill(); ctx.stroke();
      const c = aplicar(m, f.centro), a = aplicar(m, f.dir), b = aplicar(m, f.cima);
      ctx.save();
      ctx.transform(a[0], -a[1], -b[0], b[1], x + c[0] * r, y - c[1] * r);
      const texto = String(d.textos[i]);
      if (cores.faces) {
        const l = f.interno * r;
        ctx.drawImage(cores.faces, i * FACE, 0, FACE, FACE, -l, -l, l * 2, l * 2);
        ctx.fillStyle = `rgba(5,2,3,${t === 1 && i !== d.alvo ? .55 : (1 - claro) * .7})`; ctx.fillRect(-l, -l, l * 2, l * 2);
        ctx.restore();
        return;
      }
      ctx.font = `700 ${r * f.interno * (texto.length > 1 ? .95 : 1.2)}px Alegreya, Georgia, serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = t === 1 && i !== d.alvo ? .35 : 1;
      ctx.fillStyle = cores.morte ? "#ff5a3c" : "#ffe9ac";
      if (!cores.morte) { ctx.shadowColor = "#1a0a00"; ctx.shadowBlur = r * .08; ctx.shadowOffsetY = r * .02; }
      ctx.fillText(texto, 0, r * f.interno * .06);
      ctx.restore();
    });
  }

  // Rola e resolve quando todos os dados pararem.
  window.animarDados = (canvas, { lados, resultados, doMestre, base, extras, morte }) => (morte ? carregarFaces() : Promise.resolve()).then(imagem => new Promise(pronto => {
    const dados = preparar(lados, resultados, base, extras, morte), dpr = Math.min(devicePixelRatio || 1, 2);
    const largura = canvas.parentElement.clientWidth;
    const porLinha = Math.min(dados.length, dados.length > 12 ? 5 : Math.max(2, Math.floor(largura / 105)), 5);
    const linhas = Math.ceil(dados.length / porLinha);
    const passo = Math.min(largura / porLinha, dados.length === 1 ? 210 : 140), r = passo * .44, altura = linhas * passo + 40;
    canvas.width = largura * dpr; canvas.height = altura * dpr;
    canvas.style.height = altura + "px";
    const ctx = canvas.getContext("2d");
    const cores = morte ? { ...MORTE, faces: lados === 6 && imagem } : doMestre ? { h: 46, s: 82, l: 46 } : { h: 27, s: 88, l: 47 }, BASE = { h: 358, s: 78, l: 44 };
    const DURACAO = 1700, solidos3d = morte ? null : resina(dados, r * dpr), cor = doMestre ? CORES.mestre : CORES.jogador;
    const cada = dados.map((d, i) => {
      const lin = Math.floor(i / porLinha), naLinha = Math.min(porLinha, dados.length - lin * porLinha);
      return { lin, x: largura / 2 + (i % porLinha - (naLinha - 1) / 2) * passo, faiscas: morte ? [] : Array.from({ length: dados.length > 6 ? 8 : 26 }, () => [Math.random() * .85, Math.random() * 6.3, .4 + Math.random(), Math.random()]) };
    });
    const onde = (i, t) => [cada[i].x - Math.pow(1 - t, 2.2) * largura * .75, 34 + cada[i].lin * passo + r, Math.abs(Math.cos(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.6) * 90];
    // Rastro de brasa e faíscas atrás do dado.
    function rastro(i, t, base) {
      if (t <= 0 || t >= 1) return;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const quente = base ? "255,70,40" : "255,140,40";
      for (let j = 1; j < 7; j++) {
        const s = t - j * .022; if (s < 0) break;
        const [x, y, p] = onde(i, s), l = ctx.createRadialGradient(x, y - p, 0, x, y - p, r * (1 - j * .07));
        l.addColorStop(0, `rgba(${quente},${.34 * (1 - t) * (1 - j / 8)})`); l.addColorStop(1, `rgba(${quente},0)`);
        ctx.fillStyle = l; ctx.fillRect(x - r, y - p - r, r * 2, r * 2);
      }
      ctx.lineCap = "round";
      for (const [nasce, g, v, tom] of cada[i].faiscas) {
        const idade = (t - nasce) / .3; if (idade <= 0 || idade >= 1) continue;
        const [x, y, p] = onde(i, nasce), ax = Math.cos(g) * v * r, ay = Math.sin(g) * v * r * .7 - r * .4;
        const em = q => [x + Math.cos(g) * r * .7 + ax * q, y - p + Math.sin(g) * r * .6 + ay * q + r * .7 * q * q];
        ctx.strokeStyle = `rgba(255,${150 + tom * 90 | 0},${60 + tom * 80 | 0},${(1 - idade) * .9})`; ctx.lineWidth = r * (.014 + tom * .026);
        ctx.beginPath(); ctx.moveTo(...em(idade)); ctx.lineTo(...em(Math.max(0, idade - .16))); ctx.stroke();
      }
      ctx.restore();
    }
    const quadro = ms => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, altura);
      const ts = dados.map(d => Math.max(0, Math.min(1, ms / DURACAO - d.atraso)));
      if (solidos3d) solidos3d.pintar(dados.map((d, i) => mult(giro(d.eixo, Math.pow(1 - ts[i], 2.2) * d.voltas), d.fim)), ts.map(t => Math.max(0, t * 8 - 7)), cor);
      dados.forEach((d, i) => {
        const t = ts[i], [x, y, pulo] = onde(i, t);
        ctx.fillStyle = `rgba(0,0,0,${.35 - pulo / 400})`;
        ctx.beginPath(); ctx.ellipse(x, y + r * .95, r * .75, r * .13, 0, 0, 7); ctx.fill();
        if (!morte) rastro(i, t, d.base);
        if (morte) {
          const luz = ctx.createRadialGradient(x, y, r * .3, x, y, r * 1.35);
          luz.addColorStop(0, "#ff2a1470"); luz.addColorStop(1, "#ff2a1400");
          ctx.fillStyle = luz; ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
        } else {
          const luz = ctx.createRadialGradient(x, y - pulo, r * .5, x, y - pulo, r * 1.35);
          luz.addColorStop(0, d.base ? "#ff4a3a59" : "#ff9a3a59"); luz.addColorStop(.4, d.base ? "#ff4a3a26" : "#ff9a3a26"); luz.addColorStop(.75, d.base ? "#ff4a3a08" : "#ff9a3a08"); luz.addColorStop(1, "#ff9a3a00");
          ctx.fillStyle = luz; ctx.fillRect(x - r * 1.4, y - pulo - r * 1.4, r * 2.8, r * 2.8);
        }
        if (solidos3d) { const [cx, cy, l] = solidos3d.casa(i), m = r * FOLGA; ctx.drawImage(solidos3d.imagem, cx, cy, l, l, x - m, y - pulo - m, m * 2, m * 2); }
        else desenhar(ctx, d, x, y - pulo, r, t, d.base ? BASE : cores);
        if (morte) raios(ctx, x, y - pulo, r, .5 + t * .5);
      });
    };
    const FIM = DURACAO * 1.13;
    // Último quadro, sempre com a imagem inteira.
    let acabou = false;
    const parar = () => { if (acabou) return; acabou = true; if (solidos3d) solidos3d.medir(1); quadro(FIM); if (solidos3d) solidos3d.soltar(); pronto(); };
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return parar();
    let inicio, conta = 0;
    const passoAnim = agora => {
      inicio ??= agora;
      if (acabou) return;
      if (agora - inicio >= FIM) return parar();
      if (++conta === 7 && solidos3d && agora - inicio > 7 * 27) solidos3d.medir(.55); // aparelho lento: menos pontos enquanto rola
      quadro(agora - inicio);
      requestAnimationFrame(passoAnim);
    };
    requestAnimationFrame(passoAnim);
    setTimeout(parar, FIM + 1500); // se a aba for escondida no meio, o navegador para os quadros
  }));
})();
