// Chat de texto da sala. Todos veem todas as mensagens.
// Usa sb, eu, canal, sala e as funções de apoio do index.html.
function iniciarChat() {
  const GUARDADAS = 200;
  let mensagens = new Map(), ultima = null, novas = 0; // ultima: null até a primeira busca

  const noFim = () => { const l = $("mensagens"); return l.scrollHeight - l.scrollTop - l.clientHeight < 60; };
  const irAoFim = () => { $("mensagens").scrollTop = $("mensagens").scrollHeight; };
  function contar(n) {
    novas = n;
    for (const id of ["abrir-chat", "mapa-abrir-chat"]) {
      const s = $(id).querySelector(".novas");
      s.textContent = n > 99 ? "99+" : n;
      s.hidden = !n;
      $(id).setAttribute("aria-label", (id === "abrir-chat" ? "Abrir chat" : "Chat") + (n ? `, mensagens novas: ${n}` : ""));
    }
  }
  function desenhar(m) {
    const li = document.createElement("li"), nome = document.createElement("span"), hora = document.createElement("time"), texto = document.createElement("p");
    const quando = new Date(m.criada_em), hoje = quando.toDateString() === new Date().toDateString();
    li.className = m.autor_id === eu.id ? "minha" : "";
    nome.className = "papel" + (m.do_mestre ? " mestre" : "");
    nome.textContent = m.do_mestre ? `${m.autor_nome}, mestre` : m.autor_nome;
    hora.dateTime = m.criada_em;
    hora.textContent = quando.toLocaleString("pt-BR", { ...(hoje ? {} : { day: "2-digit", month: "2-digit" }), hour: "2-digit", minute: "2-digit" });
    texto.textContent = m.texto;
    li.append(nome, hora, texto);
    return li;
  }
  async function buscar(id) {
    const meuCanal = canal, primeira = ultima === null;
    let q = sb.from("mensagens").select("id, autor_id, autor_nome, do_mestre, texto, criada_em").eq("sala_id", id).order("id", { ascending: false }).limit(GUARDADAS);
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
    if (!primeira && !$("chat").open) contar(novas + chegaram.filter(m => m.autor_id !== eu.id).length);
  }
  function abrir() {
    avisar(null);
    $("chat").showModal();
    ajustar();
    irAoFim();
    contar(0);
  }
  $("abrir-chat").onclick = $("mapa-abrir-chat").onclick = abrir;

  aoEnviar("form-chat", async c => {
    const texto = c.texto.value.trim(), id = sala.id;
    if (!texto) return c.texto.focus();
    await pedir(sb.rpc("enviar_mensagem", { p_sala: id, p_texto: texto }));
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
    const descer = noFim(), teclado = v.scale === 1 && innerHeight - v.height > 100;
    $("chat").style.height = teclado ? v.height + "px" : "";
    $("chat").style.marginTop = teclado ? v.offsetTop + "px" : "";
    if (descer) irAoFim();
  }
  if (window.visualViewport) for (const e of ["resize", "scroll"]) visualViewport.addEventListener(e, ajustar);

  function sair() {
    if ($("chat").open) $("chat").close();
    mensagens = new Map(); ultima = null;
    contar(0);
    $("mensagens").replaceChildren();
    $("sem-mensagens").hidden = false;
    $("form-chat").reset();
  }
  return { buscar, sair };
}
