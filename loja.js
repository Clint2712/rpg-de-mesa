// Loja do mestre: lista de itens com preço. Só aparece para os jogadores que ele escolher, e a compra sai das moedas da mochila.
// Usa sb, sala, eu, personagens, chat e as funções de apoio do index.html.
function iniciarLoja() {
  const janela = $("loja"), compra = $("comprar"), VALE = { ouro: 100, prata: 10, bronze: 1 };
  const VAZIA = { vejo: false, clientes: null, itens: [] };
  let idSala = null, dados = VAZIA, pedido = 0, escolhido = null;
  const num = n => n.toLocaleString("pt-BR"), preco = (l, n = 1) => l.preco ? `${num(l.preco * n)} de ${l.moeda}` : "De graça";
  const mando = () => comoMestre() && !supervisando;

  async function buscar(id) {
    if (idSala !== id) return;
    const meu = ++pedido, novos = await pedir(sb.rpc("ver_loja", { p_sala: id }));
    if (idSala !== id || pedido !== meu) return;
    dados = novos;
    desenhar();
  }
  const agir = async (funcao, valores) => { const id = idSala; await pedir(sb.rpc(funcao, valores)); avisarSala(); await buscar(id); };

  function desenhar() {
    if (!sala) return;
    $("painel-loja").hidden = !comoMestre();
    $("abrir-loja").hidden = comoMestre() || !dados.vejo;
    if (!dados.vejo) { for (const d of [compra, janela]) if (d.open) d.close(); return; }
    $("form-loja").hidden = !mando();
    $("loja-clientes").hidden = !comoMestre();
    $("loja-vazia").hidden = !!dados.itens.length;
    if (comoMestre()) trocar($("loja-jogadores"), [sala.sala_jogadores.map(j => [j.jogador_id, j.perfis.nome]), dados.clientes, supervisando], () => sala.sala_jogadores.length ? sala.sala_jogadores.map(j => {
      const l = document.createElement("label"), c = document.createElement("input");
      l.className = "marcar"; c.type = "checkbox"; c.checked = dados.clientes.includes(j.jogador_id); c.disabled = supervisando;
      c.onchange = () => executar(c, () => agir("mostrar_loja", { p_sala: idSala, p_jogador: j.jogador_id, p_ve: c.checked }).catch(e => { c.checked = !c.checked; throw e; }));
      l.append(c, " " + j.perfis.nome);
      return l;
    }) : ["Nenhum jogador na mesa ainda."]);
    trocar($("loja-itens"), [dados.itens, comoMestre(), supervisando], () => dados.itens.map(linhaDaLoja));
    if (compra.open) desenharCompra();
  }
  // Só troca quando mudou, para o botão não sumir debaixo do dedo.
  function trocar(e, chave, criar) {
    const c = JSON.stringify(chave);
    if (e.dataset.chave === c) return;
    e.dataset.chave = c; e.replaceChildren(...criar());
  }
  function linhaDaLoja(l) {
    const li = document.createElement("li"), s = document.createElement("span"), n = document.createElement("small"), v = document.createElement("b"), acoes = document.createElement("span");
    s.className = "item-nome cresce"; n.textContent = personagens.tudo(l.item); v.textContent = preco(l); v.className = "preco";
    s.append(l.item.nome, n, v);
    acoes.className = "acoes";
    if (mando()) acoes.append(
      criarBotao("Editar", "leve", `Editar ${l.item.nome}`, async () => personagens.editarDaLoja(l)),
      criarBotao(l.liberado ? "Esconder" : "Liberar", l.liberado ? "leve" : "", `${l.liberado ? "Esconder" : "Liberar"} ${l.item.nome}`, () => agir("liberar_na_loja", { p_id: l.id, p_liberado: !l.liberado })));
    else if (!comoMestre()) acoes.append(criarBotao("Comprar", "", `Comprar ${l.item.nome}`, async () => abrirCompra(l.id)));
    li.classList.toggle("escondido", !l.liberado);
    li.append(s, acoes);
    return li;
  }

  // ---------- Comprar ----------
  const quantos = $("form-comprar").elements.quantos, minha = () => personagens.lista().find(p => p.jogador_id === eu.id);
  function abrirCompra(id) { escolhido = id; quantos.value = 1; avisar(null); desenharCompra(); compra.showModal(); }
  function desenharCompra() {
    const l = dados.itens.find(x => x.id === escolhido), p = minha();
    if (!l || !p) { if (compra.open) compra.close(); return; }
    const n = quantos.valueAsNumber, certo = Number.isInteger(n) && n > 0 && n <= 9999, tem = Object.keys(VALE).reduce((s, m) => s + p.moedas[m] * VALE[m], 0);
    const falta = certo && l.preco * n * VALE[l.moeda] > tem;
    $("comprar-titulo").textContent = l.item.nome;
    $("comprar-total").textContent = `Total: ${certo ? preco(l, n) : "-"}`;
    $("comprar-tem").textContent = `Você tem ${num(p.moedas.ouro)} de ouro, ${num(p.moedas.prata)} de prata e ${num(p.moedas.bronze)} de bronze.${falta ? " Não dá para pagar." : ""}`;
    $("comprar-sim").disabled = !certo || falta;
  }
  quantos.oninput = desenharCompra;
  aoEnviar("form-comprar", async c => {
    const id = idSala, l = dados.itens.find(x => x.id === escolhido);
    if (!l) throw "FORA_DA_LOJA";
    try { await personagens.salvar(); await pedir(sb.rpc("comprar", { p_id: l.id, p_qtd: c.quantos.valueAsNumber })); }
    catch (e) { if (/PESO_DEMAIS/.test(e.message)) await personagens.barrado(minha().id, l.item.nome); throw e; }
    compra.close(); avisarSala();
    await Promise.all([personagens.buscar(id), chat.buscar(id)]);
  });

  // ---------- Janela ----------
  const abrir = async () => {
    if (!comoMestre()) await combate.garantirFicha();
    await buscar(sala.id);
    if (dados.vejo) { janela.showModal(); janela.scrollTop = 0; }
  };
  $("abrir-loja").onclick = $("abrir-loja-mestre").onclick = ev => executar(ev.currentTarget, abrir);
  $("form-loja").addEventListener("submit", ev => {
    ev.preventDefault();
    personagens.editarDaLoja(null, ev.target.elements.nome.value.trim());
    ev.target.reset();
  });

  return {
    buscar, desenhar,
    guardar: (id, item, valor, moeda) => agir("salvar_na_loja", { p_sala: idSala, p_id: id, p_item: item, p_preco: valor, p_moeda: moeda }),
    tirar: id => agir("tirar_da_loja", { p_id: id }),
    entrar(id) { idSala = id; },
    sair() { idSala = null; dados = VAZIA; for (const d of [compra, janela]) if (d.open) d.close(); $("abrir-loja").hidden = true; }
  };
}
