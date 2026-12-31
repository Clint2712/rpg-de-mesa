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

  const INCLINA = mult(giro([1, 0, 0], .2), giro([0, 1, 0], -.2)), LUZ = uni([-.4, .7, 1]);

  // d100 são dois dados de 10: dezena e unidade (00 e 0 valem 100).
  // "base" é o d6 do combate: vem primeiro e em vermelho, porque é ele que decide o crítico.
  function preparar(lados, resultados, base, extras) {
    const um = (l, valor, textos) => {
      const f = solido(l)[valor];
      return { faces: solido(l), textos, alvo: valor, fim: mult(INCLINA, [f.dir, f.cima, f.n]),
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
    const dados = preparar(lados, resultados, base, extras), dpr = Math.min(devicePixelRatio || 1, 2);
    const largura = canvas.parentElement.clientWidth;
    const porLinha = Math.min(dados.length, dados.length > 12 ? 5 : Math.max(2, Math.floor(largura / 105)), 5);
    const linhas = Math.ceil(dados.length / porLinha);
    const passo = Math.min(largura / porLinha, dados.length === 1 ? 210 : 140), r = passo * .44, altura = linhas * passo + 40;
    canvas.width = largura * dpr; canvas.height = altura * dpr;
    canvas.style.height = altura + "px";
    const ctx = canvas.getContext("2d");
    const cores = morte ? { ...MORTE, faces: lados === 6 && imagem } : doMestre ? { h: 46, s: 82, l: 46 } : { h: 27, s: 88, l: 47 }, BASE = { h: 358, s: 78, l: 44 };
    const DURACAO = 1700;
    const quadro = ms => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, altura);
      dados.forEach((d, i) => {
        const t = Math.max(0, Math.min(1, ms / DURACAO - d.atraso)), lin = Math.floor(i / porLinha);
        const naLinha = Math.min(porLinha, dados.length - lin * porLinha);
        const x = largura / 2 + (i % porLinha - (naLinha - 1) / 2) * passo - Math.pow(1 - t, 2.2) * largura * .75;
        const pulo = Math.abs(Math.cos(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.6) * 90;
        const y = 34 + lin * passo + r;
        ctx.fillStyle = `rgba(0,0,0,${.35 - pulo / 400})`;
        ctx.beginPath(); ctx.ellipse(x, y + r * .95, r * .75, r * .13, 0, 0, 7); ctx.fill();
        if (morte) {
          const luz = ctx.createRadialGradient(x, y, r * .3, x, y, r * 1.35);
          luz.addColorStop(0, "#ff2a1470"); luz.addColorStop(1, "#ff2a1400");
          ctx.fillStyle = luz; ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
        } else {
          const luz = ctx.createRadialGradient(x, y - pulo, r * .5, x, y - pulo, r * 1.35);
          luz.addColorStop(0, d.base ? "#ff4a3a66" : "#ffad4266"); luz.addColorStop(1, "#ffad4200");
          ctx.fillStyle = luz; ctx.fillRect(x - r * 1.4, y - pulo - r * 1.4, r * 2.8, r * 2.8);
        }
        desenhar(ctx, d, x, y - pulo, r, t, d.base ? BASE : cores);
        if (morte) raios(ctx, x, y - pulo, r, .5 + t * .5);
      });
    };
    const FIM = DURACAO * 1.13;
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) { quadro(FIM); return pronto(); }
    let inicio;
    const passoAnim = agora => {
      inicio ??= agora;
      quadro(agora - inicio);
      if (agora - inicio < FIM) requestAnimationFrame(passoAnim); else pronto();
    };
    requestAnimationFrame(passoAnim);
    setTimeout(() => { quadro(FIM); pronto(); }, FIM + 1500); // se a aba for escondida no meio, o navegador para os quadros
  }));
})();
