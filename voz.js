// Chat de voz: cada pessoa se conecta direto às outras (WebRTC). O canal da sala só apresenta uma à outra.
window.criarVoz = ({ canal, meuId, chave, aoMudar }) => {
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const pares = new Map(); // chave da outra pessoa -> { pc, som, espera, id }
  let microfone = null, mudo = false, silenciados = new Set(), conhecido = false;

  const enviar = (para, dados) => canal.send({ type: "broadcast", event: "sinal", payload: { de: chave, id: meuId, para, ...dados } });
  // Está online quem tem a mesa na tela ou está na voz; "voz" separa os dois casos.
  const anunciar = () => canal.state !== "joined" ? null : microfone || !document.hidden ? canal.track({ id: meuId, mudo, voz: !!microfone }) : canal.untrack();
  const presentes = () => Object.entries(canal.presenceState()).map(([c, [p]]) => ({ chave: c, ...p }));
  const naVoz = () => presentes().filter(p => p.voz);

  function fechar(c) {
    const p = pares.get(c);
    if (!p) return;
    pares.delete(c);
    p.pc.onconnectionstatechange = null;
    p.pc.close();
    p.som.srcObject = null;
  }
  function abrir(c, id) {
    fechar(c);
    const pc = new RTCPeerConnection({ iceServers: ICE }), som = new Audio();
    const p = { pc, som, id, espera: [] };
    pares.set(c, p);
    som.muted = silenciados.has(id);
    for (const t of microfone.getTracks()) pc.addTrack(t, microfone);
    pc.ontrack = ev => { som.srcObject = ev.streams[0]; som.play().catch(() => {}); };
    pc.onicecandidate = ev => { if (ev.candidate) enviar(c, { ice: ev.candidate }); };
    pc.onconnectionstatechange = () => {
      aoMudar();
      if (pc.connectionState === "failed" && chave < c) setTimeout(() => { if (pares.get(c) === p) chamar(c, id); }, 3000);
    };
    return p;
  }
  async function chamar(c, id) {
    const { pc } = abrir(c, id);
    await pc.setLocalDescription();
    enviar(c, { descricao: pc.localDescription });
  }
  // Dos dois lados, só o de chave menor chama; o outro responde.
  function sincronizar() {
    if (microfone) {
      const outros = naVoz().filter(p => p.chave !== chave);
      for (const c of [...pares.keys()]) if (!outros.some(o => o.chave === c)) fechar(c);
      for (const o of outros) if (!pares.has(o.chave) && chave < o.chave) chamar(o.chave, o.id);
    }
    aoMudar();
  }
  async function receber({ de, id, para, descricao, ice }) {
    if (para !== chave || !microfone) return;
    if (descricao) {
      const p = descricao.type === "offer" ? abrir(de, id) : pares.get(de);
      if (!p) return;
      await p.pc.setRemoteDescription(descricao);
      for (const i of p.espera.splice(0)) await p.pc.addIceCandidate(i);
      if (descricao.type === "offer") {
        await p.pc.setLocalDescription();
        enviar(de, { descricao: p.pc.localDescription });
      }
    } else if (ice && pares.has(de)) {
      const p = pares.get(de);
      if (p.pc.remoteDescription) await p.pc.addIceCandidate(ice); else p.espera.push(ice);
    }
  }
  const aplicarMicrofone = () => microfone && microfone.getAudioTracks().forEach(t => { t.enabled = !mudo && !silenciados.has(meuId); });

  canal.on("presence", { event: "sync" }, () => { conhecido = true; sincronizar(); });
  // Um sinal por vez, na ordem em que chegam.
  let fila = Promise.resolve();
  canal.on("broadcast", { event: "sinal" }, m => { fila = fila.then(() => receber(m.payload)).catch(e => console.warn("voz:", e)); });

  return {
    async entrar() {
      if (!navigator.mediaDevices) throw { code: "SEM_MICROFONE" };
      const m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      microfone = m; mudo = false;
      aplicarMicrofone();
      await anunciar();
      sincronizar();
    },
    sair() {
      if (!microfone) return;
      microfone.getTracks().forEach(t => t.stop());
      microfone = null;
      [...pares.keys()].forEach(fechar);
      anunciar();
      aoMudar();
    },
    alternarMudo() { mudo = !mudo; aplicarMicrofone(); anunciar(); aoMudar(); },
    definirSilenciados(ids) {
      silenciados = new Set(ids);
      aplicarMicrofone();
      for (const p of pares.values()) p.som.muted = silenciados.has(p.id);
    },
    anunciar,
    ativa: () => !!microfone,
    mudo: () => mudo,
    // true ou false; null enquanto não há conexão para saber.
    online: id => canal.state !== "joined" || !conhecido ? null : id === meuId || presentes().some(p => p.id === id),
    // Texto do estado de voz de uma pessoa, ou "" se ela está fora da voz.
    estado(id) {
      const p = naVoz().find(x => x.id === id);
      if (!p) return "";
      if (silenciados.has(id)) return "silenciado pelo mestre";
      if (microfone && id !== meuId) {
        const par = [...pares.values()].find(x => x.id === id), e = par && par.pc.connectionState;
        if (e === "failed") return "sem conexão de voz";
        if (e !== "connected") return "conectando a voz";
      }
      return p.mudo ? "microfone desligado" : "na voz";
    },
    _pares: pares
  };
};
