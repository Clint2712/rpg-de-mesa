// O que dá para fazer ao tocar em uma peça do mapa, e as ofertas de itens entre personagens.
// Usa sb, sala, eu, personagens, mapa, combate e as funções de apoio do index.html.
function iniciarAcoes() {
  const janela = $("acoes"), oferta = $("oferta");
  let idSala = null, ofertas = [], peca = null, pedido = 0;
  const vistas = new Set(); // ofertas que já apareceram na tela
  const decidir = t => t.recebo || t.autorizo || t.peso; // peso: aviso ao mestre de que um jogador passou do limite
  const chave = t => t.id + (t.autorizo ? " mestre" : "");
  const mestre = comoMestre;

  async function buscar(id) {
    if (idSala !== id) return;
    const meu = ++pedido, novas = await pedir(sb.rpc("ver_transferencias", { p_sala: id }));
    if (idSala !== id || pedido !== meu) return;
    ofertas = supervisando ? novas.map(t => ({ ...t, recebo: false, autorizo: false, peso: false })) : novas;
    personagens.desenhar(); // a mochila aberta mostra as ofertas
    if (janela.open) desenhar();
    const n = ofertas.find(t => decidir(t) && !vistas.has(chave(t)));
    // Não interrompe quem está no meio de outra janela, a não ser a ordem de turnos: aparece quando ela fechar.
    if (oferta.open) desenharOferta();
    else if (n && [...document.querySelectorAll("dialog[open]")].every(d => d.id === "mapa" || d.id === "combate" && !$("combate-turnos").hidden)) { desenharOferta(); oferta.showModal(); }
  }

  // ---------- Ofertas ----------
  function linha(t) {
    const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b"), n = document.createElement("small");
    const responder = aceita => async () => {
      const id = idSala;
      try { await personagens.buscar(id); await pedir(sb.rpc("responder_item", { p_id: t.id, p_aceita: aceita })); }
      catch (e) { if (/PESO_DEMAIS/.test(e.message)) await personagens.barrado(t.para, t.item.nome); throw e; }
      finally { avisarSala(); await Promise.all([personagens.buscar(id), chat.buscar(id)]); await buscar(id); }
    };
    s.className = "cresce";
    if (t.peso) {
      b.textContent = t.item.nome;
      s.append(`${t.para_nome} tentou levar `, b, ` e passou do limite de peso. Está com ${personagens.kg(t.carga)} e pode levar até ${personagens.kg(t.limite)}. Precisa descartar itens.`);
      li.append(s, criarBotao("Entendi", "", `Entendi, ${t.para_nome}`, async () => { await pedir(sb.rpc("ciente_do_peso", { p_personagem: t.personagem })); await buscar(idSala); }));
      return li;
    }
    if (t.xp) return linhaXp(t);
    b.textContent = `${t.item.nome} (${t.qtd})`;
    n.textContent = [personagens.resumo(t.item), t.item.descricao].filter(Boolean).join(". ");
    if (t.autorizo) s.append(`${t.de_nome} quer entregar a ${t.para_nome} `, b, n);
    else if (t.recebo) s.append(`${t.de_nome} oferece ${mestre() ? `a ${t.para_nome} ` : ""}`, b, n);
    else s.append(b, ` para ${t.para_nome}, esperando ${t.falta_mestre ? "o mestre autorizar" : "a resposta"}`);
    li.append(s, ...t.autorizo ? [criarBotao("Autorizar", "", `Autorizar a entrega de ${t.item.nome}`, responder(true)), criarBotao("Não autorizar", "leve", `Não autorizar a entrega de ${t.item.nome}`, responder(false))]
      : t.recebo ? [criarBotao("Aceitar", "", `Aceitar ${t.item.nome}`, responder(true)), criarBotao("Recusar", "leve", `Recusar ${t.item.nome}`, responder(false))]
      : supervisando ? [] : [criarBotao("Desistir", "leve", `Desistir de entregar ${t.item.nome}`, responder(false))]);
    return li;
  }
  // O jogador quer subir de nível ou trocar experiência por ponto.
  const PONTO = { for: "Força", hab: "Habilidade", res: "Resistência", arm: "Armadura", pdf: "PdF" };
  function linhaXp(t) {
    const li = document.createElement("li"), s = document.createElement("span"), quer = t.quer === "nivel" ? `subir para o nível ${t.nivel + 1}` : `trocar 10 de experiência por 1 ponto em ${PONTO[t.quer]}`;
    const mandar = (funcao, dados) => async () => { try { await personagens.salvar(); await pedir(sb.rpc(funcao, { p_personagem: t.personagem, ...dados })); } finally { await mudou(); } };
    s.className = "cresce";
    s.textContent = t.autorizo ? `${t.nome} quer ${quer}. Está no nível ${t.nivel}, com ${t.tem} de experiência.` : `Esperando o mestre: ${quer}.`;
    li.append(s, ...t.autorizo ? [criarBotao("Autorizar", "", `Autorizar ${t.nome} a ${quer}`, mandar("responder_xp", { p_quer: t.quer, p_aceita: true })), criarBotao("Não autorizar", "leve", `Não autorizar ${t.nome} a ${quer}`, mandar("responder_xp", { p_quer: t.quer, p_aceita: false }))]
      : supervisando ? [] : [criarBotao("Desistir", "leve", `Desistir de ${quer}`, mandar("pedir_xp", {}))]);
    return li;
  }
  async function mudou() { const id = idSala; avisarSala(); await personagens.buscar(id); await buscar(id); }
  // Só troca quando mudou, para o botão não sumir debaixo do dedo.
  function trocar(ul, lista) {
    const chave = JSON.stringify(lista);
    if (ul.dataset.chave === chave) return;
    ul.dataset.chave = chave;
    ul.replaceChildren(...lista.map(linha));
  }
  function desenharOferta() {
    const lista = ofertas.filter(decidir);
    for (const t of lista) vistas.add(chave(t));
    $("oferta-titulo").textContent = lista.length && lista.every(t => t.xp) ? "Usar experiência" : lista.length && lista.every(t => t.peso) ? "Peso demais" : lista.length && lista.every(t => t.autorizo && !t.xp) ? "Autorizar a troca" : lista.some(t => t.xp) ? "Esperando você" : "Item oferecido";
    trocar($("oferta-lista"), lista);
    if (!lista.length && oferta.open) oferta.close();
  }
  function naMochila(personagem) { trocar($("mochila-ofertas"), ofertas.filter(t => t.de === personagem || t.para === personagem)); }
  function naFicha(personagem) { trocar($("ficha-xp-pedido"), ofertas.filter(t => t.xp && t.personagem === personagem)); }

  // ---------- Peça tocada ----------
  // A janela abre ao soltar o dedo na peça: esse mesmo toque não pode apertar um botão dela.
  let tocou = false;
  janela.addEventListener("pointerdown", () => { tocou = true; });
  janela.addEventListener("click", ev => { if (ev.detail && !tocou) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  function abrir(id) { peca = id; avisar(null); desenhar(); tocou = false; if (peca) janela.showModal(); }
  function desenhar() {
    const p = mapa.pecas().find(x => x.id === peca);
    if (!p) { peca = null; if (janela.open) janela.close(); return; }
    const souMestre = mestre(), grupo = souMestre ? !p.personagem : !p.jogador && p.nome === "Grupo", minha = personagens.lista().find(x => x.jogador_id === eu.id);
    const quem = souMestre ? p.personagem : minha && minha.id, preso = combate.bloqueio(quem), botoes = [];
    // Fecha o cartão antes: a próxima janela abre por cima do mapa.
    const botao = (texto, classe, acao, travado) => {
      const b = criarBotao(texto, classe, texto, async () => { janela.close(); await acao(); });
      b.disabled = !!travado; botoes.push(b);
    };
    const comecar = (vista, alvo) => async () => {
      await combate.garantirFicha();
      combate.comecar(vista, souMestre ? p.personagem : personagens.lista().find(x => x.jogador_id === eu.id).id, alvo);
    };
    $("acoes-nome").textContent = p.nome; personagens.porFoto($("acoes-foto"), p.foto);
    if (supervisando) {
      if (p.personagem) for (const [j, nome] of [["ficha", "Ficha"], ["mochila", "Mochila"]]) botao(nome, "leve", () => personagens.abrir(j, p.personagem));
    } else {
    if (p.minha) botao("Andar", "", async () => mapa.andar(p.id), !souMestre && mapa.batalha() && combate.participa(quem) && preso);
    if (!grupo) {
      const alvo = p.minha ? null : p.id;
      if (souMestre || !p.minha) botao("Atacar", p.minha ? "leve" : "", comecar("atacar", alvo), preso || combate.caida(p.id) && !p.minha);
      botao("Usar item", "leve", comecar("item", p.id), preso);
      botao("Magia de suporte", "leve", comecar("magia", p.id), preso);
      botao("Transferir item", "leve", comecar("transferir", alvo), preso);
      if (p.minha) {
        if (combate.participa(quem)) botao("Trocar arma", "leve", comecar("trocar", null), preso);
        const dela = janela => () => souMestre ? personagens.abrir(janela, p.personagem) : personagens.abrirDoJogador(janela, eu.id);
        botao("Ficha", "leve", dela("ficha")); botao("Mochila", "leve", dela("mochila"));
      }
    }
    if (souMestre) { botao(p.oculta ? "Mostrar" : "Esconder", "leve", () => mapa.esconder(p)); botao("Tirar do mapa", "perigo", () => mapa.tirar(p)); }
    }
    $("acoes-texto").textContent = [souMestre && p.oculta && "Os jogadores não veem esta peça.", !grupo && !supervisando && preso].filter(Boolean).join(" ");
    const chave = botoes.map(b => b.textContent + b.disabled).join() + p.id;
    if ($("acoes-botoes").dataset.chave === chave && janela.open) return;
    $("acoes-botoes").dataset.chave = chave;
    $("acoes-botoes").replaceChildren(...botoes);
  }
  janela.addEventListener("close", () => { peca = null; });

  return {
    buscar, abrir, naMochila, naFicha, mudou,
    entrar(id) { idSala = id; },
    sair() {
      idSala = null; ofertas = []; vistas.clear();
      for (const j of [janela, oferta]) if (j.open) j.close();
    }
  };
}
