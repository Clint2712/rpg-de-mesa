// A cena do dado da morte, com os vídeos de Clinto: no 6 a Morte ataca; de 1 a 5 ela vai embora. Aparece dentro de #rolando.
const morte = (() => {
  const NOMES = ["morte-ataca", "morte-vai-embora"], prontos = {}, mostrados = new Set();
  let novos = [], devendo = 0, pedido, cinco = null;
  const esperar = ms => new Promise(ok => setTimeout(ok, ms)), caixa = () => document.getElementById("rolando");
  // Baixa os dois vídeos (5 MB) depois de entrar na sala; se a cena vier antes, o navegador toca enquanto baixa.
  const carregar = () => pedido ??= (async () => {
    for (const n of NOMES) try {
      const r = await fetch(`videos/${n}.mp4`);
      if (r.ok) prontos[n] = URL.createObjectURL(await r.blob());
    } catch { /* toca direto do endereço */ }
  })();
  function dizer(texto) { const p = document.createElement("p"); p.className = "morreu"; p.setAttribute("role", "status"); p.textContent = texto; caixa().append(p); }
  // Toca até o fim. quem() diz o texto da morte quando já souber de quem é.
  async function tocar(morre, quem) {
    const nome = NOMES[morre ? 0 : 1], v = document.createElement("video"), quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    limpar();
    v.playsInline = true; v.preload = "auto"; v.setAttribute("aria-hidden", "true");
    v.src = prontos[nome] || `videos/${nome}.mp4`;
    caixa().prepend(v);
    let acabou = false, relogio;
    if (morre) { // a foice já bateu no chão
      const inicio = Date.now();
      relogio = setInterval(() => {
        const passou = Date.now() - inicio, texto = passou > (quieto ? 1900 : 5400) && quem(passou > 8000);
        if (texto) { clearInterval(relogio); if (!acabou) dizer(texto); }
      }, 200);
    }
    if (quieto) { v.currentTime = morre ? 9 : 4; await esperar(5000); } // com "reduzir movimento", só um quadro parado
    else {
      const fim = new Promise(ok => { v.onended = v.onerror = ok; setTimeout(ok, 17000); }); // se a aba for escondida, o navegador pausa
      // O som vai junto com o vídeo, para a voz bater com a boca. Se o aparelho não deixar, o vídeo toca mudo e o som vem à parte.
      v.play().catch(() => { v.muted = true; v.onplaying = () => { v.onplaying = null; somDe(nome); }; return v.play(); }).catch(() => {});
      await fim; await esperar(400);
    }
    acabou = true; clearInterval(relogio);
  }
  function limpar() { for (const x of caixa().querySelectorAll("video, .morreu, .prazo")) x.remove(); }
  return {
    carregar, limpar,
    // O dado: a cena começa junto com ele.
    async dado(morre) {
      let disse = false;
      await tocar(morre, ultimo => {
        if (!novos.length) return ultimo && "O personagem morreu";
        disse = true;
        for (const m of novos) mostrados.add(m.id);
        return `${novos.map(m => m.nome || "O personagem").join(" e ")} ${novos.length > 1 ? "morreram" : "morreu"}`;
      });
      if (morre && !disse) devendo = Date.now();
    },
    // No 5, o servidor rola em seguida o dado de turnos, no mesmo instante.
    ehDosTurnos(r) {
      const sim = !r.morte && cinco !== null && r.criada_em === cinco;
      cinco = r.morte && r.resultados[0] === 5 ? r.criada_em : null;
      return sim;
    },
    async prazo(nome, turnos) {
      const caixinha = document.createElement("div"), forte = document.createElement("strong"), resto = document.createElement("span");
      caixinha.className = "prazo"; caixinha.setAttribute("role", "status");
      forte.textContent = turnos === 1 ? `${nome} só tem 1 turno antes de morrer` : `${nome} só tem ${turnos} turnos antes de morrer`;
      resto.textContent = "Só a cura antes disso salva.";
      caixinha.append(forte, resto); caixa().append(caixinha);
      await esperar(7000);
      caixinha.remove();
    },
    // O combate avisa quem acabou de morrer, antes de o dado parar.
    avisar(lista) { novos = lista; },
    // Verdadeiro uma vez, quando a morte desta pessoa já apareceu na cena do dado.
    jaApareceu(id) {
      if (mostrados.delete(id)) return true;
      const deve = Date.now() - devendo < 30000; devendo = 0;
      return deve;
    },
    // A morte que chega sem dado: os turnos do 5 acabaram.
    async sozinha(nome) {
      if (document.hidden) return;
      const c = caixa();
      document.getElementById("resultado").textContent = "";
      c.className = "da-morte sem-dado"; c.hidden = false;
      if (c.showPopover) { if (c.matches(":popover-open")) c.hidePopover(); c.showPopover(); }
      await tocar(true, () => `${nome || "O personagem"} morreu`);
      c.hidden = true; limpar();
    }
  };
})();
