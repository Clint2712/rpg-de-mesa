// Chat de texto da sala. Todos veem todas as mensagens.
// Usa sb, eu, canal, sala e as funções de apoio do index.html.
function iniciarChat() {
  const GUARDADAS = 200, NO_MAPA = 3, TEMPO_NO_MAPA = 20000;
  const TIPOS = { fala: "Falando", acao: "Ação", narracao: "Narrando", off: "Em off" };
  const form = $("form-chat"), campos = form.elements;
  let mensagens = new Map(), ultima = null, novas = 0; // ultima: null até a primeira busca

  const noFim = () => { const l = $("mensagens"); return l.scrollHeight - l.scrollTop - l.clientHeight < 60; };
  const irAoFim = () => { $("mensagens").scrollTop = $("mensagens").scrollHeight; };
  // Quando o teclado ou as caixinhas diminuem a lista, quem estava na última mensagem continua nela.
  let naUltima = true;
  $("mensagens").onscroll = () => { naUltima = noFim(); };
  new ResizeObserver(() => { if (naUltima) irAoFim(); }).observe($("mensagens"));
  function contar(n) {
    novas = n;
    for (const id of ["abrir-chat", "mapa-abrir-chat"]) {
      const s = $(id).querySelector(".novas");
      s.textContent = n > 99 ? "99+" : n;
      s.hidden = !n;
      $(id).setAttribute("aria-label", (id === "abrir-chat" ? "Abrir chat" : "Chat") + (n ? `, mensagens novas: ${n}` : ""));
    }
  }
  const quem = m => m.npc_nome || (m.do_mestre ? "Mestre" : m.autor_nome);
  function mostrarNoMapa(m) {
    const p = document.createElement("p"), nome = document.createElement("b");
    p.className = m.tipo === "acao" || m.tipo === "off" ? m.tipo : "";
    nome.className = "papel" + (m.do_mestre ? " mestre" : "");
    nome.textContent = quem(m) + (TIPOS[m.tipo] ? `[${TIPOS[m.tipo]}]` : "") + ": ";
    p.append(nome, m.texto);
    $("mapa-falas").append(p);
    while ($("mapa-falas").children.length > NO_MAPA) $("mapa-falas").firstChild.remove();
    setTimeout(() => p.remove(), TEMPO_NO_MAPA);
  }
  function desenhar(m) {
    const li = document.createElement("li"), nome = document.createElement("span"), hora = document.createElement("time"), texto = document.createElement("p");
    const quando = new Date(m.criada_em), hoje = quando.toDateString() === new Date().toDateString();
    li.className = (m.autor_id === eu.id ? "minha" : "") + (m.tipo === "acao" || m.tipo === "off" ? " " + m.tipo : "");
    nome.className = "papel" + (m.do_mestre ? " mestre" : "");
    nome.textContent = quem(m);
    hora.dateTime = m.criada_em;
    hora.textContent = quando.toLocaleString("pt-BR", { ...(hoje ? {} : { day: "2-digit", month: "2-digit" }), hour: "2-digit", minute: "2-digit" });
    texto.textContent = m.texto;
    li.append(nome);
    if (TIPOS[m.tipo]) {
      const tipo = document.createElement("span");
      tipo.className = "tipo"; tipo.textContent = TIPOS[m.tipo];
      li.append(tipo);
    }
    li.append(hora, texto);
    return li;
  }
  async function buscar(id) {
    listarNpcs();
    const meuCanal = canal, primeira = ultima === null;
    let q = sb.from("mensagens").select("id, autor_id, autor_nome, do_mestre, texto, criada_em, tipo, npc_nome").eq("sala_id", id).order("id", { ascending: false }).limit(GUARDADAS);
    if (!primeira) q = q.gt("id", ultima - 20); // volta um pouco: duas mensagens ao mesmo tempo podem chegar fora de ordem
    const chegaram = (await pedir(q)).filter(m => !mensagens.has(m.id));
    if (canal !== meuCanal) return;
    ultima ??= 0;
    if (!chegaram.length) return;
    for (const m of chegaram) mensagens.set(m.id, { ...m, li: desenhar(m) });
    const ordem = [...mensagens.values()].sort((a, b) => a.id - b.id).slice(-GUARDADAS);
    mensagens = new Map(ordem.map(m => [m.id, m]));
    ultima = ordem.at(-1).id;
    const descer = noFim() || chegaram.some(m => m.autor_id === eu.id);
    const lista = $("mensagens"), altura = lista.scrollTop;
    lista.replaceChildren(...ordem.map(m => m.li));
    if (descer) irAoFim(); else lista.scrollTop = altura; // não puxa quem está lendo mensagens antigas
    $("sem-mensagens").hidden = true;
    if (!primeira) ordem.filter(m => chegaram.some(x => x.id === m.id)).slice(-NO_MAPA).forEach(mostrarNoMapa);
    if (!primeira && !$("chat").open) contar(novas + chegaram.filter(m => m.autor_id !== eu.id).length);
  }

  // ---------- Fala, ação, narração e NPC ----------
  const mestre = () => !!sala && sala.mestre_id === eu.id;
  function listarNpcs() {
    if (!mestre()) return;
    const npcs = personagens.lista().filter(p => !p.jogador_id && (p.dados.nome || "").trim()), chave = JSON.stringify(npcs.map(p => [p.id, p.dados.nome]));
    if (campos.npc.dataset.chave === chave) return; // não fecha a lista de quem está escolhendo
    const antes = campos.npc.value;
    campos.npc.dataset.chave = chave;
    campos.npc.replaceChildren(new Option(npcs.length ? "Escolha o NPC" : "Nenhum NPC com nome nesta sala", ""), ...npcs.map(p => new Option(p.dados.nome, p.id)));
    if (npcs.some(p => p.id === antes)) campos.npc.value = antes;
  }
  function mostrarOpcoes() {
    $("chat-quem").hidden = !mestre() || (!campos.fala.checked && !campos.acao.checked);
    campos.npc.hidden = $("chat-quem").hidden || campos.quem.value !== "npc";
  }
  form.addEventListener("change", ev => {
    const caixas = [campos.fala, campos.acao, campos.off];
    if (caixas.includes(ev.target) && ev.target.checked) for (const x of caixas) x.checked = x === ev.target; // só uma por vez
    mostrarOpcoes();
  });

  function abrir() {
    avisar(null);
    listarNpcs();
    mostrarOpcoes();
    $("chat").showModal();
    ajustar();
    irAoFim();
    contar(0);
  }
  $("abrir-chat").onclick = $("mapa-abrir-chat").onclick = abrir;

  aoEnviar("form-chat", async c => {
    const texto = c.texto.value.trim(), id = sala.id;
    if (!texto) return c.texto.focus();
    const npc = campos.npc.hidden ? null : campos.npc.value;
    if (npc === "") throw "NPC_INVALIDO";
    const tipo = c.off.checked ? "off" : c.acao.checked ? "acao" : !c.fala.checked ? "conversa" : mestre() && !npc ? "narracao" : "fala";
    await pedir(sb.rpc("enviar_mensagem", { p_sala: id, p_texto: texto, p_tipo: tipo, p_npc: npc }));
    if (c.texto.value.trim() === texto) c.texto.value = "";
    c.texto.focus();
    avisarSala();
    await buscar(id);
  });
  $("form-chat").elements.texto.onkeydown = ev => {
    // No computador, Enter envia. No celular, Enter pula linha e o botão envia.
    if (ev.key !== "Enter" || ev.shiftKey || ev.isComposing || !matchMedia("(pointer: fine)").matches) return;
    ev.preventDefault();
    if (!$("form-chat").querySelector("button").disabled) $("form-chat").requestSubmit();
  };

  // O teclado do celular cobre a parte de baixo: a janela encolhe para o campo continuar visível.
  function ajustar() {
    const v = window.visualViewport;
    if (!v || !$("chat").open) return;
    const teclado = v.scale === 1 && innerHeight - v.height > 100;
    $("chat").style.height = teclado ? v.height + "px" : "";
    $("chat").style.marginTop = teclado ? v.offsetTop + "px" : "";
  }
  if (window.visualViewport) for (const e of ["resize", "scroll"]) visualViewport.addEventListener(e, ajustar);

  function sair() {
    if ($("chat").open) $("chat").close();
    mensagens = new Map(); ultima = null;
    contar(0);
    $("mensagens").replaceChildren(); $("mapa-falas").replaceChildren();
    $("sem-mensagens").hidden = false;
    form.reset();
    campos.npc.replaceChildren(); delete campos.npc.dataset.chave;
  }
  return { buscar, sair };
}
