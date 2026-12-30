// Sons das animações, feitos na hora pelo navegador (nenhum arquivo para baixar). Uso: somDe("corte").
// Cada som usa o mesmo relógio da animação dele: os números são os segundos em que a cena bate.
(() => {
  const VOLUME = .72, FORCA = { corte: 1.59, perfuracao: 1.31, impacto: 0.73, bola: 0.67, raio: 1.7, gelo: 1.91, veneno: 0.92, arcano: 1.08, fogo: 0.67, agua: 0.7, ar: 0.74, terra: 0.77, luz: 0.5, trevas: 1.18, cura: 0.81, escudo: 1.03, barreira: 0.95, esquiva: 1.9, vencedor: 0.96, "morte-chega": 1.25, "morte-prepara": 1.72, "morte-vai": 1.19, morte: 0.54 };
  let ctx, saida;
  const preparar = c => {
    // Um limitador no fim evita estalo quando dois sons batem juntos; a sala dá um eco curto.
    const limite = c.createDynamicsCompressor(), geral = c.createGain(), eco = c.createConvolver(), volta = c.createGain(), t = c.sampleRate;
    limite.threshold.value = -9; limite.ratio.value = 8; limite.attack.value = .002; limite.release.value = .16;
    geral.gain.value = VOLUME; geral.connect(limite).connect(c.destination);
    const sala = c.createBuffer(2, t * 1.8, t);
    for (let k = 0; k < 2; k++) { const d = sala.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    eco.buffer = sala; volta.gain.value = .55; eco.connect(volta).connect(geral);
    const b = c.createBuffer(1, t * 2, t), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return { geral, eco, b };
  };

  // As peças de que os sons são feitos. z: instante em que o som começa; e: quanto vai para o eco.
  const oficina = (c, m0, z, nome) => {
    // Cada som passa pelo próprio volume, para nenhum estourar nem sumir perto dos outros.
    const m = { ...m0, geral: c.createGain(), eco: c.createGain() }; m.geral.gain.value = m.eco.gain.value = FORCA[nome] || 1; m.geral.connect(m0.geral); m.eco.connect(m0.eco);
    const ligar = (no, g, e = .2) => { no.connect(g); g.connect(m.geral); if (e) { const s = c.createGain(); s.gain.value = e; g.connect(s).connect(m.eco); } };
    const envelope = (g, q, dura, v, sobe, fim) => {
      g.gain.setValueAtTime(.0001, q); g.gain.linearRampToValueAtTime(v, q + sobe);
      if (fim) { g.gain.setValueAtTime(v, Math.max(q + sobe, q + dura - fim)); g.gain.linearRampToValueAtTime(.0001, q + dura); } else g.gain.exponentialRampToValueAtTime(.0001, q + dura);
    };
    // Sopro, golpe, fogo, água: chiado que passa por um filtro que vai de f0 a f1.
    const ar = (q, dura, { f0, f1 = f0, fm, tipo = "bandpass", Q = 1, v = .3, sobe = .005, fim = 0, e, treme }) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); q += z;
      s.buffer = m.b; s.loop = true; f.type = tipo; f.Q.value = Q;
      f.frequency.setValueAtTime(f0, q);
      if (fm) f.frequency.exponentialRampToValueAtTime(fm, q + dura * .5);
      f.frequency.exponentialRampToValueAtTime(f1, q + dura);
      envelope(g, q, dura, v, sobe, fim);
      if (treme) { const o = c.createOscillator(), p = c.createGain(); o.frequency.value = treme[0]; p.gain.value = v * treme[1]; o.connect(p).connect(g.gain); o.start(q + sobe); o.stop(q + dura * .8); }
      s.connect(f); ligar(f, g, e); s.start(q, Math.random()); s.stop(q + dura + .05);
    };
    const tom = (q, dura, { f0, f1 = f0, tipo = "sine", v = .3, sobe = .004, fim = 0, e, corta, desafina = 0 }) => {
      const o = c.createOscillator(), g = c.createGain(); q += z;
      o.type = tipo; o.detune.value = desafina; o.frequency.setValueAtTime(f0, q); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, q + dura);
      envelope(g, q, dura, v, sobe, fim);
      let no = o; if (corta) { no = c.createBiquadFilter(); no.type = "lowpass"; no.frequency.setValueAtTime(corta[0], q); no.frequency.exponentialRampToValueAtTime(corta[1] || corta[0], q + dura); o.connect(no); }
      ligar(no, g, e); o.start(q); o.stop(q + dura + .05);
    };
    const metal = (q, f, dura, v, e = .35) => [[1, 1], [1.47, .7], [2.09, .55], [2.76, .45], [3.62, .3], [5.4, .2]].forEach(([r, a]) => tom(q, dura / Math.sqrt(r), { f0: f * r, v: v * a, e }));
    const sino = (q, f, dura, v, e = .6) => [[1, 1], [2, .45], [3.01, .25], [4.17, .14]].forEach(([r, a]) => tom(q, dura / r, { f0: f * r, v: v * a, e }));
    // O grave que o celular não toca vem acompanhado de um estalo médio, que ele toca.
    const baque = (q, f, dura, v) => { tom(q, dura, { f0: f, f1: f * .35, v: v * .55, e: .15 }); tom(q, dura * .5, { f0: f * 3.4, f1: f * 1.1, tipo: "triangle", v: v * .4, e: .2 }); ar(q, dura * .4, { f0: 2600, f1: 320, tipo: "lowpass", v: v * .9, e: .25 }); };
    const varios = (n, de, ate, faz) => { for (let i = 0; i < n; i++) faz(de + (ate - de) * (i + Math.random()) / n, i); };
    return { ar, tom, metal, sino, baque, varios, a: (x, y) => x + Math.random() * (y - x) };
  };

  const SONS = {
    // Ataques
    corte: ({ ar, metal }) => { ar(0, .26, { f0: 500, f1: 6500, Q: 1.4, v: .9, sobe: .12 }); metal(.17, 1900, .9, .07); ar(.2, .3, { f0: 2600, f1: 500, tipo: "lowpass", v: .8 }); ar(.26, .4, { f0: 700, f1: 200, Q: 2, v: .6 }); },
    perfuracao: ({ ar, baque, tom, varios, a }) => { ar(0, .27, { f0: 3800, f1: 1500, Q: 7, v: 1.4, sobe: .2 }); baque(.27, 170, .3, .9); tom(.28, .5, { f0: 96, tipo: "triangle", v: .3 }); varios(9, .29, .8, q => tom(q, .16, { f0: a(2800, 6500), v: .06, e: .5 })); },
    impacto: ({ ar, baque, varios, a }) => { ar(0, .18, { f0: 200, f1: 900, v: .5, sobe: .15 }); baque(.18, 120, .7, 1.3); ar(.18, .5, { f0: 2200, f1: 200, tipo: "lowpass", v: .9 }); varios(12, .3, 1.1, q => ar(q, .07, { f0: a(500, 1900), Q: 4, v: a(.15, .5) })); },
    bola: ({ ar, tom, baque, varios, a }) => { ar(0, .58, { f0: 180, f1: 1300, tipo: "lowpass", v: .7, sobe: .5 }); baque(.55, 95, 1.1, 1.3); ar(.55, 1.25, { f0: 3600, f1: 160, tipo: "lowpass", v: 1, sobe: .02 }); tom(.55, .9, { f0: 60, f1: 28, v: .3 }); varios(16, .75, 1.75, q => ar(q, .04, { f0: a(1500, 4500), Q: 3, v: a(.1, .45) })); },
    raio: ({ ar, tom }) => { [.03, .36, .68, 1].forEach((q, i) => { const v = 1 - i * .12; ar(q, .16, { f0: 7000, f1: 1800, tipo: "highpass", v: .55 * v, sobe: .002 }); tom(q, .22, { f0: 120, f1: 55, tipo: "sawtooth", v: .28 * v, corta: [3500, 400] }); ar(q + .04, .75, { f0: 420, f1: 70, tipo: "lowpass", v: 1.2 * v, e: .4 }); }); },
    gelo: ({ ar, tom, varios, a }) => { ar(0, 1.55, { f0: 900, fm: 2600, f1: 1300, Q: 3, v: .6, sobe: .5, treme: [5, .3] }); varios(16, .1, 1.1, q => tom(q, a(.15, .5), { f0: a(2100, 5600), v: .07, e: .7 })); varios(9, .15, .9, q => ar(q, .05, { f0: a(2500, 5000), Q: 6, v: .8 })); },
    veneno: ({ ar, tom, varios, a }) => { ar(0, 1.5, { f0: 3800, f1: 2400, tipo: "highpass", v: .13, sobe: .3, fim: .5 }); varios(20, .05, 1.35, q => { const f = a(140, 420); tom(q, a(.07, .16), { f0: f, f1: f * 2.1, v: a(.2, .42), sobe: .015 }); }); ar(0, 1.4, { f0: 260, f1: 130, tipo: "lowpass", v: .5, sobe: .3 }); },
    arcano: ({ ar, tom, sino, varios, a }) => { [220, 277.2, 329.6, 440].forEach((f, i) => tom(.04 * i, 1.6, { f0: f * .5, f1: f, tipo: "triangle", v: .13, sobe: .6, fim: .5, desafina: a(-9, 9), e: .7 })); varios(12, .1, 1.2, (q, i) => tom(q, .35, { f0: 880 * 2 ** (i % 6 / 6), v: .06, e: .8 })); sino(.66, 659, 1.2, .2); ar(1.1, .7, { f0: 600, f1: 5200, Q: 2, v: .4, sobe: .5 }); },
    // Elementos
    fogo: ({ ar, varios, a }) => { ar(0, 2.15, { f0: 260, fm: 1200, f1: 280, tipo: "lowpass", v: .95, sobe: .55, fim: .8, treme: [9, .25] }); ar(.1, 1.7, { f0: 900, f1: 500, Q: .8, v: .3, sobe: .5, fim: .7, treme: [13, .4] }); varios(26, .2, 1.9, q => ar(q, .035, { f0: a(1300, 4200), Q: 3, v: a(.2, .7) })); },
    agua: ({ ar, tom, varios, a }) => { ar(0, 2.15, { f0: 300, fm: 1500, f1: 320, tipo: "lowpass", v: .85, sobe: .8, fim: 1 }); ar(.5, 1.3, { f0: 2600, f1: 1500, Q: .7, v: .28, sobe: .4, fim: .7, treme: [4, .4] }); varios(15, .3, 2, q => { const f = a(380, 950); tom(q, .09, { f0: f, f1: f * 1.8, v: a(.08, .2), sobe: .01, e: .5 }); }); },
    ar: ({ ar }) => { ar(0, 2.15, { f0: 350, fm: 1500, f1: 420, Q: 4, v: 1.5, sobe: .5, fim: 1, treme: [3, .35] }); ar(.15, 1.8, { f0: 900, fm: 2900, f1: 800, Q: 7, v: .8, sobe: .6, fim: .8, treme: [4.3, .5] }); },
    terra: ({ ar, tom, baque, varios, a }) => { ar(0, 2.1, { f0: 260, fm: 620, f1: 180, tipo: "lowpass", v: 1.3, sobe: .35, fim: .9, treme: [11, .4] }); tom(0, 1.9, { f0: 46, f1: 34, v: .2, sobe: .3, fim: .8 }); varios(9, .15, 1.6, q => baque(q, a(90, 190), .22, a(.25, .7))); varios(14, .2, 1.9, q => ar(q, .06, { f0: a(400, 1500), Q: 4, v: a(.15, .5) })); },
    luz: ({ tom, sino }) => { [261.6, 329.6, 392, 523.3].forEach((f, i) => { tom(0, 2.1, { f0: f, tipo: "triangle", v: .13, sobe: .7, fim: .9, desafina: 5, e: .7 }); tom(0, 2.1, { f0: f, v: .1, sobe: .7, fim: .9, desafina: -6, e: .7 }); sino(.35 + i * .17, f * 4, 1.1, .07); }); },
    trevas: ({ ar, tom }) => { [55, 58.3, 82.4].forEach(f => tom(0, 2.15, { f0: f, f1: f * .84, tipo: "sawtooth", v: .3, sobe: .7, fim: .9, corta: [900, 260], e: .6 })); [.3, .8, 1.25].forEach(q => ar(q, .5, { f0: 1500, fm: 3100, f1: 1200, Q: 5, v: .5, sobe: .2, e: .9 })); },
    cura: ({ tom, sino }) => { [523.3, 659.3, 784, 987.8, 1174.7, 1568].forEach((f, i) => sino(.12 + i * .16, f, 1.3, .16, .8)); [261.6, 392].forEach(f => tom(0, 2, { f0: f, tipo: "triangle", v: .13, sobe: .6, fim: .9, e: .6 })); },
    // Defesas
    escudo: ({ ar, metal, baque }) => { ar(.2, .32, { f0: 400, f1: 2400, Q: 1.5, v: .5, sobe: .28 }); baque(.51, 210, .3, .9); metal(.51, 520, 1.1, .17); metal(.52, 1310, .6, .07); },
    barreira: ({ ar, tom, sino, a }) => { [196, 294, 392].forEach(f => tom(0, 1.7, { f0: f * .7, f1: f, tipo: "triangle", v: .15, sobe: .3, fim: .6, desafina: a(-8, 8), e: .6 })); tom(.54, .5, { f0: 900, f1: 140, tipo: "square", v: .13, corta: [3000, 500], e: .6 }); sino(.54, 784, 1.1, .2); ar(.54, .5, { f0: 4200, f1: 700, Q: 1.5, v: .55, e: .6 }); },
    esquiva: ({ ar }) => { ar(.18, .26, { f0: 260, f1: 1100, Q: 1.5, v: .7, sobe: .12 }); ar(.34, .28, { f0: 1000, f1: 6000, Q: 1.8, v: .95, sobe: .14 }); ar(.95, .32, { f0: 1100, f1: 260, Q: 1.5, v: .5, sobe: .14 }); },
    // Fim do combate
    vencedor: ({ tom, baque, sino }) => {
      const metais = (q, d, ...fs) => fs.forEach(f => [-6, 6].forEach(x => tom(q, d, { f0: f, tipo: "sawtooth", v: .085, sobe: .035, fim: Math.min(.25, d * .4), corta: [2600, 1100], desafina: x, e: .5 })));
      metais(.1, .2, 392, 261.6); metais(.32, .2, 392, 261.6); metais(.54, .2, 392, 261.6); metais(.76, .6, 523.3, 329.6, 261.6); metais(1.4, .4, 466.2, 349.2, 233.1); metais(1.82, .4, 587.3, 349.2, 293.7); metais(2.24, 1.7, 784, 523.3, 392, 261.6, 130.8);
      [.1, .76, 1.4, 1.82, 2.24].forEach(q => baque(q, 105, .5, .75)); [1047, 1319, 1568, 2093].forEach((f, i) => sino(2.3 + i * .13, f, 1.3, .05));
    },
    // A Morte
    "morte-chega": ({ ar, tom, metal, varios, a }) => { [49, 51.9].forEach(f => tom(0, 2.1, { f0: f, tipo: "sawtooth", v: .3, sobe: 1, fim: .7, corta: [320, 180], e: .6 })); ar(0, 1.9, { f0: 400, fm: 900, f1: 350, Q: 4, v: .55, sobe: .9, fim: .7, e: .7 }); varios(6, .5, 1.6, q => metal(q, a(1500, 2600), .16, .03)); },
    "morte-prepara": ({ sino, tom, ar }) => { sino(0, 98, 2.8, .4, .8); sino(0, 233, 2, .2, .8); tom(0, 2.4, { f0: 65.4, f1: 61, tipo: "sawtooth", v: .25, sobe: .1, corta: [420, 90], e: .5 }); ar(0, .9, { f0: 3000, f1: 500, Q: 3, v: .3, sobe: .15, e: .8 }); },
    "morte-vai": ({ ar, tom }) => { ar(.25, 2.1, { f0: 1700, f1: 220, Q: 3, v: .8, sobe: .6, e: .9 }); tom(.2, 2.1, { f0: 110, f1: 41, tipo: "sawtooth", v: .2, sobe: .4, corta: [500, 90], e: .6 }); },
    morte: ({ ar, tom, baque, metal, sino, varios, a }) => {
      [49, 51.9].forEach(f => tom(0, 1.7, { f0: f, f1: f * 1.5, tipo: "sawtooth", v: .28, sobe: .8, corta: [250, 900], fim: .1, e: .5 }));
      ar(.35, .85, { f0: 300, f1: 1400, Q: 3, v: .5, sobe: .7, e: .5 });
      ar(1.36, .36, { f0: 350, f1: 7000, Q: 1.2, v: 1.5, sobe: .27 }); metal(1.62, 1500, 1.2, .1);
      baque(1.68, 110, 1.2, 1.5); tom(1.68, 1.4, { f0: 55, f1: 24, v: .35 }); ar(1.68, .45, { f0: 5200, f1: 1500, tipo: "highpass", v: .5, e: .5 });
      varios(24, 1.7, 2.6, q => tom(q, a(.06, .22), { f0: a(2400, 7500), v: a(.03, .11), e: .5 }));
      sino(2.75, 98, 2.4, .4, .8); sino(2.75, 233, 1.9, .3, .8);
    }
  };
  const IGUAIS = { furo: "perfuracao" };

  window.somDe = nome => {
    try {
      nome = IGUAIS[nome] || nome;
      if (!SONS[nome] || !ctx || ctx.state !== "running" || document.hidden) return;
      SONS[nome](oficina(ctx, saida, ctx.currentTime + .01, nome));
    } catch { /* sem som, a animação aparece igual */ }
  };
  // Para os testes: desenha o som na memória, sem tocar.
  somDe.forca = FORCA;
  somDe.nomes = Object.keys(SONS);
  somDe.gravar = async (nome, dura = 5) => { const c = new OfflineAudioContext(1, 44100 * dura, 44100); SONS[nome](oficina(c, preparar(c), .01, nome)); return (await c.startRendering()).getChannelData(0); };
  // O navegador só libera o som depois de um toque na página.
  const liberar = () => { try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); saida = preparar(ctx); } if (ctx.state === "suspended") ctx.resume(); } catch { /* sem som */ } };
  for (const e of ["pointerup", "keydown"]) addEventListener(e, liberar, { capture: true, passive: true });
})();
