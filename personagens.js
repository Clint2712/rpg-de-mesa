// Personagens da sala: foto com vida e mana, ficha, mochila e personagens do mestre.
// Usa sb, sala, eu e as funções de apoio do index.html.
function iniciarPersonagens() {
  let lista = [], idSala = null, aberto = null, versao = 0, relogio, gravando = Promise.resolve();
  let enviando = 0, pendentes = {}; // { id do personagem: { campo: valor } } ainda não salvos
  const imagens = new Map(); // id da foto: link ou imagem
  const SEM_FOTO = "visual/jogador.webp?v=38";
  const mestre = comoMestre; // quem supervisiona vê o mesmo, sem os botões que mudam algo
  const doJogador = id => lista.find(p => p.jogador_id === id);
  const posso = p => !supervisando && (mestre() || p.jogador_id === eu.id); // a ficha de NPC que o mestre liberou é só para ler
  // Depois de salva, a mochila ou a ficha só muda se o mestre liberar.
  const travada = (p, parte) => !mestre() && p[parte + "_salva"];
  const oAberto = () => lista.find(p => p.id === aberto);
  const campos = [...document.querySelectorAll("#ficha [name]")].filter(c => !c.closest("form"));

  // ---------- Buscar e salvar ----------
  async function buscar(id) {
    if (idSala !== id) return;
    if (Object.keys(pendentes).length) gravar(); // tenta de novo o que não foi salvo
    await gravando;
    const antes = versao;
    const novos = await pedir(sb.from("personagens").select("id, jogador_id, liberado, dados, moedas, mochila_salva, ficha_salva, morte, morre_em, nivel, xp, pedido_xp, fotos(id)").eq("sala_id", id).order("criado_em"));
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
          if (/_SALVA|SO_MESTRE_ENCHE|PESO_DEMAIS/.test(e.message)) { avisar(e); if (idSala === id) setTimeout(() => buscar(id), 0); continue; } // o servidor recusou de vez: volta ao que está salvo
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
      porXp($("rodape-xp"), meu || { nivel: 0, xp: 0 });
      porPeso($("rodape-peso"), meu || { jogador_id: eu.id, dados: {} });
    } else {
      const npcs = lista.filter(p => !p.jogador_id);
      trocarLista($("lista-npcs"), [npcs.map(p => [p.id, p.foto, p.dados.nome]), sala.foto_mostrada], () => npcs.map(linhaNpc));
    }
    const p = oAberto();
    if (!p) { if (aberto) fechar(); return; }
    const d = p.dados;
    $("ficha-nome").textContent = nomeDe(p);
    $("ficha-resumo").textContent = [d.raca, d.kit].filter(Boolean).join("\n");
    $("trocar-foto").textContent = p.foto ? "Trocar foto" : "Colocar foto";
    $("apagar-npc").hidden = $("liberar-ficha").hidden = !!p.jogador_id || !souMestre;
    $("liberar-ficha").textContent = p.liberado ? "Esconder ficha dos jogadores" : "Mostrar ficha aos jogadores";
    $("ficha").classList.toggle("so-ler", !posso(p)); $("ficha").classList.toggle("travada", travada(p, "ficha")); $("mochila").classList.toggle("travada", travada(p, "mochila"));
    for (const parte of ["mochila", "ficha"]) desenharSalvar(p, parte);
    desenharMorte(p);
    porFoto($("ficha-foto"), p.foto); porFoto($("foto-atual"), p.foto);
    desenharXp(p);
    porBarra($("ficha-pv"), d, "pv", "Vida"); porBarra($("ficha-pm"), d, "pm", "Mana");
    for (const b of document.querySelectorAll("[data-barra]")) { b.disabled = d[b.dataset.barra + "_max"] == null; b.hidden = !souMestre && b.dataset.passo > 0; }
    for (const c of campos) { c.readOnly = !posso(p) || travada(p, "ficha"); if (c.tagName === "SELECT") c.disabled = c.readOnly; const v = String(d[c.name] ?? ""); if (c.value !== v) c.value = v; }
    trocarLista($("lista-equipamentos"), [p.id, d.equipamentos], () => (d.equipamentos || []).map((e, i) =>
      linha(e.nome, "", criarBotao("Tirar", "leve", `Tirar ${e.nome}`, async () => tirar(p, "equipamentos", i)))));
    $("sem-equipamentos").hidden = !!(d.equipamentos || []).length;
    trocarLista($("lista-itens"), [p.id, d.itens, travada(p, "mochila")], () => (d.itens || []).map((e, i) => linhaItem(p, e, i)));
    $("sem-itens").hidden = !!(d.itens || []).length;
    trocarLista($("lista-magias"), [p.id, d.magias], () => (d.magias || []).map((e, i) =>
      linhaCom(e, souMestre ? criarBotao("Editar", "leve", `Editar ${e.nome}`, async () => editar("magias", i)) : null, souMestre ? undefined : tudo(e))));
    $("sem-magias").hidden = !!(d.magias || []).length;
    $("nova-magia").hidden = !souMestre;
    const esperando = magias.esperando(p.id);
    $("magias-esperando").textContent = esperando.length ? `Esperando o mestre aprovar: ${esperando.join(", ")}.` : "";
    $("magias-esperando").hidden = !esperando.length;
    porPeso($("mochila-peso"), p);
    trocarLista($("mochila-moedas"), [p.id, p.moedas, posso(p)], () => MOEDAS.map(([m, nome]) => {
      const b = criarBotao(p.moedas[m].toLocaleString("pt-BR"), "moeda " + m, `Moedas de ${nome.toLowerCase()}: ${p.moedas[m]}`, async () => abrirMoeda(m)), n = document.createElement("small");
      n.textContent = nome; b.prepend(n); b.disabled = !posso(p);
      return b;
    }));
    if ($("moedas").open) desenharMoeda();
    $("mochila-dono").textContent = p.jogador_id === eu.id ? "" : nomeDe(p);
    acoes.naMochila(p.id);
  }
  // Botão Salvar do jogador; para o mestre, o botão que libera. NPC não tem.
  const PARTES = { mochila: ["Salvar mochila", "Salvar a mochila?", "A quantidade e os itens não mudam mais pela sua mão. Usar, oferecer, receber e descartar itens continua funcionando. Só o mestre pode liberar."],
    ficha: ["Salvar ficha", "Salvar a ficha?", "Atributos, Vida, Mana, textos e foto não mudam mais pela sua mão. O combate continua descontando sozinho. Só o mestre pode liberar."] };
  function desenharSalvar(p, parte) {
    const salva = p[parte + "_salva"], [texto, titulo, aviso] = PARTES[parte], minha = p.jogador_id === eu.id && !supervisando, manda = mestre() && !supervisando && p.jogador_id;
    trocarLista($("salvar-" + parte), [p.id, salva, minha, manda], () => {
      const nota = document.createElement("p");
      nota.className = "suave"; nota.textContent = manda ? "Salva: o jogador não pode mudar." : "Salva. Para mudar, peça ao mestre.";
      const travar = salva => async () => {
        await gravar();
        if (Object.keys(pendentes).length) throw "Sem conexão com o servidor. Verifique a internet e tente de novo.";
        await pedir(sb.rpc("travar_ficha", { p_personagem: p.id, p_parte: parte, p_salva: salva }));
        await atualizar();
      };
      if (salva) return minha || manda ? [nota, ...manda ? [criarBotao("Liberar para o jogador", "leve", "Liberar para o jogador", travar(false))] : []] : [];
      return minha ? [criarBotao(texto, "", texto, async () => { if (await confirmar(titulo, aviso, "Salvar")) await travar(true)(); })] : [];
    });
  }
  // O resultado do dado da morte continua valendo depois do combate. O mestre conta os turnos e pode desfazer.
  const morto = p => p.morte === 6 || p.morre_em === 0;
  function estadoDaMorte(p) {
    return !p.morte ? "" : morto(p) ? `${nomeDe(p)} morreu.` : p.morre_em ? `${nomeDe(p)} morre ${p.morre_em === 1 ? "no próximo turno" : `em ${p.morre_em} turnos`} se ninguém curar.` : `${nomeDe(p)} está com 0 de Vida: ${combate.situacao(p.morte)}`;
  }
  function botoesDaMorte(p) {
    if (!mestre() || supervisando) return [];
    const b = (texto, funcao) => criarBotao(texto, "leve", `${texto}: ${nomeDe(p)}`, async () => { await pedir(sb.rpc(funcao, { p_personagem: p.id })); await atualizar(); await combate.buscar(sala.id); });
    return morto(p) ? [b("Desfazer a morte", "desfazer_morte")] : p.morre_em ? [b("Passou um turno", "passou_turno")] : [];
  }
  function blocoDaMorte(p) {
    const t = document.createElement("p"); t.textContent = estadoDaMorte(p);
    return [t, ...botoesDaMorte(p)];
  }
  function desenharMorte(p) {
    $("ficha-morte").hidden = !p.morte;
    trocarLista($("ficha-morte"), [p.id, p.morte, p.morre_em, nomeDe(p)], () => blocoDaMorte(p));
  }
  function linhaNpc(p) {
    const li = document.createElement("li"), img = document.createElement("img"), nome = document.createElement("span"), acoes = document.createElement("span");
    img.className = "foto"; img.alt = ""; porFoto(img, p.foto);
    nome.className = "cresce"; nome.textContent = nomeDe(p);
    acoes.className = "acoes";
    acoes.append(criarBotao("Ficha", "leve", `Abrir a ficha de ${nomeDe(p)}`, () => abrir("ficha", p.id)),
      criarBotao("Mochila", "leve", `Abrir a mochila de ${nomeDe(p)}`, () => abrir("mochila", p.id)));
    if (p.foto && !supervisando) {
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
  // ---------- Experiência ----------
  // As mesmas contas de privado.conferir_xp. Só personagem de jogador tem nível.
  const custo = p => 10 * (p.nivel + 1);
  const cabeNoNivel = (p, a) => /^\s*\d{0,4}\s*$/.test(p.dados[a] || "") && +(p.dados[a] || 0) < p.nivel;
  function porXp(barra, p) {
    barra.firstElementChild.style.width = Math.min(100, p.xp / custo(p) * 100) + "%";
    barra.lastElementChild.textContent = barra.classList.contains("grande") ? `Nível ${p.nivel}, experiência ${p.xp}/${custo(p)}` : `Nv ${p.nivel}: ${p.xp}/${custo(p)}`;
    barra.setAttribute("aria-label", `Nível ${p.nivel}, experiência ${p.xp} de ${custo(p)}`);
  }
  function desenharXp(p) {
    $("ficha-xp").hidden = !p.jogador_id;
    if (!p.jogador_id) return;
    porXp($("ficha-xp-barra"), p);
    $("xp-vaga").hidden = !mestre();
    $("form-xp").hidden = !mestre() || supervisando;
    acoes.naFicha(p.id);
    const minha = p.jogador_id === eu.id && !supervisando, pedido = p.pedido_xp || {}, podem = ATRIBUTOS.filter(([a]) => cabeNoNivel(p, a));
    trocarLista($("ficha-xp-usar"), [p.id, minha, p.nivel, p.xp, pedido, podem], () => {
      if (!minha || pedido.quer) return [];
      const texto = t => { const e = document.createElement("p"); e.className = "suave"; e.textContent = t; return e; };
      const botao = (nome, quer) => criarBotao(nome, "leve", nome, async () => {
        await gravar(); // o atributo pode ter acabado de mudar na ficha
        await pedir(sb.rpc("pedir_xp", { p_personagem: p.id, p_quer: quer }));
        await acoes.mudou();
      });
      const partes = pedido.recusado ? [texto("O mestre não autorizou o último pedido.")] : [];
      if (p.xp >= custo(p)) partes.push(botao(`Pedir para subir ao nível ${p.nivel + 1}`, "nivel"));
      if (p.xp >= 10) {
        const grupo = document.createElement("div");
        grupo.className = "acoes"; grupo.append(...podem.map(([a, n]) => botao(`${n} +1`, a)));
        partes.push(texto(podem.length ? `${p.xp >= custo(p) ? "Ou trocar" : "Trocar"} 10 de experiência por 1 ponto:` : `Nenhum atributo pode subir no nível ${p.nivel}. O atributo não passa do nível.`), grupo);
      }
      return partes;
    });
  }
  $("form-xp").addEventListener("submit", ev => {
    ev.preventDefault();
    const p = oAberto(), c = ev.target.elements.quantos;
    if (p) executar(ev.submitter || ev.target.querySelector("button"), async () => {
      await pedir(sb.rpc("dar_experiencia", { p_personagem: p.id, p_quantidade: c.valueAsNumber }));
      c.value = "";
      await atualizar();
    });
  });
  // ---------- Moedas ----------
  const MOEDAS = [["ouro", "Ouro", 100], ["prata", "Prata", 10], ["bronze", "Bronze", 1]]; // quanto vale em bronze
  const quantas = $("form-moedas").elements.quantas;
  let moeda = null;
  function abrirMoeda(m) { moeda = m; quantas.value = 1; avisar(null); desenharMoeda(); $("moedas").showModal(); }
  function desenharMoeda() {
    const p = oAberto(), n = quantas.valueAsNumber, [, nome, vale] = MOEDAS.find(([m]) => m === moeda), tem = p.moedas[moeda], certo = Number.isInteger(n) && n > 0;
    $("moedas-titulo").textContent = nome;
    $("moedas-tem").textContent = `Na mochila: ${tem.toLocaleString("pt-BR")}\n1 de ouro vale 10 de prata ou 100 de bronze.`;
    $("moedas-por").hidden = travada(p, "mochila");
    $("moedas-por").disabled = !certo; $("moedas-gastar").disabled = !certo || n > tem;
    $("moedas-trocas").replaceChildren(...MOEDAS.filter(([m]) => m !== moeda).map(([m, outra, v]) => {
      const da = n * vale / v, inteiro = certo && Number.isInteger(da);
      const b = criarBotao(inteiro ? `Trocar ${n.toLocaleString("pt-BR")} por ${da.toLocaleString("pt-BR")} de ${outra.toLowerCase()}` : `Trocar por ${outra.toLowerCase()}: de ${v / vale} em ${v / vale}`, "leve", `Trocar por ${outra.toLowerCase()}`,
        () => mexer("trocar_moedas", { p_de: moeda, p_para: m, p_quantas: n }));
      b.disabled = !inteiro || n > tem;
      return b;
    }));
  }
  async function mexer(funcao, valores) {
    await pedir(sb.rpc(funcao, { p_personagem: aberto, ...valores }));
    $("moedas").close();
    await atualizar();
  }
  quantas.oninput = desenharMoeda;
  $("form-moedas").addEventListener("submit", ev => ev.preventDefault());
  for (const [id, sinal] of [["moedas-por", 1], ["moedas-gastar", -1]]) $(id).onclick = ev => executar(ev.currentTarget, () => mexer("mudar_moedas", { p_moeda: moeda, p_quanto: sinal * quantas.valueAsNumber }));

  // ---------- Peso ----------
  // A mesma conta de privado.limite_de_peso. NPC não tem limite.
  const CARGA = [10, 15, 25, 35, 50, 65], CLASSE = { guerreiro: 5, mago: -2, clerigo: 3 };
  const FORTES = /^\s*(minotaur[oa]|centaur[oa]|ogr[oa]|orc|orquis|orquisa|hobgoblin|orbgoblin|construto|constructo|construtor)(s|es)?(?![a-z0-9_])/;
  const kg = n => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
  const carga = itens => Math.round((itens || []).reduce((s, e) => s + (e.peso || 0) * e.qtd, 0) * 100) / 100;
  function limite(p) {
    if (!p.jogador_id) return Infinity;
    const d = p.dados, f = /^\s*\d{1,4}\s*$/.test(d.for || "") ? +d.for : 0;
    return CARGA[Math.min(f, 5)] + Math.max(f - 5, 0) * 15 + (CLASSE[d.classe] || 0) + (FORTES.test((d.raca || "").toLowerCase()) ? 5 : 0);
  }
  function porPeso(barra, p) {
    const c = carga(p.dados.itens), max = limite(p), temLimite = max < Infinity, texto = temLimite ? `${c.toLocaleString("pt-BR")}/${kg(max)}` : kg(c);
    barra.firstElementChild.style.width = (temLimite ? Math.min(100, c / max * 100) : 0) + "%";
    barra.lastElementChild.textContent = (barra.classList.contains("grande") ? "Peso " : "") + texto;
    barra.classList.toggle("cheio", c >= max);
    barra.setAttribute("aria-label", `Peso: ${temLimite ? `${kg(c)} de ${kg(max)}` : kg(c)}`);
  }
  // Para quando os itens novos passam do limite. Se foi o jogador, o mestre é avisado.
  async function conferirPeso(p, itens, nome) {
    if (carga(itens) > Math.max(limite(p), carga(p.dados.itens))) await barrado(p.id, nome);
  }
  async function barrado(id, nome) {
    if (mestre()) throw "PESO_DEMAIS";
    await pedir(sb.rpc("avisar_peso", { p_personagem: id, p_item: nome }));
    avisarSala();
    throw "PESO_AVISADO";
  }
  function linhaItem(p, e, i) {
    const caixa = document.createElement("span"), n = document.createElement("b");
    const por = qtd => mudar(p, { itens: p.dados.itens.map((x, k) => k === i ? { ...x, qtd } : x) });
    n.textContent = e.qtd;
    caixa.className = "contador";
    if (supervisando || travada(p, "mochila")) {
      caixa.append(n);
      if (!supervisando) caixa.append(criarBotao("Descartar", "leve", `Descartar ${e.nome}`, async () => {
        if (!await confirmar(`Descartar 1 ${e.nome}?`, "Não dá para desfazer.", "Descartar")) return;
        await pedir(sb.rpc("descartar_item", { p_personagem: p.id, p_ref: e.id || e.nome }));
        await atualizar();
      }));
      return linhaCom(e, caixa, tudo(e));
    }
    caixa.append(criarBotao("−", "leve quadrado", `Menos ${e.nome}`, async () => {
      if (e.qtd > 1) return por(e.qtd - 1);
      if (await confirmar(`Tirar ${e.nome} da mochila?`, "É a última unidade.", "Tirar")) tirar(p, "itens", i);
    }), n, criarBotao("+", "leve quadrado", `Mais ${e.nome}`, async () => { if (e.qtd >= 9999) return; await conferirPeso(p, p.dados.itens.map((x, k) => k === i ? { ...x, qtd: e.qtd + 1 } : x), e.nome); por(e.qtd + 1); }));
    const li = linhaCom(e, caixa);
    li.firstChild.append(criarBotao("Editar", "texto", `Editar ${e.nome}`, async () => editar("itens", i)));
    return li;
  }
  function linhaCom(e, botao, texto = supervisando ? tudo(e) : resumo(e)) {
    const li = linha(e.nome, "", botao);
    li.firstChild.className = "item-nome";
    if (texto) { const s = document.createElement("small"); s.textContent = texto; li.firstChild.append(s); }
    return li;
  }

  // Quem não abre a tela de editar (quem supervisiona, e o jogador nas magias) precisa ver tudo: a descrição e as habilidades já aparecem na lista.
  const tudo = e => [resumo(e), e.descricao, ...(e.habilidades || []).map(h => `${h.nome}: ${efeito(h)}`)].filter(Boolean).join(". ");

  // ---------- Itens com números e magias ----------
  const TIPOS = { itens: [["item", "Item comum"], ["arma", "Arma"], ["escudo", "Escudo"], ["armadura", "Armadura"]], magias: [["ataque", "Magia de ataque"], ["suporte", "Magia de suporte"]] };
  const AUMENTA = { vida: "Vida", mana: "Mana", for: "Força", pdf: "PdF", hab: "Hab", arm: "Armadura", ataque: "Ataque", defesa: "Defesa" };
  const ATRIBUTOS = [["for", "For"], ["hab", "Hab"], ["res", "Res"], ["arm", "Arm"], ["pdf", "PdF"]];
  const GOLPES = [["corte", "Corte"], ["perfuracao", "Perfuração"], ["impacto", "Impacto"], ["fogo", "Fogo"], ["gelo", "Gelo ou frio"], ["agua", "Água"], ["raio", "Raio ou elétrico"], ["ar", "Vento ou som"], ["terra", "Terra ou pedra"], ["luz", "Luz"], ["trevas", "Trevas"], ["veneno", "Veneno"], ["arcano", "Força mágica"]];
  const PROTEGE = [["", "O que o manual diz"], ["nada", "Nada"], ["comum", "Tudo, menos magia e arma mágica"], ["magia", "Tudo, menos magia"], ["corpo_luz", "Tudo, menos frio"], ["corpo_trevas", "Tudo, menos elétrico"], ...GOLPES];
  const numeros = e => [e.nd && `${e.nd}d${e.lados}`, e.fixo].filter(Boolean).join(" + ");
  function efeito(e) {
    if (!e.aumenta) return "";
    const soma = e.aumenta === "atributos" ? ATRIBUTOS.filter(([a]) => e[a]).map(([a, n]) => `${n} +${e[a]}`).join(", ") : `${AUMENTA[e.aumenta]} +${numeros(e) || 0}`;
    const dura = !["vida", "mana"].includes(e.aumenta) && e.rodadas;
    return [`${soma}${dura ? ` por ${dura} rodada${dura > 1 ? "s" : ""}` : ""}`, e.usos && `${e.usos} uso${e.usos > 1 ? "s" : ""} por batalha`].filter(Boolean).join(", ");
  }
  const resumo = e => [numerosDe(e), e.peso != null && kg(e.peso)].filter(Boolean).join(", ");
  function numerosDe(e) {
    const n = numeros(e), mana = e.pm ? `${e.pm} de Mana` : "";
    if (e.tipo === "arma") return [e.magica ? "Arma mágica" : "Arma", n && `${n} de dano`].filter(Boolean).join(", ");
    if (e.tipo === "escudo" || e.tipo === "armadura") return [e.tipo === "escudo" ? "Escudo" : "Armadura", n && `${n} de defesa`].filter(Boolean).join(", ");
    if (e.tipo === "ataque") return ["Ataque", n && `${n} de dano`, { for: "soma Força", pdf: "soma PdF", escolher: "soma Força ou PdF", hab: "soma Hab" }[e.soma], mana].filter(Boolean).join(", ");
    return [e.tipo === "suporte" && "Suporte", efeito(e), mana].filter(Boolean).join(", ");
  }
  const editor = $("form-editor"), DADOS = [4, 6, 8, 10, 12, 20, 100];
  let editando = null; // { p: id do personagem, campo, original }
  const opcoes = (s, lista) => s.replaceChildren(...lista.map(([v, t]) => new Option(t, v)));
  opcoes(editor.elements.golpe, [["", "Automático, pelo nome"], ...GOLPES]); opcoes(editor.elements.protege, PROTEGE);
  opcoes(editor.elements.lados, DADOS.map(l => [l, "d" + l]));
  opcoes(editor.elements.aumenta, [["", "Nenhum número, só o texto"], ["vida", "Recupera Vida"], ["mana", "Recupera Mana"], ...["for", "pdf", "hab", "arm", "ataque", "defesa"].map(a => [a, "Aumenta " + AUMENTA[a]])]);
  function mostrarCampos() {
    const c = editor.elements, tipo = c.tipo.value, a = c.aumenta.value, livre = tipo === "item" || tipo === "suporte";
    for (const e of editor.querySelectorAll("[data-para]")) e.hidden = !e.dataset.para.split(" ").includes(tipo);
    if (livre && !a) c.nd.closest("[data-para]").hidden = true;
    const protege = tipo === "suporte" && c.protege.value && c.protege.value !== "nada";
    editor.querySelector("[data-dura]").hidden = !livre || !(a || protege) || tipo === "suporte" && /sustent[áa]ve/i.test(c.descricao.value) || a === "vida" || a === "mana";
    c.rodadas.min = protege && !a ? 0 : 1; // 0: até o fim do combate
    editor.querySelector("[data-dura]").firstChild.textContent = protege && !a ? "Dura quantas rodadas? 0 é até o fim do combate" : "Dura quantas rodadas?";
    $("editor-numeros").textContent = tipo === "arma" || tipo === "ataque" ? "Dano. Deixe 0 no que não tiver." : livre ? "Quanto. Deixe 0 no que não tiver." : "Defesa. Deixe 0 no que não tiver.";
  }
  const CAMPOS_HAB = ["nome", "aumenta", "for", "hab", "res", "arm", "pdf", "nd", "lados", "fixo", "rodadas", "usos"], TEXTOS = ["nome", "aumenta"];
  function porHabilidade(h) {
    const d = $("modelo-habilidade").content.cloneNode(true).firstElementChild, c = n => d.querySelector(`[name=h-${n}]`);
    opcoes(c("lados"), DADOS.map(l => [l, "d" + l]));
    // Habilidade antiga que aumenta um atributo com valor fixo passa para os quadrados. Com dado, fica como estava.
    const velha = h && ["for", "pdf", "hab", "arm"].includes(h.aumenta);
    if (velha && !h.nd) h = { ...h, aumenta: "atributos", [h.aumenta]: h.fixo, fixo: 0 };
    opcoes(c("aumenta"), [["atributos", "Atributos"], ["ataque", "Ataque"], ["defesa", "Defesa"], ...velha && h.nd ? [[h.aumenta, `${AUMENTA[h.aumenta]}, com dado`]] : []]);
    const campos = () => { const at = c("aumenta").value === "atributos"; d.querySelector(".atributos").hidden = !at; d.querySelector(".rolagem").hidden = at; };
    c("aumenta").onchange = campos;
    for (const n of CAMPOS_HAB) if (h && h[n] != null) c(n).value = h[n]; else if (n === "lados") c(n).value = 6;
    campos();
    d.querySelector(".perigo").onclick = () => d.remove();
    $("editor-habilidades").append(d);
    return d;
  }
  function editar(campo, i, nome, p = oAberto()) {
    const e = (p.dados[campo] || [])[i], c = editor.elements;
    editando = { p: p.id, campo, original: e };
    $("editor-preco").hidden = true; c.preco.required = false;
    editor.reset();
    $("editor-manual").hidden = true; $("editor-salvar").textContent = "Salvar";
    $("editor-titulo").textContent = campo === "itens" ? e ? "Item" : "Novo item" : e ? "Magia" : "Nova magia";
    $("editor-qtd").hidden = $("editor-peso").hidden = campo !== "itens";
    c.peso.required = campo === "itens"; c.peso.value = e && e.peso != null ? e.peso : "";
    opcoes(c.tipo, TIPOS[campo]);
    c.lados.value = 6;
    c.nome.value = nome || ""; c.quantos.value = editando.qtd = e ? e.qtd : 1;
    for (const n of ["nome", "tipo", "soma", "aumenta", "nd", "lados", "fixo", "rodadas", "pm", "descricao", "golpe", "protege"]) if (e && e[n] != null) c[n].value = e[n];
    c.magica.checked = !!(e && e.magica);
    if (c.rodadas.value < 1 && !(e && e.protege)) c.rodadas.value = 1; // item sem duração guarda 0, que o campo escondido não aceitava e travava o Salvar
    $("editor-habilidades").replaceChildren();
    for (const h of e && e.habilidades || []) porHabilidade(h);
    $("editor-apagar").hidden = !e;
    mostrarCampos();
    $("editor").showModal(); $("editor").scrollTop = 0;
  }
  // Item da loja: a mesma tela, com preço e sem quantidade. "fora" faz o papel de dono do item.
  function editarDaLoja(l, nome) {
    const fora = { id: null, dados: { itens: l ? [{ ...l.item, id: l.id, qtd: 1 }] : [] } }, c = editor.elements;
    editar("itens", l ? 0 : -1, nome, fora);
    editando.loja = { id: l ? l.id : null, fora };
    $("editor-titulo").textContent = l ? "Item da loja" : "Novo item da loja";
    $("editor-qtd").hidden = true; $("editor-preco").hidden = false; c.preco.required = true;
    c.preco.value = l ? l.preco : ""; c.moeda.value = l ? l.moeda : "ouro";
  }
  editor.elements.tipo.onchange = editor.elements.aumenta.onchange = editor.elements.protege.onchange = editor.elements.descricao.oninput = mostrarCampos;
  $("mais-habilidade").onclick = () => porHabilidade().querySelector("input").focus();
  $("nova-magia").onclick = () => editar("magias", -1);

  // ---------- Magia do manual ----------
  const QUANTO = { focus: "Quanto de Focus vai usar?", mana: "Quanto de Mana vai gastar?", dados: "Quantos dados?" };
  const SUSTENTAVEL = "Sustentável: no combate, gasta a Mana de novo a cada turno para continuar.";
  let escolhida = null;
  // Abre a mesma janela de "Nova magia", já preenchida, para o mestre conferir antes de salvar. Com pedido, salvar aprova.
  function usarDoManual(m, pedido) {
    const p = pedido ? lista.find(x => x.id === pedido.personagem) : oAberto();
    if (!p) throw "SEM_FICHA";
    const d = p.dados, c = editor.elements, minimo = m.caminhos.length ? Math.max(...m.caminhos.map(g => g.min)) : 1;
    const falta = m.caminhos.filter(g => focusDe(d, g) < g.min).map(g => (g.op.length === 6 ? "Focus" : g.op.map(x => CAMINHOS[x]).join(" ou ")) + " " + g.min);
    editar("magias", -1, "", p);
    editando.pedido = pedido;
    $("editor-salvar").textContent = pedido ? "Aprovar" : "Salvar";
    escolhida = m;
    $("editor-titulo").textContent = m.nome;
    $("editor-exige").textContent = `Exige ${m.exige}. Mana: ${m.mana}. ${m.fonte}.`;
    $("editor-falta").hidden = !falta.length;
    $("editor-falta").textContent = `Falta na ficha: ${falta.join(", ")}.`;
    $("campo-quanto").hidden = !m.conta.pede; $("campo-turnos").hidden = m.sustentavel || !m.conta.aumenta || m.conta.aumenta === "vida";
    $("campo-quanto").firstElementChild.textContent = QUANTO[m.conta.pede] || "";
    c.quanto.min = m.conta.min || (m.conta.pede === "dados" ? 1 : minimo); c.quanto.max = m.conta.max || 10;
    // No pedido de um jogador, já vem com o Focus que a ficha tem.
    c.quanto.value = pedido && m.conta.pede === "focus" && m.caminhos.length ? Math.max(c.quanto.min, Math.min(c.quanto.max, ...m.caminhos.map(g => focusDe(d, g)))) : c.quanto.min; c.turnos.value = 1;
    c.nome.value = m.nome; c.tipo.value = m.conta.tipo; c.soma.value = m.conta.soma || "hab"; c.aumenta.value = m.conta.aumenta || "";
    c.descricao.value = `${m.resumo}\nExige ${m.exige}. Mana: ${m.mana}. ${m.sustentavel ? SUSTENTAVEL + " " : ""}${m.fonte}.`;
    $("editor-manual").hidden = false;
    contarMagia();
  }
  function contarMagia() {
    const c = editor.elements, k = escolhida.conta, n = c.quanto.valueAsNumber || +c.quanto.min, dura = Math.max(1, c.turnos.valueAsNumber || 1), conta = v => v ? v[0] * n + v[1] : 0;
    c.nd.value = conta(k.nd); c.fixo.value = conta(k.fixo); c.rodadas.value = dura;
    // No manual, magia cobrada por Focus nunca gasta mais de 5 de Mana.
    c.pm.value = (k.pede === "focus" ? Math.min(5, conta(k.pm)) : conta(k.pm)) * (k.turno && k.aumenta && !escolhida.sustentavel ? dura : 1);
    mostrarCampos();
  }
  editor.elements.quanto.oninput = editor.elements.turnos.oninput = contarMagia;

  // A lista pode ter mudado enquanto a janela estava aberta: procura de novo o que estava sendo editado.
  function achar(p) {
    const l = p.dados[editando.campo] || [], o = editando.original;
    return o ? l.findIndex(x => o.id ? x.id === o.id : x.nome === o.nome) : -1;
  }
  editor.addEventListener("submit", ev => {
    ev.preventDefault();
    const p = editando.loja ? editando.loja.fora : lista.find(x => x.id === editando.p), c = editor.elements, nome = c.nome.value.trim();
    if (!p || !nome) return;
    const n = campo => campo.closest("[hidden]") ? 0 : campo.valueAsNumber || 0, tipo = c.tipo.value, livre = tipo === "item" || tipo === "suporte";
    const k = achar(p), atual = p.dados[editando.campo] || [], antes = atual[k];
    const novo = { ...(editando.campo === "itens" ? { qtd: antes && c.quantos.valueAsNumber === editando.qtd ? antes.qtd : c.quantos.valueAsNumber } : {}), id: antes && antes.id || crypto.randomUUID().slice(0, 13), nome, tipo,
      nd: n(c.nd), lados: +c.lados.value, fixo: n(c.fixo), descricao: c.descricao.value.trim() };
    if (tipo === "ataque") novo.soma = c.soma.value;
    if ((tipo === "ataque" || tipo === "arma") && c.golpe.value) novo.golpe = c.golpe.value;
    if (tipo === "arma" && c.magica.checked) novo.magica = true;
    if (tipo === "suporte" && c.protege.value) novo.protege = c.protege.value;
    if (editando.campo === "itens") novo.peso = c.peso.valueAsNumber;
    if (editando.campo === "magias") novo.pm = n(c.pm);
    if (livre) { novo.aumenta = c.aumenta.value; novo.rodadas = n(c.rodadas); }
    else if (editando.campo === "itens") novo.habilidades = [...$("editor-habilidades").children].map(d =>
      Object.fromEntries(CAMPOS_HAB.filter(h => !d.querySelector(`[name=h-${h}]`).closest("[hidden]")).map(h => { const v = d.querySelector(`[name=h-${h}]`).value; return [h, TEXTOS.includes(h) ? v.trim() : +v || 0]; }))).filter(h => h.nome);
    if (editando.loja) return executar($("editor-salvar"), async () => { await loja.guardar(editando.loja.id, novo, c.preco.valueAsNumber, c.moeda.value); $("editor").close(); });
    if (editando.pedido) return executar($("editor-salvar"), async () => { await magias.aprovar(editando.pedido, novo); $("editor").close(); });
    const nova = k < 0 ? [...atual, novo] : atual.map((x, i) => i === k ? novo : x);
    executar($("editor-salvar"), async () => {
      if (editando.campo === "itens") await conferirPeso(p, nova, nome);
      mudar(p, { [editando.campo]: nova });
      $("editor").close();
    });
  });
  $("editor-apagar").onclick = async () => {
    if (editando.loja) {
      const { id } = editando.loja;
      if (await confirmar(`Tirar ${editando.original.nome} da loja?`, "Quem já comprou continua com o item.", "Tirar")) await executar($("editor-apagar"), async () => { await loja.tirar(id); $("editor").close(); });
      return;
    }
    const p = lista.find(x => x.id === editando.p), nome = editando.original.nome;
    if (!p || !await confirmar(`Tirar ${nome}?`, editando.campo === "itens" ? "O item sai da mochila, com a descrição e as habilidades." : "A magia sai da ficha.", "Tirar")) return;
    const k = achar(p);
    if (k >= 0) mudar(p, { [editando.campo]: p.dados[editando.campo].filter((_, i) => i !== k) });
    $("editor").close();
  };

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
      if (supervisando) throw "SEM_FICHA";
      await pedir(sb.rpc("criar_personagem", { p_sala: sala.id, p_jogador: jogador }));
      await atualizar();
    }
    const p = doJogador(jogador);
    if (p) await abrir(janela, p.id);
  }
  function fechar() {
    aberto = null;
    for (const j of ["foto", "editor", "moedas", "ficha", "mochila"]) if ($(j).open) $(j).close();
  }
  for (const b of document.querySelectorAll("[data-fechar]")) b.onclick = () => b.closest("dialog").close();
  for (const j of ["ficha", "mochila"]) $(j).addEventListener("close", () => { if (j === "ficha") completar(oAberto()); gravar(); if (!$("ficha").open && !$("mochila").open) aberto = null; });
  $("abrir-ficha").onclick = ev => executar(ev.currentTarget, () => abrirDoJogador("ficha", eu.id));
  $("abrir-mochila").onclick = ev => executar(ev.currentTarget, () => abrirDoJogador("mochila", eu.id));

  // ---------- Ficha ----------
  const maximo = c => { const texto = c.value.replace(/\D/g, "").slice(0, 4); return texto === "" ? null : Number(texto); };
  // Quando o jogador termina de escrever o máximo: a barra ainda vazia começa cheia, e a que passou do máximo desce até ele.
  function completar(p) {
    if (!p || mestre() || !posso(p) || travada(p, "ficha")) return;
    for (const b of ["pv", "pm"]) { const max = p.dados[b + "_max"], atual = p.dados[b]; if (max != null && (atual == null || atual > max)) mudar(p, { [b]: max }); }
  }
  for (const c of campos) if (/^p[vm]_max$/.test(c.name)) c.addEventListener("change", () => completar(oAberto()));
  for (const c of campos) c.addEventListener("input", () => {
    const p = oAberto();
    if (!p) return;
    const base = (c.name.match(/^(p[vm])_max$/) || [])[1];
    if (base && !mestre()) return mudar(p, { [c.name]: maximo(c) }); // o jogador só enche a barra na primeira vez, em completar
    if (!base) return mudar(p, { [c.name]: c.value });
    // Máximo: a barra começa cheia e nunca passa dele.
    const max = maximo(c), antes = p.dados[c.name] ?? null, atual = p.dados[base] ?? null;
    mudar(p, { [c.name]: max, [base]: max === null ? null : atual === null || atual === antes ? max : Math.min(atual, max) });
  });
  for (const b of document.querySelectorAll("[data-barra]")) b.onclick = () => {
    const p = oAberto(), campo = b.dataset.barra;
    if (!p) return;
    const novo = Math.max(0, Math.min(p.dados[campo + "_max"], (p.dados[campo] ?? 0) + Number(b.dataset.passo)));
    if (novo !== p.dados[campo]) mudar(p, { [campo]: novo });
  };
  $("form-equipamento").addEventListener("submit", ev => {
    ev.preventDefault();
    const c = ev.target.elements.nome, nome = c.value.trim(), p = oAberto();
    if (!nome || !p) return;
    mudar(p, { equipamentos: [...(p.dados.equipamentos || []), { nome, qtd: 1 }] });
    c.value = "";
    c.focus();
  });
  // Adicionar já abre a tela do item. Ele só entra na mochila ao salvar.
  $("form-item").addEventListener("submit", ev => {
    ev.preventDefault();
    if (!oAberto()) return;
    editar("itens", -1, ev.target.elements.nome.value.trim());
    ev.target.reset();
  });
  for (const b of $("editor-qtd").querySelectorAll("button")) b.onclick = () => {
    const c = editor.elements.quantos;
    c.value = Math.max(1, Math.min(9999, (c.valueAsNumber || 0) + +b.dataset.passo));
  };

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
  async function reduzir(arquivo, lado = 1000, limite = 700000) {
    let img;
    try { img = await createImageBitmap(arquivo); } catch { throw "Este arquivo não abriu como imagem. Tente uma foto JPG ou PNG."; }
    const escala = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * escala)); c.height = Math.max(1, Math.round(img.height * escala));
    const x = c.getContext("2d");
    x.fillStyle = "#193029"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [.82, .6, .4]) { const s = c.toDataURL("image/jpeg", q); if (s.length <= limite) return s; }
    throw "Essa imagem ficou grande demais. Tente outra.";
  }
  $("form-link").addEventListener("submit", ev => {
    ev.preventDefault();
    const link = ev.target.elements.link.value.trim();
    salvarFoto(async () => {
      await abrirLink(link);
      return link;
    });
  });
  // Aceita link https ou imagem já reduzida.
  async function abrirLink(link) {
    if (!link.startsWith("data:image/jpeg") && (!/^https:\/\/[^\s"<>]+$/.test(link) || link.length > 2000)) throw "O link precisa começar com https:// e ser o endereço da própria imagem.";
    return new Promise((ok, erro) => {
      const i = new Image();
      i.referrerPolicy = "no-referrer";
      i.onload = () => ok(i); i.onerror = () => erro("Esse link não abriu como imagem. Use o endereço da própria imagem, não o da página.");
      i.src = link;
    });
  }

  // ---------- Personagens do mestre ----------
  $("criar-npc").onclick = ev => executar(ev.currentTarget, async () => {
    const id = await pedir(sb.rpc("criar_personagem", { p_sala: sala.id }));
    await atualizar();
    await abrir("ficha", id);
    $("dados-pessoais").open = true;
    $("dados-pessoais").querySelector("[name=nome]").focus();
  });
  $("liberar-ficha").onclick = ev => executar(ev.currentTarget, async () => {
    const p = oAberto();
    if (!p) return;
    await pedir(sb.rpc("liberar_ficha", { p_personagem: p.id, p_liberado: !p.liberado }));
    await atualizar();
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
    buscar, salvar: gravar, aberta: oAberto, usarDoManual, abrir, abrirDoJogador, mostrarImagem, desenhar, numeros, efeito, resumo, tudo, editarDaLoja, barrado, kg, porFoto, porBarra, blocoDaMorte, reduzir, abrirLink,
    lista: () => lista,
    entrar(id) { idSala = id; },
    sair() {
      gravar();
      fechar();
      if ($("imagem-mestre").open) $("imagem-mestre").close();
      idSala = vista = null; lista = []; pendentes = {}; imagens.clear();
      $("rodape").hidden = true;
      document.body.classList.remove("com-rodape");
    }
  };
}
