// Lista de magias do manual, filtro por elemento, e os pedidos do jogador que o mestre aprova.
// Usa sb, sala, eu, personagens e as funções de apoio do index.html.
const CAMINHOS = { fogo: "Fogo", agua: "Água", ar: "Ar", terra: "Terra", luz: "Luz", trevas: "Trevas" };
// O Focus que a ficha tem para aquela exigência: o melhor dos Caminhos aceitos, ou o segundo ou terceiro melhor quando pede mais de um.
const focusDe = (d, g) => g.op.map(c => parseInt(d[c]) || 0).sort((a, b) => b - a)[(g.quantos || 1) - 1];
function iniciarMagias() {
  const janela = $("magias"), caixa = $("pedidos"), ICONES = { ...CAMINHOS, cura: "Cura" };
  let idSala = null, doManual = null, pedidos = [], filtro = null, versao = 0;
  const vistos = new Set(); // pedidos que já apareceram na tela
  const mestre = comoMestre;
  const simples = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const podeAprender = (d, m) => (m.cura || m.caminhos.length > 0) && m.caminhos.every(g => focusDe(d, g) >= g.min);
  const textoDe = m => `${m.exige}. Mana: ${m.mana}${m.sustentavel ? ", sustentável" : ""}.\n${m.resumo}\n${m.fonte}.`;

  async function buscar(id) {
    if (idSala !== id) return;
    const minha = ++versao, novos = await pedir(sb.rpc("ver_pedidos_magia", { p_sala: id }));
    if (idSala !== id || versao !== minha) return;
    pedidos = novos;
    desenhar();
    // Não interrompe quem está no meio de outra janela: aparece quando ela fechar.
    if (mestre() && !supervisando && pedidos.some(x => !vistos.has(x.id)) && [...document.querySelectorAll("dialog[open]")].every(d => d.id === "mapa")) abrirPedidos();
  }
  async function mandar(funcao, dados) {
    const id = idSala;
    try { await pedir(sb.rpc(funcao, dados)); }
    finally { avisarSala(); await Promise.all([personagens.buscar(id), buscar(id)]); }
  }
  // Só troca quando mudou, para o botão não sumir debaixo do dedo.
  function trocar(ul, chave, criar) {
    const c = JSON.stringify(chave);
    if (ul.dataset.chave === c) return;
    ul.dataset.chave = c;
    ul.replaceChildren(...criar());
  }
  function linhaDe(m, titulo, texto, ...fim) {
    const li = linha(titulo), s = document.createElement("small");
    li.firstChild.className = "item-nome"; s.textContent = texto;
    li.firstChild.append(s); li.append(...fim);
    return li;
  }

  // ---------- Pedidos, na tela do mestre ----------
  function desenhar() {
    const lista = mestre() ? pedidos : [], n = lista.length;
    $("painel-pedidos").hidden = !n;
    $("abrir-pedidos").textContent = n === 1 ? "Ver 1 pedido" : `Ver ${n} pedidos`;
    if (caixa.open) desenharPedidos();
    if (janela.open) procurar();
    personagens.desenhar(); // a ficha aberta mostra o que está esperando
  }
  function desenharPedidos() {
    for (const x of pedidos) vistos.add(x.id);
    const fichas = Object.fromEntries(personagens.lista().map(p => [p.id, p.dados]));
    const focusDaFicha = d => Object.keys(CAMINHOS).filter(c => parseInt(d[c])).map(c => `${CAMINHOS[c]} ${parseInt(d[c])}`).join(", ") || "nenhum";
    trocar($("lista-pedidos"), pedidos.map(x => [x, focusDaFicha(fichas[x.personagem] || {})]), () => pedidos.map(x => {
      const botoes = document.createElement("div");
      botoes.className = "acoes";
      if (!supervisando) botoes.append(
        criarBotao("Aprovar", "", `Aprovar ${x.magia.nome} para ${x.nome}`, async () => { await personagens.buscar(idSala); personagens.usarDoManual(x.magia, x); }),
        criarBotao("Recusar", "leve", `Recusar ${x.magia.nome} para ${x.nome}`, () => mandar("responder_magia", { p_pedido: x.id })));
      return linhaDe(x.magia, `${x.nome} quer aprender ${x.magia.nome}`, `Exige ${textoDe(x.magia)}\nFocus da ficha: ${focusDaFicha(fichas[x.personagem] || {})}.`, botoes);
    }));
    if (!pedidos.length && caixa.open) caixa.close();
  }
  function abrirPedidos() { avisar(null); desenharPedidos(); if (pedidos.length) caixa.showModal(); }
  $("abrir-pedidos").onclick = abrirPedidos;

  // ---------- Lista do manual ----------
  $("escolher-magia").onclick = ev => executar(ev.currentTarget, async () => {
    doManual = doManual || await pedir(sb.from("magias").select("*").order("id"));
    $("procurar-magia").value = ""; filtro = null;
    janela.showModal(); janela.scrollTop = 0;
    procurar();
    animarElemento.preparar();
  });
  $("procurar-magia").oninput = procurar;
  const elementos = Object.entries(ICONES).map(([e, nome]) => {
    const b = document.createElement("button"), i = document.createElement("img"), n = document.createElement("b");
    i.src = `visual/${e}.webp`; i.alt = "";
    b.type = "button"; b.append(i, nome, n);
    b.onclick = () => { filtro = filtro === e ? null : e; procurar(); if (filtro) animarElemento(e); };
    return [e, b, n];
  });
  $("elementos").append(...elementos.map(x => x[1]));
  function procurar() {
    const p = personagens.aberta();
    if (!p || !doManual) return;
    const d = p.dados, tudo = mestre(), palavras = simples($("procurar-magia").value).split(/\s+/).filter(Boolean);
    const pedido = m => pedidos.find(x => x.personagem === p.id && x.magia.id === m.id), sabidas = new Set((d.magias || []).map(m => m.nome));
    for (const [e, b, n] of elementos) { b.setAttribute("aria-pressed", filtro === e); n.textContent = e === "cura" ? "" : parseInt(d[e]) || 0; }
    const doElemento = m => !filtro || (filtro === "cura" ? m.cura : m.caminhos.some(g => g.op.includes(filtro) && (tudo || (parseInt(d[filtro]) || 0) >= g.min)));
    const achadas = doManual.filter(m => {
      const t = simples(`${m.nome} ${m.exige} ${m.resumo} ${m.fonte}`);
      return (tudo || podeAprender(d, m)) && doElemento(m) && palavras.every(x => t.includes(x));
    });
    const n = achadas.length, de = filtro ? ` de ${ICONES[filtro]}` : "";
    $("quantas-magias").textContent = n ? `${n} ${n === 1 ? "magia" : "magias"}${de}${tudo ? "" : " para o Focus da ficha"}`
      : palavras.length || tudo ? "Nenhuma magia encontrada" : `Nenhuma magia${de} para o Focus da ficha`;
    trocar($("lista-manual"), [p.id, tudo, achadas.map(m => { const x = pedido(m); return [m.id, sabidas.has(m.nome), x && x.id, x && x.recusado]; })], () => achadas.map(m => {
      const x = pedido(m), aviso = document.createElement("span");
      aviso.className = "papel mestre";
      aviso.textContent = sabidas.has(m.nome) ? "Já está na ficha" : tudo || !x ? "" : x.recusado ? "O mestre não aprovou" : "Esperando o mestre aprovar";
      const botao = tudo ? criarBotao("Escolher", "leve", `Escolher ${m.nome}`, async () => { janela.close(); personagens.usarDoManual(m); })
        : sabidas.has(m.nome) ? "" : x && !x.recusado ? criarBotao("Desistir", "leve", `Desistir de ${m.nome}`, () => mandar("desistir_da_magia", { p_pedido: x.id }))
        // Salva antes a ficha: o Focus pode ter acabado de mudar.
        : criarBotao("Pedir", "leve", `Pedir ${m.nome}`, async () => { await personagens.salvar(); await mandar("pedir_magia", { p_personagem: p.id, p_magia: m.id }); });
      const li = linhaDe(m, m.nome, textoDe(m), botao);
      if (aviso.textContent) li.firstChild.append(aviso);
      return li;
    }));
  }

  return {
    buscar,
    esperando: p => pedidos.filter(x => x.personagem === p && !x.recusado).map(x => x.magia.nome),
    aprovar: (pedido, magia) => mandar("responder_magia", { p_pedido: pedido.id, p_magia: magia }),
    entrar(id) { idSala = id; },
    sair() { idSala = null; pedidos = []; filtro = null; vistos.clear(); versao++; $("painel-pedidos").hidden = true; for (const j of [janela, caixa]) if (j.open) j.close(); }
  };
}
