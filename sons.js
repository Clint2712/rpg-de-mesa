// Sons das animações: gravações reais (domínio público; a do raio é MIT, ver sons/LICENCA-raio.txt), montadas em camadas no ritmo de cada cena. Uso: somDe("corte").
(() => {
  const IGUAIS = { furo: "perfuracao" }, prontos = {};
  const NOMES = ["corte", "perfuracao", "impacto", "bola", "raio", "gelo", "veneno", "arcano", "fogo", "agua", "ar", "terra", "luz", "trevas", "cura", "escudo", "barreira", "esquiva", "vencedor", "morte-chega", "risada", "morte-vai", "morte"];
  let ctx, saida, pedido;
  // Baixa tudo (uns 750 KB) ao entrar na sala, sem atrapalhar a abertura; um som que falhar só fica mudo.
  const carregar = () => pedido ??= (async () => {
    const mesa = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100);
    for (const n of NOMES) try {
      const r = await fetch(`sons/${n}.mp3`);
      if (r.ok) prontos[n] = await mesa.decodeAudioData(await r.arrayBuffer());
    } catch { /* sem este som, a animação aparece igual */ }
  })();
  window.somDe = nome => {
    try {
      const b = prontos[IGUAIS[nome] || nome];
      if (!b || !ctx || ctx.state !== "running" || document.hidden) return;
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(saida); s.start();
    } catch { /* sem som, a animação aparece igual */ }
  };
  somDe.carregar = carregar;
  // O navegador só libera o som depois de um toque na página.
  const liberar = () => {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        saida = ctx.createDynamicsCompressor(); // segura o volume quando dois sons batem juntos
        saida.threshold.value = -6; saida.ratio.value = 6; saida.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
    } catch { /* sem som */ }
  };
  for (const e of ["pointerup", "keydown"]) addEventListener(e, liberar, { capture: true, passive: true });
})();
