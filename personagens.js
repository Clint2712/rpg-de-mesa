// Personagens da sala: foto com vida e mana, ficha, mochila e personagens do mestre.
// Usa sb, sala, eu e as funções de apoio do index.html.
function iniciarPersonagens() {
  let lista = [], idSala = null, aberto = null, versao = 0, relogio, gravando = Promise.resolve();
  let enviando = 0, pendentes = {}; // { id do personagem: { campo: valor } } ainda não salvos
  const imagens = new Map(); // id da foto: link ou imagem
  const SEM_FOTO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#28453c" d="M0 0h64v64H0z"/><circle cx="32" cy="25" r="12" fill="#a9bdb1"/><path d="M8 64c0-15 11-23 24-23s24 8 24 23z" fill="#a9bdb1"/></svg>');
  const mestre = () => sala.mestre_id === eu.id;
  const doJogador = id => lista.find(p => p.jogador_id === id);
  const oAberto = () => lista.find(p => p.id === aberto);
  const campos = [...document.querySelectorAll("#ficha [name]")].filter(c => !c.closest("form"));

  // ---------- Buscar e salvar ----------
  async function buscar(id) {
    if (idSala !== id) return;
    if (Object.keys(pendentes).length) gravar(); // tenta de novo o que não foi salvo
    await gravando;
    const antes = versao;
    const novos = await pedir(sb.from("personagens").select("id, jogador_id, dados, fotos(id)").eq("sala_id", id).order("criado_em"));
    if (idSala !== id || versao !== antes) return; // saiu da sala ou mexeu na ficha enquanto a busca vinha
    lista = novos.map(p => ({ ...p, foto: p.fotos ? p.fotos.id : null, dados: { ...p.dados, ...pendentes[p.id] } }));
    desenhar();
  }
  function mudar(p, novos) {
    Object.assign(p.dados, novos);
    pendentes[p.id] = { ...pendentes[p.id], ...novos };
    versao++;
    estado("Salvando...");
    clearTimeout(relogio);
    relogio = setTimeout(gravar, 600);
    desenhar();
  }
  function gravar() {
    clearTimeout(relogio);
    const id = idSala, envio = pendentes;
    if (!Object.keys(envio).length) return gravando;
    pendentes = {};
    enviando++;
    gravando = gravando.then(async () => {
      let falhou = null;
      for (const [p, c] of Object.entries(envio)) {
        try { await pedir(sb.rpc("salvar_personagem", { p_personagem: p, p_campos: c })); }
        catch (e) {
          falhou = e;
          if (idSala === id && lista.some(x => x.id === p)) pendentes[p] = { ...c, ...pendentes[p] };
        }
      }
      enviando--;
      if (idSala !== id) { if (falhou) avisar(falhou); return; }
      if (falhou) estado("Não salvou. Tentando de novo...");
      else if (!Object.keys(pendentes).length) estado("Tudo salvo");
      avisarSala();
    });
    return gravando;
  }
  function estado(texto) { for (const e of document.querySelectorAll(".estado")) e.textContent = texto; }
  async function atualizar() { versao++; const id = idSala; await buscar(id); avisarSala(); }

  // ---------- Desenhar ----------
  function porFoto(img, foto) {
    if (img.dataset.foto === (foto || "")) return;
    img.dataset.foto = foto || "";
    img.referrerPolicy = "no-referrer";
    img.src = SEM_FOTO;
    if (!foto) return;
    img.onerror = () => { img.onerror = null; img.src = SEM_FOTO; };
    if (!imagens.has(foto)) imagens.set(foto, pedir(sb.from("fotos").select("imagem").eq("id", foto).maybeSingle()));
    imagens.get(foto).then(f => { if (f && img.dataset.foto === foto) img.src = f.imagem; },
      () => { imagens.delete(foto); delete img.dataset.foto; }); // tenta de novo no próximo desenho
  }
  function porBarra(barra, d, campo, nome) {
    const tem = d[campo + "_max"] != null, atual = d[campo] ?? 0, max = d[campo + "_max"];
    barra.firstElementChild.style.width = (tem && max > 0 ? Math.min(100, atual / max * 100) : 0) + "%";
    barra.lastElementChild.textContent = (barra.classList.contains("grande") ? nome + " " : "") + (tem ? `${atual}/${max}` : "-");
    barra.setAttribute("aria-label", `${nome}: ${tem ? `${atual} de ${max}` : "não preenchida"}`);
  }
  // Troca a lista só quando mudou e devolve o foco ao mesmo botão.
  function trocarLista(ul, chave, criar) {
    const c = JSON.stringify(chave);
    if (ul.dataset.chave === c) return;
    ul.dataset.chave = c;
    const foco = ul.contains(document.activeElement) && document.activeElement.getAttribute("aria-label");
    ul.replaceChildren(...criar());
    if (foco) { const b = [...ul.querySelectorAll("button")].find(x => x.getAttribute("aria-label") === foco); if (b) b.focus(); }
  }
  const nomeDe = p => p.dados.nome || (p.jogador_id === eu.id ? "Minha ficha" : p.jogador_id ? "Ficha sem nome" : "Personagem sem nome");

  function desenhar() {
    if (!sala || sala.id !== idSala) return;
    const souMestre = mestre(), meu = !souMestre && doJogador(eu.id);
    $("rodape").hidden = souMestre;
    document.body.classList.toggle("com-rodape", !souMestre);
    $("painel-npcs").hidden = !souMestre;
    if (!souMestre) {
      const d = meu ? meu.dados : {};
      porFoto($("rodape-foto"), meu && meu.foto);
      porBarra($("rodape-pv"), d, "pv", "Vida"); porBarra($("rodape-pm"), d, "pm", "Mana");
    } else {
      const npcs = lista.filter(p => !p.jogador_id);
      trocarLista($("lista-npcs"), [npcs.map(p => [p.id, p.foto, p.dados.nome]), sala.foto_mostrada], () => npcs.map(linhaNpc));
    }
    desenharSoma();
    const p = oAberto();
    if (!p) { if (aberto) fechar(); return; }
    const d = p.dados;
    $("ficha-nome").textContent = nomeDe(p);
    $("ficha-resumo").textContent = [d.raca, d.kit].filter(Boolean).join("\n");
    $("trocar-foto").textContent = p.foto ? "Trocar foto" : "Colocar foto";
    $("apagar-npc").hidden = !!p.jogador_id;
    porFoto($("ficha-foto"), p.foto); porFoto($("foto-atual"), p.foto);
    porBarra($("ficha-pv"), d, "pv", "Vida"); porBarra($("ficha-pm"), d, "pm", "Mana");
    for (const b of document.querySelectorAll("[data-barra]")) b.disabled = d[b.dataset.barra + "_max"] == null;
    for (const c of campos) { const v = String(d[c.name] ?? ""); if (c.value !== v) c.value = v; }
    trocarLista($("lista-equipamentos"), [p.id, d.equipamentos], () => (d.equipamentos || []).map((e, i) =>
      linha(e.nome, "", criarBotao("Tirar", "leve", `Tirar ${e.nome}`, async () => tirar(p, "equipamentos", i)))));
    $("sem-equipamentos").hidden = !!(d.equipamentos || []).length;
    trocarLista($("lista-itens"), [p.id, d.itens], () => (d.itens || []).map((e, i) => linhaItem(p, e, i)));
    $("sem-itens").hidden = !!(d.itens || []).length;
    $("mochila-dono").textContent = p.jogador_id === eu.id ? "" : nomeDe(p);
  }
  // ---------- Somar atributos ao dado ----------
  const ATRIBUTOS = { for: "For", hab: "Hab", res: "Res", arm: "Arm", pdf: "PdF" };
  const somando = new Set();
  const quemSoma = () => mestre() ? lista.find(p => p.id === $("somar-de").value) : doJogador(eu.id);
  // O campo da ficha é texto livre: só soma quando for um número inteiro.
  function valorDe(p, a) {
    const v = String((p && p.dados[a]) ?? "").trim();
    return /^[+-]?\d+$/.test(v) ? Number(v) : null;
  }
  const soma = () => [...somando].reduce((s, a) => s + (valorDe(quemSoma(), a) ?? 0), 0);
  function desenharSoma() {
    const souMestre = mestre(), npcs = lista.filter(p => !p.jogador_id), de = $("somar-de");
    $("somar").hidden = souMestre && !npcs.length;
    $("campo-somar-de").hidden = !souMestre;
    $("somar-titulo").hidden = souMestre;
    trocarLista(de, npcs.map(p => [p.id, nomeDe(p)]), () => {
      const antes = de.value;
      return [new Option("Ninguém", ""), ...npcs.map(p => new Option(nomeDe(p), p.id, false, p.id === antes))];
    });
    const p = quemSoma(), valores = Object.keys(ATRIBUTOS).map(a => valorDe(p, a));
    $("somar-atributos").hidden = souMestre && !p;
    for (const [i, b] of [...$("somar-atributos").children].entries()) {
      const a = b.dataset.atributo, ligado = somando.has(a) && valores[i] !== null;
      b.disabled = valores[i] === null;
      b.className = ligado ? "" : "leve";
      b.setAttribute("aria-pressed", ligado);
      b.lastElementChild.textContent = valores[i] ?? "-";
    }
    const s = soma(), algum = valores.some(v => v !== null);
    $("somar-total").hidden = souMestre && !p;
    $("somar-total").textContent = !algum ? "Preencha os atributos na ficha para somar aqui."
      : valores.some((v, i) => v !== null && somando.has(Object.keys(ATRIBUTOS)[i])) ? `Soma no dado: ${s < 0 ? "-" : "+"}${Math.abs(s)}`
      : "Toque no que quiser somar ao dado.";
  }
  $("somar-atributos").append(...Object.entries(ATRIBUTOS).map(([a, nome]) => {
    const b = document.createElement("button"), v = document.createElement("b");
    b.type = "button"; b.dataset.atributo = a; b.append(nome, v);
    b.onclick = () => { if (!somando.delete(a)) somando.add(a); desenharSoma(); };
    return b;
  }));
  $("somar-de").onchange = () => { somando.clear(); desenharSoma(); };

  function linhaNpc(p) {
    const li = document.createElement("li"), img = document.createElement("img"), nome = document.createElement("span"), acoes = document.createElement("span");
    img.className = "foto"; img.alt = ""; porFoto(img, p.foto);
    nome.className = "cresce"; nome.textContent = nomeDe(p);
    acoes.className = "acoes";
    acoes.append(criarBotao("Ficha", "leve", `Abrir a ficha de ${nomeDe(p)}`, () => abrir("ficha", p.id)),
      criarBotao("Mochila", "leve", `Abrir a mochila de ${nomeDe(p)}`, () => abrir("mochila", p.id)));
    if (p.foto) {
      const mostrando = sala.foto_mostrada === p.foto;
      acoes.append(criarBotao(mostrando ? "Parar de mostrar" : "Mostrar aos jogadores", mostrando ? "" : "leve",
        `${mostrando ? "Parar de mostrar" : "Mostrar aos jogadores"} ${nomeDe(p)}`, async () => {
          await pedir(sb.rpc("mostrar_imagem", { p_sala: sala.id, p_personagem: mostrando ? null : p.id }));
          await telaSala(sala.id); avisarSala();
        }));
    }
    li.className = "npc"; li.append(img, nome, acoes);
    return li;
  }
  function linhaItem(p, e, i) {
    const caixa = document.createElement("span"), n = document.createElement("b");
    const por = qtd => mudar(p, { itens: p.dados.itens.map((x, k) => k === i ? { ...x, qtd } : x) });
    n.textContent = e.qtd;
    caixa.className = "contador";
    caixa.append(criarBotao("−", "leve quadrado", `Menos ${e.nome}`, async () => {
      if (e.qtd > 1) return por(e.qtd - 1);
      if (await confirmar(`Tirar ${e.nome} da mochila?`, "É a última unidade.", "Tirar")) tirar(p, "itens", i);
    }), n, criarBotao("+", "leve quadrado", `Mais ${e.nome}`, async () => { if (e.qtd < 9999) por(e.qtd + 1); }));
    return linha(e.nome, "", caixa);
  }
  // Confere o nome porque a lista pode ter mudado enquanto a confirmação estava aberta.
  function tirar(p, campo, i) {
    const atual = oAberto(), alvo = p.dados[campo][i];
    if (!atual || atual.id !== p.id) return;
    const itens = atual.dados[campo] || [], k = itens[i] && itens[i].nome === alvo.nome ? i : itens.findIndex(x => x.nome === alvo.nome);
    if (k >= 0) mudar(atual, { [campo]: itens.filter((_, j) => j !== k) });
  }

  // ---------- Janelas ----------
  async function abrir(janela, id) {
    if (aberto !== id) for (const d of document.querySelectorAll("#ficha details")) d.open = false;
    aberto = id;
    estado("Salva sozinha enquanto você mexe");
    desenhar();
    if (oAberto()) { $(janela).showModal(); $(janela).scrollTop = 0; }
  }
  async function abrirDoJogador(janela, jogador) {
    if (!doJogador(jogador)) {
      await pedir(sb.rpc("criar_personagem", { p_sala: sala.id, p_jogador: jogador }));
      await atualizar();
    }
    const p = doJogador(jogador);
    if (p) await abrir(janela, p.id);
  }
  function fechar() {
    aberto = null;
    for (const j of ["foto", "ficha", "mochila"]) if ($(j).open) $(j).close();
  }
  for (const b of document.querySelectorAll("[data-fechar]")) b.onclick = () => b.closest("dialog").close();
  for (const j of ["ficha", "mochila"]) $(j).addEventListener("close", () => { gravar(); if (!$("ficha").open && !$("mochila").open) aberto = null; });
  $("abrir-ficha").onclick = ev => executar(ev.currentTarget, () => abrirDoJogador("ficha", eu.id));
  $("abrir-mochila").onclick = ev => executar(ev.currentTarget, () => abrirDoJogador("mochila", eu.id));

  // ---------- Ficha ----------
  for (const c of campos) c.addEventListener("input", () => {
    const p = oAberto();
    if (!p) return;
    const base = (c.name.match(/^(p[vm])_max$/) || [])[1];
    if (!base) return mudar(p, { [c.name]: c.value });
    // Máximo: a barra começa cheia e nunca passa dele.
    const texto = c.value.replace(/\D/g, "").slice(0, 4), max = texto === "" ? null : Number(texto);
    const antes = p.dados[c.name] ?? null, atual = p.dados[base] ?? null;
    mudar(p, { [c.name]: max, [base]: max === null ? null : atual === null || atual === antes ? max : Math.min(atual, max) });
  });
  for (const b of document.querySelectorAll("[data-barra]")) b.onclick = () => {
    const p = oAberto(), campo = b.dataset.barra;
    if (!p) return;
    const novo = Math.max(0, Math.min(p.dados[campo + "_max"], (p.dados[campo] ?? 0) + Number(b.dataset.passo)));
    if (novo !== p.dados[campo]) mudar(p, { [campo]: novo });
  };
  for (const [form, campo] of [["form-item", "itens"], ["form-equipamento", "equipamentos"]]) {
    $(form).addEventListener("submit", ev => {
      ev.preventDefault();
      const c = ev.target.elements.nome, nome = c.value.trim(), p = oAberto();
      if (!nome || !p) return;
      mudar(p, { [campo]: [...(p.dados[campo] || []), { nome, qtd: 1 }] });
      c.value = "";
      c.focus();
    });
  }

  // ---------- Foto ----------
  function erroFoto(texto) { $("erro-foto").textContent = texto; $("erro-foto").hidden = !texto; }
  $("trocar-foto").onclick = () => { erroFoto(""); $("form-link").reset(); $("foto").showModal(); };
  async function salvarFoto(preparar) {
    const p = oAberto();
    if (!p) return;
    erroFoto("");
    $("foto").inert = true;
    $("enviando-foto").hidden = false;
    try {
      const imagem = await preparar();
      await pedir(sb.rpc("definir_foto", { p_personagem: p.id, p_imagem: imagem }));
      $("foto").close();
      await telaSala(sala.id);
      await atualizar();
    } catch (e) { erroFoto(typeof e === "string" ? e : "A foto não foi salva. Verifique a internet e tente de novo."); }
    finally { $("foto").inert = false; $("enviando-foto").hidden = true; }
  }
  $("arquivo-foto").onchange = ev => {
    const arquivo = ev.target.files[0];
    ev.target.value = "";
    if (arquivo) salvarFoto(() => reduzir(arquivo));
  };
  // Reduz no próprio aparelho para enviar e abrir rápido.
  async function reduzir(arquivo) {
    let img;
    try { img = await createImageBitmap(arquivo); } catch { throw "Este arquivo não abriu como imagem. Tente uma foto JPG ou PNG."; }
    const escala = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * escala)); c.height = Math.max(1, Math.round(img.height * escala));
    const x = c.getContext("2d");
    x.fillStyle = "#193029"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [.82, .6, .4]) { const s = c.toDataURL("image/jpeg", q); if (s.length <= 700000) return s; }
    throw "Essa imagem ficou grande demais. Tente outra.";
  }
  $("form-link").addEventListener("submit", ev => {
    ev.preventDefault();
    const link = ev.target.elements.link.value.trim();
    salvarFoto(async () => {
      if (!/^https:\/\/[^\s"<>]+$/.test(link) || link.length > 2000) throw "O link precisa começar com https:// e ser o endereço da própria imagem.";
      await new Promise((ok, erro) => {
        const i = new Image();
        i.referrerPolicy = "no-referrer";
        i.onload = ok; i.onerror = () => erro("Esse link não abriu como imagem. Use o endereço da própria imagem, não o da página.");
        i.src = link;
      });
      return link;
    });
  });

  // ---------- Personagens do mestre ----------
  $("criar-npc").onclick = ev => executar(ev.currentTarget, async () => {
    const id = await pedir(sb.rpc("criar_personagem", { p_sala: sala.id }));
    await atualizar();
    await abrir("ficha", id);
    $("dados-pessoais").open = true;
    $("dados-pessoais").querySelector("[name=nome]").focus();
  });
  $("apagar-npc").onclick = async ev => {
    const p = oAberto(), botao = ev.currentTarget;
    if (!p || !await confirmar(`Apagar ${nomeDe(p)}?`, "A ficha, a mochila e a foto são apagadas para sempre.", "Apagar personagem")) return;
    await executar(botao, async () => {
      delete pendentes[p.id];
      await gravando;
      await pedir(sb.rpc("apagar_personagem", { p_personagem: p.id }));
      fechar();
      await telaSala(sala.id);
      await atualizar();
    });
  };

  // ---------- Imagem que o mestre mostra ----------
  let vista = null;
  function mostrarImagem() {
    const foto = mestre() ? null : sala.foto_mostrada;
    if (foto === vista) return;
    vista = foto;
    const d = $("imagem-mestre");
    if (!foto) { if (d.open) d.close(); return; }
    porFoto($("imagem-grande"), foto);
    if (!d.open) d.showModal();
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) gravar(); });
  window.addEventListener("beforeunload", ev => { if (enviando || Object.keys(pendentes).length) { gravar(); ev.preventDefault(); } });

  return {
    buscar, abrirDoJogador, mostrarImagem, desenhar, soma,
    entrar(id) { idSala = id; },
    sair() {
      gravar();
      fechar();
      if ($("imagem-mestre").open) $("imagem-mestre").close();
      idSala = vista = null; lista = []; pendentes = {}; imagens.clear(); somando.clear();
      $("rodape").hidden = true;
      document.body.classList.remove("com-rodape");
    }
  };
}
