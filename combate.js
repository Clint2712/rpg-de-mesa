// Combate: iniciativa, turnos e rodadas; ataque com FA, defesa com FD ou esquiva, e desconto automático de Vida e Mana.
// O servidor sorteia, faz a conta e esconde os números que a pessoa não pode ver.
// Usa sb, sala, eu, personagens, mapa e as funções de apoio do index.html.
function iniciarCombate() {
  const janela = $("combate"), atacar = $("form-atacar"), defender = $("form-defender"), iniciar = $("form-iniciar"), suporte = $("form-suporte"), trocar = $("form-trocar");
  let idSala = null, ataques = [], fichas = {}, primeira = true, pedido = 0;
  let turno = null;               // o combate em andamento, com a ordem e de quem é a vez
  let recebido = null;            // o que acabou de chegar do servidor e ainda espera o dado parar
  const ENTRADAS = ["mapa-abrir-combate", "abrir-combate", "chat-abrir-combate"]; // mapa, tela da mesa e chat
  let vista = null;               // "turnos", "atacar", "magia", "item", "trocar" ou o número do ataque que está na tela
  let mostrarDepois = null;       // o ataque que acabei de fazer, para voltar à tela quando o dado parar
  let premiados = [];             // jogadores do combate que acabou, até o mestre dar a experiência
  const premio = $("premio");
  let golpe = null, fim = null, mortos = new Set(); // o que já virou animação
  const vistos = new Set();       // o que já foi mostrado, por ataque e estado
  const armas = new Map();        // o que cada personagem usou por último no ataque e na defesa, para não digitar de novo
  let atacante = null, alvo = null, modo = "for", tipo = "normal", maior = true, participantes = null, ajudado = null;
  let especial = null;            // "oportunidade" ou "surpresa", quando a tela de ataque é a do ataque que o mestre liberou
  let agente = null;              // quem age, quando a janela abriu pelo toque em uma peça
  let extras = [];                // dados de outro tipo que entram na próxima rolagem
  const mestre = comoMestre;
  const manda = () => mestre() && !supervisando; // quem supervisiona vê como o mestre, mas não age
  const ficha = id => personagens.lista().find(p => p.id === id);
  const chave = a => `${a.id} ${a.estado}`;
  const esperaDefesa = a => a.estado === "esperando" && a.defendo;
  // ---------- Turnos ----------
  const naVez = () => turno && turno.estado === "andamento" && turno.lista.find(x => x.vez);
  const minhaVez = () => { const x = naVez(); return x && x.meu && !turno.pendente ? x : null; };
  // Quem está agindo na janela: o personagem tocado no mapa ou quem está na vez.
  // O ataque de oportunidade ou surpresa que o mestre liberou para mim, com quem vai ser atacado.
  const meuLiberado = () => !mestre() && turno && turno.estado !== "fim" && turno.lista.find(x => x.meu && x.liberado && !x.caido) || null;
  const NOME = { oportunidade: "ataque de oportunidade", surpresa: "ataque surpresa" };
  const agindo = () => especial === "oportunidade" ? (meuLiberado() || {}).personagem : agente || (minhaVez() || {}).personagem;
  // Por que este personagem não pode agir agora. Vazio quando pode.
  function bloqueio(personagem) {
    if (!turno) return "";
    if (turno.estado === "iniciativa") return "O combate ainda está na iniciativa.";
    if (turno.estado === "fim") return "O combate acabou.";
    if (turno.pendente) return `Esperando ${turno.esperando} se defender.`;
    if (especial === "oportunidade" && meuLiberado()) return "";
    const vez = naVez();
    if (vez && vez.personagem === personagem) return vez.sustentar && vez.sustentar.length ? "Abra a espada e responda se a magia continua." : vez.no_chao ? "Está no chão. Abra a espada para tentar levantar." : "";
    return `Agora é a vez de ${vez ? vez.nome : "outro"}.`;
  }
  const combatente = personagem => turno && turno.estado === "andamento" && turno.lista.find(x => x.personagem === personagem) || null;
  const faltaRolar = () => turno && turno.estado === "iniciativa" ? turno.lista.filter(x => x.falta && x.meu) : [];
  const faltaMorte = () => turno ? turno.lista.filter(x => x.rolar_morte && x.meu) : [];
  // Muda a cada vez que chega um turno meu ou uma iniciativa para rolar: abre a janela uma vez só.
  const chaves = () => [meuLiberado() && `o ${turno.id} ${meuLiberado().liberado.quando}`, chaveVez()].filter(Boolean);
  const chaveTurno = () => chaves().find(k => !vistos.has(k)) || chaves()[0] || null;
  const chaveVez = () => faltaRolar().length ? `i ${turno.id} ${faltaRolar()[0].iniciativa.length}` : faltaMorte().length ? `m ${turno.id} ${turno.rodada} ${turno.vez}` : minhaVez() ? `v ${turno.id} ${turno.rodada} ${turno.vez}` : null;

  // ---------- Grupos ----------
  // Sem ninguém marcado, os jogadores são o grupo 1 e os NPCs o grupo 2. A ajuda vale dentro do grupo e o combate acaba quando sobra um.
  const convite = $("convite"), respondidos = new Set(), chaveConvite = c => `${turno.id} ${c.de} ${c.para}`;
  let convidando = null;
  async function noGrupo(funcao, dados) { // sem fechar a janela
    const id = idSala;
    try { await pedir(sb.rpc(funcao, dados)); } finally { avisarSala(); await buscar(id); }
  }
  function desenharGrupos() {
    const lista = turno ? turno.lista.filter(x => x.vejo) : [], eu = !mestre() && lista.find(x => x.meu), ul = $("grupos-lista");
    $("combate-titulo").textContent = "Grupos";
    $("grupos-texto").textContent = manda() ? "Quem está no mesmo grupo pode se ajudar com magias. O combate acaba quando sobrar um grupo de pé. Os grupos continuam no próximo combate."
      : "Quem está no mesmo grupo pode se ajudar com magias. Chame quem você quer no seu. Pelos NPCs, o mestre responde.";
    const chave = JSON.stringify([lista.map(x => [x.id, x.nome, x.foto, x.grupo]), turno && turno.convites, manda()]);
    if (ul.dataset.chave === chave) return; // só troca quando mudou, para a lista não fechar debaixo do dedo
    ul.dataset.chave = chave;
    ul.replaceChildren(...lista.map(x => {
      const li = document.createElement("li"), i = document.createElement("img"), n = document.createElement("span");
      i.className = "foto"; i.alt = ""; personagens.porFoto(i, x.foto);
      n.className = "cresce"; n.textContent = x.nome; li.append(i, n);
      if (manda()) {
        const s = document.createElement("select");
        s.setAttribute("aria-label", `Grupo de ${x.nome}`);
        s.append(...[1, 2, 3, 4, 5, 6].map(g => new Option(`Grupo ${g}`, g, g === x.grupo, g === x.grupo)));
        s.onchange = () => executar(s, () => noGrupo("marcar_grupo", { p_personagem: x.personagem, p_grupo: +s.value }));
        li.append(s);
        return li;
      }
      const g = document.createElement("small"), foi = turno.convites.some(c => c.combatente === x.id && !c.recebo);
      g.className = "suave"; g.textContent = `Grupo ${x.grupo}${x === eu ? ", você" : ""}`; n.append(document.createElement("br"), g);
      if (eu && x.grupo !== eu.grupo) li.append(foi ? "Esperando" : criarBotao("Chamar", "leve", `Chamar ${x.nome} para o grupo`, () => noGrupo("chamar_para_grupo", { p_personagem: eu.personagem, p_combatente: x.id })));
      return li;
    }));
  }
  // ---------- Ataque de oportunidade e ataque surpresa ----------
  // O mestre toca no jogador, escolhe o ataque e quem vai ser atacado. O jogador não pede.
  const liberar = $("form-liberar"), REGRA = {
    oportunidade: "Na hora, mesmo fora da vez, e sem gastar a vez. É corpo a corpo, uma vez por rodada. O alvo faz um teste de Habilidade: se passar, pode se defender ou esquivar; se falhar, perde a força do ataque inteira.",
    surpresa: "Na vez do jogador, e gasta a vez. O alvo faz um teste de Habilidade: se passar, pode se defender ou esquivar; se falhar, perde a força do ataque inteira. Ele também perde o primeiro turno."
  };
  function trocarLista(caixa, chave, criar) { // só troca quando mudou, para o botão não sumir debaixo do dedo
    chave = JSON.stringify(chave);
    if (caixa.dataset.chave !== chave) { caixa.dataset.chave = chave; caixa.replaceChildren(...criar()); }
  }
  let libera = null, liberaTipo = "oportunidade", liberaAlvo = null;
  function desenharLiberar() {
    const jogadores = turno.lista.filter(x => !x.npc && !x.caido), quem = jogadores.find(x => x.id === libera), surpresa = liberaTipo === "surpresa";
    const lista = turno.lista.filter(x => x.id !== libera && !x.caido && (!surpresa || x.surpreendivel)), alvo = lista.find(x => x.id === liberaAlvo);
    const mudar = f => () => { f(); avisar(null); desenharLiberar(); };
    $("combate-titulo").textContent = "Liberar ataque";
    trocarLista($("liberar-quem"), [jogadores.map(x => [x.id, x.nome, x.foto]), libera], () => jogadores.map(x => escolha({ nome: x.nome, foto: x.foto }, x === quem, mudar(() => { libera = x.id; if (liberaAlvo === x.id) liberaAlvo = null; }))));
    for (const b of liberar.querySelectorAll("[data-liberar]")) {
      const sim = b.dataset.liberar === liberaTipo;
      b.className = sim ? "" : "leve"; b.setAttribute("aria-pressed", String(sim)); b.onclick = mudar(() => { liberaTipo = b.dataset.liberar; });
    }
    $("liberar-regra").textContent = REGRA[liberaTipo];
    trocarLista($("liberar-alvo"), [lista.map(x => [x.id, x.nome, x.foto]), liberaAlvo], () => lista.length ? lista.map(x => escolha({ nome: x.nome, foto: x.foto, inimigo: x.npc }, x === alvo, mudar(() => { liberaAlvo = x.id; }))) : ["Todos já tiveram o primeiro turno."]);
    const cedo = !surpresa && turno.estado === "iniciativa", reagiu = !surpresa && quem && quem.reagiu;
    $("liberar-estado").textContent = [quem && quem.liberado && `${quem.nome} já tem um ${NOME[quem.liberado.tipo]} contra ${quem.liberado.alvo}.`,
      cedo && "O ataque de oportunidade só vale depois da iniciativa.", reagiu && `${quem.nome} já fez um ataque de oportunidade. Pode fazer outro a partir do próximo turno.`].filter(Boolean).join("\n");
    liberar.querySelector("button.largo:not([type=button])").disabled = !quem || !alvo || cedo || !!reagiu;
    $("liberar-cancelar").hidden = !(quem && quem.liberado);
  }
  aoEnviar("form-liberar", async () => {
    await noGrupo("liberar_ataque", { p_combatente: libera, p_tipo: liberaTipo, p_alvo: liberaAlvo });
    if (vista === "liberar") abrir("turnos");
  });
  $("liberar-cancelar").onclick = ev => executar(ev.currentTarget, () => noGrupo("liberar_ataque", { p_combatente: libera, p_tipo: null, p_alvo: null }));
  $("liberar-voltar").onclick = () => abrir("turnos");
  $("grupos-voltar").onclick = () => abrir("turnos");
  // Um convite de cada vez, por cima do que estiver aberto. A caixinha da magia vem antes, porque o combate espera por ela.
  function desenharConvite() {
    const c = !supervisando && turno && !caixa.open && turno.convites.find(x => x.recebo && !respondidos.has(chaveConvite(x)));
    if (!c) { if (convite.open) convite.close(); return; }
    convidando = c;
    personagens.porFoto($("convite-foto"), c.foto);
    $("convite-texto").textContent = `${c.quem} chama ${mestre() ? c.chamado : "você"} para o mesmo grupo. ${mestre() ? "Se aceitar, os dois passam a poder se ajudar." : "Se aceitar, vocês passam a poder se ajudar."}`;
    if (!convite.open) { avisar(null); convite.showModal(); }
  }
  convite.addEventListener("cancel", ev => ev.preventDefault());
  $("form-convite").addEventListener("submit", ev => {
    ev.preventDefault();
    const c = convidando, k = chaveConvite(c);
    executar(ev.submitter, async () => {
      respondidos.add(k);
      try { await noGrupo("responder_convite", { p_de: c.de, p_para: c.para, p_aceita: ev.submitter.value === "sim" }); }
      finally { respondidos.delete(k); }
    });
  });

  // ---------- Magia de reforço ----------
  // Ao abrir o ataque ou a defesa de um jogador, quem tem magia que aumenta ataque ou defesa responde se quer ajudar. Quem ajuda perde a próxima vez.
  const caixa = $("reforco"), ajuda = $("form-reforco");
  let pedindo = false;            // a pergunta está saindo agora
  const reforco = () => turno && turno.reforco, esperaReforco = () => pedindo || !!(reforco() && reforco().meu);
  const faltamAjudar = () => `Esperando ${juntar(reforco().esperando)} responder se ajuda com uma magia.`;
  async function pedirReforco() {
    const a = typeof vista === "number" && ataques.find(x => x.id === vista), p = ficha(vista === "atacar" ? atacante : a && esperaDefesa(a) ? a.alvo_id : null);
    if (supervisando || especial === "oportunidade" || !p || !combatente(p.id) || (vista === "atacar" && bloqueio(p.id))) return;
    const id = idSala;
    pedindo = true; mostrarEspera();
    try {
      await pedir(sb.rpc("pedir_reforco", { p_personagem: p.id, p_ataque: a ? a.id : null }));
      const novo = await pedir(sb.rpc("ver_turnos", { p_sala: id }));
      if (idSala === id) { turno = novo; refazerConta(); if (reforco()) { avisarSala(); desenharReforco(); } }
    } finally { pedindo = false; mostrarEspera(); }
  }
  // Só refaz quando um efeito mudou, para não apagar o que a pessoa escreveu.
  let efeitosNaConta = "";
  const efeitosDe = () => { const a = ataques.find(x => x.id === vista), x = combatente(a ? a.alvo_id : atacante); return JSON.stringify(x ? x.efeitos : []); };
  function refazerConta() {
    const a = ataques.find(x => x.id === vista);
    if (vista !== "atacar" && !(a && esperaDefesa(a)) || efeitosNaConta === efeitosDe()) return;
    efeitosNaConta = efeitosDe();
    if (vista === "atacar") preencherSoma(); else somarDefesa();
  }
  // Enquanto a resposta não chega, não dá para rolar. A conta é refeita quando a magia passa a valer.
  function mostrarEspera() {
    const espera = esperaReforco();
    for (const [id, f] of [["atacar-espera", atacar], ["defender-espera", defender]]) {
      $(id).hidden = !espera; $(id).textContent = reforco() && espera ? faltamAjudar() : "";
      for (const b of f.querySelectorAll("button.largo:not([type=button])")) b.disabled = espera;
    }
    if (!espera && typeof vista === "number") { const a = ataques.find(x => x.id === vista); if (a && esperaDefesa(a)) defender.querySelector("[value=esquiva]").disabled = !a.precisa; }
  }
  const minhaMagia = () => { const j = reforco() && reforco().ajudar, p = j && ficha(j.personagem); return p ? magias(p, "suporte").filter(e => j.refs.includes(ref(e))) : []; };
  function desenharReforco() {
    const lista = minhaMagia();
    if (!lista.length || supervisando) { if (caixa.open) caixa.close(); return; }
    const r = reforco(), c = ajuda.elements.ref, antes = c.value, nova = caixa.dataset.chave !== r.chave || !caixa.open;
    if (nova) { caixa.dataset.chave = r.chave; avisar(null); }
    const eu = r.ajudar.eu, npc = r.ajudar.npc;
    $("reforco-titulo").textContent = npc ? eu ? `${npc}: usar magia para se proteger?` : `${npc}: ajudar ${r.para}?` : eu ? "Usar magia para se proteger?" : `Ajudar ${r.para}?`;
    $("reforco-texto").textContent = `${eu && !npc ? "Você foi atacado" : r.momento === "ataque" ? `${r.para} vai atacar` : `${r.para} foi atacado`}. Se usar a magia agora, ${npc || "você"} perde a ${npc ? "" : "sua "}próxima vez.`;
    personagens.porFoto($("reforco-foto"), r.foto);
    c.replaceChildren(...lista.map(e => new Option(e.nome, ref(e))));
    if (!nova && lista.some(e => ref(e) === antes)) c.value = antes;
    c.closest("label").hidden = lista.length === 1;
    descreverReforco();
    if (!caixa.open) caixa.showModal();
  }
  function descreverReforco() {
    const e = minhaMagia().find(x => ref(x) === ajuda.elements.ref.value), p = e && ficha(reforco().ajudar.personagem);
    if (!e) return;
    $("reforco-descricao").textContent = `${personagens.efeito(e)}. Custa ${e.pm || 0} de Mana e ${reforco().ajudar.npc || "você"} tem ${p.dados.pm ?? 0}.`;
    ajuda.querySelector("[value=sim]").textContent = `Usar ${e.nome}`;
  }
  ajuda.elements.ref.onchange = descreverReforco;
  caixa.addEventListener("cancel", ev => ev.preventDefault()); // o combate espera a resposta: fecha com Sim ou Não
  ajuda.addEventListener("submit", ev => {
    ev.preventDefault();
    const id = idSala, p = reforco() && reforco().ajudar;
    if (!p) return caixa.close();
    executar(ev.submitter, async () => {
      try { await pedir(sb.rpc("responder_reforco", { p_personagem: p.personagem, p_ref: ev.submitter.value === "sim" ? ajuda.elements.ref.value : null })); }
      finally { avisarSala(); await personagens.buscar(id); await buscar(id); }
    });
  });

  // ---------- Quem está sofrendo ----------
  // tipo: como a pessoa está, por que perdeu Vida, o que diz quando resiste e o botão que tira
  const MAL = { corte: ["sangrando", "sangramento", "sangrar", "Estancar o sangue", "estancou o sangue"], veneno: ["envenenado", "veneno", "envenenar"],
    fogo: ["em chamas", "chamas", "pegar fogo", "Apagar as chamas", "apagou as chamas"], gelo: ["congelado", "gelo", "congelar"], impacto: ["com contusão", "contusão", "sofrer contusão"] };
  const juntar = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l.at(-1) : l[0];
  // A tela só muda para o dono do personagem. Corte, veneno e fogo crescem conforme a Vida cai.
  function telaDeSofrimento() {
    const p = !mestre() && personagens.lista().find(y => y.jogador_id === eu.id), d = p && p.dados, x = p && combatente(p.id), males = x && !x.caido ? x.males : [];
    const falta = k => d && d[k] != null && d[`${k}_max`] ? 1 - Math.min(1, d[k] / d[`${k}_max`]) : 0, cai = falta("pv");
    // Sem nenhum efeito, quase desmaia da metade da Vida ou da Mana até o zero; vale a que estiver pior.
    if (!males.length) return sofrer({ escuro: mortos.has(p && p.id) ? 0 : Math.max(0, Math.max(cai, falta("pm")) * 2 - 1) });
    sofrer(Object.fromEntries(males.map(m => [m.tipo, m.tipo === "gelo" || m.tipo === "impacto" ? 1 : .3 + .7 * cai])));
  }

  // De quem é o dado de turnos que está rolando. A lista na tela ainda é a de antes do dado; com mais de um caído, a que acabou de chegar desempata.
  function quemMorre() {
    const cinco = l => l.filter(x => x.morte === 5 && !x.morto), antes = turno ? turno.lista : [], agora = recebido ? recebido.lista : [];
    let l = antes.filter(x => x.rolar_morte);
    if (l.length > 1) l = l.filter(x => cinco(agora).some(y => y.id === x.id));
    if (!l.length) l = cinco(antes);
    return l.length === 1 ? l[0].nome : "O personagem";
  }

  // ---------- Buscar ----------
  async function buscar(id) {
    if (idSala !== id) return;
    const meu = ++pedido;
    const [novo, novoTurno] = await Promise.all([pedir(sb.rpc("ver_combate", { p_sala: id })), pedir(sb.rpc("ver_turnos", { p_sala: id }))]);
    recebido = novoTurno;
    if (!primeira) morte.avisar(novo.mortos.filter(m => !mortos.has(m.id))); // a cena do dado diz quem morreu
    await filaRolagens; // o resultado só aparece depois que o dado para
    if (idSala !== id || pedido !== meu) return;
    const cenas = novidades(novo);
    if (cenas.length) { // depois do dado e antes do resultado
      await buscarRolagens(id); // o dado pode ter saído depois da última busca
      filaRolagens = filaRolagens.then(async () => { for (const [nome, o] of cenas) if (idSala === id) await (nome === "morte" ? morte.sozinha(o.nome) : efeito(nome, o)).catch(() => {}); });
      await filaRolagens;
      if (idSala !== id || pedido !== meu) return;
    }
    // Os jogadores venceram o combate que estava valendo: o mestre dá a experiência a quem lutou.
    if (manda() && turno && novo.fim && novo.fim.id === turno.id) {
      const jogadores = turno.lista.filter(x => !x.npc);
      if (novo.fim.vencedores.some(v => jogadores.some(j => j.nome === v.nome && j.foto === v.foto))) premiados = jogadores;
    }
    ({ ataques, fichas } = novo); turno = novoTurno;
    if (supervisando) { for (const a of ataques) a.defendo = false; for (const x of turno ? turno.lista : []) x.meu = false; }
    telaDeSofrimento();
    desenharReforco(); desenharConvite();
    if (primeira) for (const a of ataques) if (a.estado !== "esperando") vistos.add(chave(a));
    primeira = false;
    const n = ataques.filter(esperaDefesa).length + (chaveTurno() ? 1 : 0), avisos = ENTRADAS.map(e => $(e).querySelector(".novas"));
    for (const aviso of avisos) { aviso.textContent = n; aviso.hidden = !n; }
    const defesa = ataques.find(x => !vistos.has(chave(x)) && esperaDefesa(x));
    refazerConta();
    if (typeof vista === "number") desenhar();
    else if (vista && vista !== "atacar" && defesa) abrir(defesa.id);
    else if (vista === "atacar" && especial && !meuLiberado()) abrir("turnos"); // o mestre cancelou
    else if (vista === "grupos" || vista === "liberar") { if (turno) desenhar(); else janela.close(); }
    else if (vista && vista !== "turnos" && turno && (!agindo() || bloqueio(agindo()))) abrir("turnos"); // a vez passou enquanto a pessoa escolhia
    else if (vista === "turnos" && !turno && !manda()) janela.close();
    else if (vista === "atacar") desenharPendentes();
    else if (vista === "turnos") desenhar();
    else if (vista) { if (!turno && (vista === "trocar" || !agente)) janela.close(); }
    else if (ataques.some(a => a.id === mostrarDepois)) abrir(mostrarDepois);
    else proximo();
    mostrarDepois = null;
    mostrarEspera();
    premiar();
  }
  // As animações que a sala toda vê: o golpe ou a defesa, quem morreu e quem venceu. Ao entrar na sala, o que já aconteceu não repete.
  const DESENHO = { perfuracao: "furo", fogo: "bola" };
  function novidades(n) {
    const l = [], foto = id => img => personagens.porFoto(img, id), g = n.golpe, antes = mortos;
    if (g && !primeira && g.id !== golpe) { const [nome, foco] = g.animacao.split(":"); l.push([DESENHO[nome] || nome, { foco, nome: g.nome, foto: foto(g.foto) }]); }
    if (!primeira) for (const m of n.mortos) if (!antes.has(m.id) && !morte.jaApareceu(m.id)) l.push(["morte", { nome: m.nome }]);
    if (n.fim && !primeira && n.fim.id !== fim && n.fim.vencedores.length) {
      const v = n.fim.vencedores, nomes = v.map(x => x.nome);
      l.push(["vencedor", { nome: nomes.length > 1 ? nomes.slice(0, -1).join(", ") + " e " + nomes.at(-1) : nomes[0], fotos: v.slice(0, 6).map(x => foto(x.foto)) }]);
    }
    golpe = g ? g.id : golpe; fim = n.fim && n.fim.id; mortos = new Set(n.mortos.map(m => m.id));
    return l;
  }
  // Só aparece depois do último resultado e não interrompe outra janela.
  function premiar() {
    if (!premiados.length || premio.open || vista && vista !== "turnos" || [...document.querySelectorAll("dialog[open]")].some(d => d.id !== "mapa" && d !== janela)) return;
    $("premio-lista").replaceChildren(...premiados.map(x => {
      const l = document.createElement("label"), img = document.createElement("img"), nome = document.createElement("span"), n = document.createElement("input");
      img.className = "foto"; img.alt = ""; personagens.porFoto(img, x.foto);
      nome.className = "cresce"; nome.textContent = x.nome;
      Object.assign(n, { type: "number", name: x.personagem, min: 0, max: 9999, step: 1, inputMode: "numeric", placeholder: "0" });
      l.append(img, nome, n);
      return l;
    }));
    avisar(null);
    premio.showModal();
  }
  premio.addEventListener("close", () => { premiados = []; });
  $("form-premio").addEventListener("submit", ev => {
    ev.preventDefault();
    const id = idSala, campos = [...$("premio-lista").querySelectorAll("input")];
    executar(ev.submitter || ev.target.querySelector("button"), async () => {
      try {
        // Limpa cada campo ao salvar: se um falhar, tentar de novo não dá duas vezes aos outros.
        for (const c of campos) if (c.valueAsNumber > 0) { await pedir(sb.rpc("dar_experiencia", { p_personagem: c.name, p_quantidade: c.valueAsNumber })); c.value = ""; }
        premio.close();
      } finally { avisarSala(); await personagens.buscar(id); }
    });
  });
  // Mostra sozinho o ataque que espera a minha defesa ou o resultado que acabou de sair.
  function proximo() {
    const a = ataques.find(x => !vistos.has(chave(x)) && esperaDefesa(x)) || ataques.find(x => !vistos.has(chave(x)) && x.estado === "resolvido");
    if (a) abrir(a.id);
    else if (chaveTurno() && !vistos.has(chaveTurno())) abrir("turnos");
    else premiar();
  }
  function abrir(qual) {
    const outra = vista !== qual;
    if (qual !== "atacar") especial = null;
    vista = qual;
    if (outra) preencher();
    desenhar();
    if (!janela.open) {
      janela.showModal();
      if ($("oferta").open) { $("oferta").close(); $("oferta").showModal(); } // a pergunta da troca fica por cima
      mapa.buscarPecas().then(() => { if (vista === "turnos") desenhar(); }).catch(avisar); // abriu sozinho, com o mapa fechado
    }
    if (outra) { janela.scrollTop = 0; efeitosNaConta = efeitosDe(); pedirReforco().catch(avisar); }
  }
  janela.addEventListener("close", () => {
    const a = ataques.find(x => x.id === vista);
    if (a) vistos.add(chave(a));
    if (vista === "turnos") for (const k of chaves()) vistos.add(k);
    vista = participantes = agente = especial = null;
    avisar(null);
    if (idSala) proximo();
  });

  // ---------- Formulários ----------
  for (const f of [atacar, defender, iniciar]) f.elements.lados.append(...[4, 6, 8, 10, 12, 20, 100].map(l => new Option("d" + l, l, l === 6, l === 6)));
  const atributos = (p, ...nomes) => nomes.filter(([c]) => p && p.dados[c]).map(([c, nome]) => `${nome} ${p.dados[c]}`).join(" + ");
  const itens = (p, t) => (p && p.dados.itens || []).filter(e => (e.tipo || "item") === t);
  const magias = (p, t) => (p && p.dados.magias || []).filter(e => e.tipo === t);
  const ref = e => e.id || e.nome; // item antigo só tem nome
  const equipados = new Map(); // fora do combate, lembra a última arma, escudo e armadura de cada um
  // Lista com o que a pessoa tem na mochila. No combate, depois da primeira escolha, só o botão Trocar muda.
  function listar(campo, p, parte, vazio, livre) {
    const caiu = parte === "arma" && !livre && p && semArma(p.id);
    if (caiu) { campo.replaceChildren(new Option("A arma está no chão", "")); campo.disabled = true; return; }
    const x = p && combatente(p.id), fixo = x && parte in x.equipado, atual = fixo ? x.equipado[parte] : equipados.get(`${p && p.id} ${parte}`) || "";
    const lista = itens(p, parte);
    campo.replaceChildren(new Option(vazio, ""), ...lista.map(e => new Option(e.nome, ref(e))));
    if (atual && fixo && !lista.some(e => ref(e) === atual)) campo.append(new Option("Saiu da mochila", atual));
    campo.value = lista.some(e => ref(e) === atual) || fixo ? atual : "";
    campo.disabled = !!fixo && !livre;
  }
  const semArma = id => { const x = combatente(id); return !!x && x.sem_arma; };
  const escolhido = (campo, p, parte) => itens(p, parte).find(e => ref(e) === campo.value);
  function lembrar(p, campos) { for (const [parte, campo] of campos) equipados.set(`${p.id} ${parte}`, campo.value); }

  // Uma habilidade pode aumentar vários atributos de uma vez. Resistência fica anotada, mas não entra na conta de ataque nem de defesa.
  const serve = (h, servem) => h.aumenta === "atributos" ? servem.some(a => h[a]) : servem.includes(h.aumenta);
  const quanto = (h, servem) => h.aumenta === "atributos" ? servem.reduce((s, a) => s + (h[a] || 0), 0) : h.fixo || 0;
  // Habilidades das peças equipadas que servem para este momento e ainda podem ser usadas.
  function porHabilidades(caixa, p, pecas, servem, aoMudar) {
    const x = p && combatente(p.id), marcadas = new Set([...caixa.querySelectorAll(":checked")].map(c => c.value));
    caixa.replaceChildren(...!x ? [] : pecas.flatMap(e => (e.habilidades || []).filter(h => serve(h, servem) && !x.efeitos.some(y => y.nome === h.nome)).map(h => {
      const l = document.createElement("label"), c = document.createElement("input"), s = document.createElement("span"), n = document.createElement("small");
      const usou = x.usos[`${ref(e)}:${h.nome}`] || 0, acabou = h.usos && usou >= h.usos;
      l.className = "caixa hab"; c.type = "checkbox"; c.value = `${ref(e)}:${h.nome}`; c.dados = { ...h, item: ref(e) };
      c.disabled = !!acabou; c.checked = !acabou && marcadas.has(c.value); c.onchange = aoMudar;
      s.textContent = `Usar ${h.nome}`;
      n.textContent = personagens.efeito({ ...h, usos: 0 }) + (h.usos ? `. ${acabou ? "Não resta nenhum uso" : `Restam ${h.usos - usou} de ${h.usos}`} nesta batalha` : "");
      s.append(n); l.append(c, s);
      return l;
    })));
  }
  const marcadas = caixa => [...caixa.querySelectorAll(":checked")].map(c => c.dados);
  // O que soma nesta rolagem: efeitos ainda valendo e habilidades marcadas agora. Números vão para a conta; dados, para a rolagem.
  function bonus(p, caixa, servem) {
    const x = p && combatente(p.id), l = [...(x ? x.efeitos : []), ...marcadas(caixa)].filter(e => serve(e, servem));
    return {
      texto: l.filter(e => quanto(e, servem)).map(e => ` + ${e.nome.replace(/[\d+-]+/g, " ").trim().slice(0, 25)} ${quanto(e, servem)}`).join(""),
      dados: l.filter(e => e.nd).map(e => ({ nome: e.nome, nd: e.nd, lados: e.lados }))
    };
  }
  function mostrarExtras(id) { $(id).textContent = extras.map(e => `Mais ${e.nd}d${e.lados} de ${e.nome}`).join("\n"); }

  function preencherSoma() {
    const p = ficha(atacante), magia = tipo === "magia" && magiaEscolhida(), m = magia && magia.soma !== "escolher" ? magia.soma : modo;
    const b = bonus(p, $("atacar-habilidades"), ["ataque", "hab", m]);
    atacar.elements.somar.value = (atributos(p, ...m === "hab" ? [] : [m === "for" ? ["for", "For"] : ["pdf", "PdF"]], ["hab", "Hab"]) + b.texto).replace(/^ \+ /, "");
    extras = b.dados; mostrarExtras("atacar-extras");
    textoMana(atacar, p);
  }
  const magiaEscolhida = () => magias(ficha(atacante), "ataque").find(e => ref(e) === atacar.elements.magia.value);
  // Arma ou magia escolhida: mostra a descrição e preenche dados, valor e Mana.
  function preencherAtaque() {
    const p = ficha(atacante), normal = tipo === "normal", arma = escolhido(atacar.elements.arma, p, "arma"), e = normal ? arma : magiaEscolhida(), pecas = pecasDe(p, arma);
    const caiu = normal && semArma(p && p.id); // sem a arma, não há dano dela para digitar
    atacar.querySelector(".arma").hidden = caiu;
    $("campo-arma").hidden = !normal; $("campo-magia").hidden = normal || !magias(p, "ataque").length;
    $("atacar-descricao").textContent = e ? [personagens.resumo(e), e.descricao].filter(Boolean).join("\n") : normal ? "" : "Nenhuma magia de ataque na ficha.";
    $("atacar-modos").hidden = !normal && (!e || e.soma !== "escolher");
    if (e) { atacar.elements.qtd.value = e.nd || 0; atacar.elements.lados.value = e.lados || 6; atacar.elements.fixo.value = e.fixo || 0; }
    else if (caiu) { atacar.elements.qtd.value = atacar.elements.fixo.value = 0; }
    else if (normal) preencherArma(atacar);
    atacar.elements.pm.value = !normal && e ? e.pm || 0 : 0;
    porHabilidades($("atacar-habilidades"), p, normal ? pecas : [], ["ataque", "for", "pdf", "hab"], preencherSoma);
    preencherSoma();
  }
  // As peças que a pessoa está usando agora, com a arma que ela acabou de escolher.
  function pecasDe(p, arma) {
    const x = p && combatente(p.id), q = x ? x.equipado : {};
    return [arma, ...["escudo", "armadura"].map(t => itens(p, t).find(e => ref(e) === q[t]))].filter(Boolean);
  }
  function prepararAtaque() {
    const p = ficha(atacante), m = atacar.elements.magia, antes = m.value;
    listar(atacar.elements.arma, p, "arma", "Sem arma da mochila");
    if (!magias(p, "ataque").length) tipo = "normal";
    m.replaceChildren(...magias(p, "ataque").map(e => new Option(e.nome, ref(e))));
    if ([...m.options].some(o => o.value === antes)) m.value = antes;
    $("atacar-habilidades").replaceChildren();
    preencherAtaque();
  }
  atacar.elements.arma.onchange = atacar.elements.magia.onchange = () => { $("atacar-habilidades").replaceChildren(); preencherAtaque(); };

  // Escudo e armadura somam: o primeiro dado vai para os campos, um dado de outro tipo entra como extra.
  function preencherDefesa() {
    const a = ataques.find(x => x.id === vista), p = a && ficha(a.alvo_id), f = defender.elements;
    const pecas = [escolhido(f.escudo, p, "escudo"), escolhido(f.armadura, p, "armadura")].filter(Boolean), outros = [];
    if (pecas.length) {
      let nd = 0, lados = 6;
      for (const e of pecas.filter(e => e.nd)) {
        if (!nd) { nd = e.nd; lados = e.lados; }
        else if (lados === e.lados && nd + e.nd <= 10) nd += e.nd;
        else outros.push({ nome: e.nome, nd: e.nd, lados: e.lados });
      }
      f.qtd.value = nd; f.lados.value = lados; f.fixo.value = Math.min(999, pecas.reduce((s, e) => s + (e.fixo || 0), 0));
    } else preencherArma(defender);
    const x = p && combatente(p.id), arma = x && !x.sem_arma && itens(p, "arma").find(e => ref(e) === x.equipado.arma);
    porHabilidades($("defender-habilidades"), p, [arma, ...pecas].filter(Boolean), ["defesa", "arm", "hab"], somarDefesa);
    defender.outros = outros;
    somarDefesa();
  }
  function somarDefesa() {
    const a = ataques.find(x => x.id === vista), p = a && ficha(a.alvo_id), b = bonus(p, $("defender-habilidades"), ["defesa", "arm", "hab"]);
    defender.elements.somar.value = (atributos(p, ["arm", "Arm"], ["hab", "Hab"]) + b.texto).replace(/^ \+ /, "");
    extras = [...defender.outros, ...b.dados]; mostrarExtras("defender-extras");
  }
  defender.elements.escudo.onchange = defender.elements.armadura.onchange = preencherDefesa;

  const ARMA = ["qtd", "lados", "fixo"], chaveArma = f => `${f.id} ${f === atacar ? atacante : (ataques.find(a => a.id === vista) || {}).alvo_id}`;
  function guardarArma(f) { armas.set(chaveArma(f), ARMA.map(c => f.elements[c].value)); }
  function preencherArma(f) {
    const v = armas.get(chaveArma(f)) || [0, 6, 0];
    ARMA.forEach((c, i) => { f.elements[c].value = v[i]; });
  }
  function textoMana(f, p) { f.querySelector(".gastar").textContent = `Gastar Mana (tem ${p && p.dados.pm != null ? p.dados.pm : 0})`; }
  function preencher() {
    avisar(null);
    if (SUPORTE[vista]) { prepararSuporte(); return; }
    if (vista === "trocar") {
      const p = ficha(agindo());
      for (const [t, vazio] of [["arma", "Sem arma"], ["escudo", "Sem escudo"], ["armadura", "Sem armadura"]]) listar(trocar.elements[t], p, t, vazio, true);
      return;
    }
    if (vista === "atacar") {
      const eus = atacantes();
      if (!eus.some(x => x.id === atacante)) atacante = eus.length === 1 ? eus[0].id : null;
      if (!alvos().some(p => p.id === alvo)) alvo = null;
      prepararAtaque();
      return;
    }
    const a = ataques.find(x => x.id === vista);
    if (!a || !esperaDefesa(a)) return;
    const p = ficha(a.alvo_id);
    defender.reset();
    listar(defender.elements.escudo, p, "escudo", "Sem escudo"); listar(defender.elements.armadura, p, "armadura", "Sem armadura");
    $("defender-habilidades").replaceChildren();
    textoMana(defender, p); preencherDefesa();
  }
  const valores = f => ({ p_somar: somar(f.somar.value), p_texto: f.somar.value, p_quantidade: f.qtd.valueAsNumber || 0, p_lados: +f.lados.value, p_fixo: f.fixo.valueAsNumber || 0, p_pm: f.pm.valueAsNumber || 0,
    p_extras: extras, p_habilidades: marcadas(f.somar.form.querySelector("[id$=habilidades]")).map(h => ({ item: h.item, nome: h.nome })) });

  // O mestre ataca com os NPCs que estão no mapa; o jogador, com o próprio personagem.
  function atacantes() {
    const f = agente && ficha(agente);
    if (f) return [{ id: f.id }];
    const vez = minhaVez();
    if (vez) return [{ id: vez.personagem, nome: vez.nome, foto: vez.foto, inimigo: vez.npc }];
    if (!mestre()) return personagens.lista().filter(p => p.jogador_id === eu.id).map(p => ({ id: p.id }));
    const npcs = new Map(mapa.pecas().filter(p => p.personagem && !p.jogador).map(p => [p.personagem, p]));
    return [...npcs].map(([id, p]) => ({ id, nome: p.nome, foto: p.foto, inimigo: true }));
  }
  // Quem está com 0 de Vida não pode ser atacado.
  const caida = peca => !!turno && turno.lista.some(x => x.caido && x.pecas.includes(peca));
  // Só um adversário de pé: o ataque vai nele, sem escolher. Se a pessoa tocou em outro no mapa, vale o toque.
  function unico() {
    const l0 = especial && meuLiberado();
    if (l0) return turno.lista.find(x => x.id === l0.liberado.id);
    if (!turno || turno.estado !== "andamento" || !minhaVez()) return null;
    const l = turno.lista.filter(x => !x.vez && !x.caido);
    return l.length === 1 && l[0].vejo && !(agente && alvo && !l[0].pecas.includes(alvo)) ? l[0] : null;
  }
  function alvos() {
    return mapa.pecas().filter(p => caida(p.id) ? false : mestre() ? p.personagem && p.personagem !== atacante : !p.minha && (p.jogador || p.nome !== "Grupo"));
  }
  function escolha({ nome, foto, inimigo }, marcado, acao) {
    const b = document.createElement("button"), img = document.createElement("img");
    b.type = "button"; b.className = inimigo ? "inimigo" : ""; b.setAttribute("aria-pressed", String(marcado));
    img.className = "foto"; img.alt = ""; personagens.porFoto(img, foto);
    b.append(img, nome); b.onclick = acao;
    return b;
  }

  // ---------- Desenhar ----------
  function desenharPendentes() {
    const botao = (a, texto) => criarBotao(texto, "leve largo", texto, async () => abrir(a.id));
    const esperando = ataques.filter(a => a.estado === "esperando"), ultimo = ataques.findLast(a => a.estado === "resolvido");
    $("combate-pendentes").replaceChildren(
      ...esperando.map(a => botao(a, a.defendo ? `Defender ${a.alvo} do ataque de ${a.atacante}` : `Esperando ${a.alvo} se defender`)),
      ...(ultimo ? [botao(ultimo, "Ver o último resultado")] : []));
    for (const b of $("combate-pendentes").children) b.type = "button";
  }
  function desenharAtacar() {
    $("combate-titulo").textContent = especial ? NOME[especial][0].toUpperCase() + NOME[especial].slice(1) : "Atacar";
    $("atacar-especial").hidden = !especial; $("atacar-especial").textContent = especial ? `O alvo faz um teste de Habilidade: se falhar, não se defende e perde a força do ataque inteira. ${especial === "surpresa" ? "Este ataque gasta a sua vez." : "Este ataque é corpo a corpo e não gasta a sua vez."}` : "";
    const corpo = especial === "oportunidade"; // sem magia e sem PdF
    if (corpo && (tipo !== "normal" || modo === "pdf")) { tipo = "normal"; modo = "for"; preencherAtaque(); }
    desenharPendentes();
    const quem = atacantes(), so = unico(), lista = alvos();
    if (so) alvo = so.pecas[0] || null;
    $("combate-alvos").hidden = !!so; $("combate-alvo-titulo").textContent = so ? `Alvo: ${so.nome}` : "Quem recebe o ataque?";
    $("combate-quem").hidden = !mestre() || !!agindo();
    for (const b of atacar.querySelectorAll("[data-tipo]")) {
      b.className = b.dataset.tipo === tipo ? "" : "leve";
      b.disabled = b.dataset.tipo === "magia" && (corpo || !magias(ficha(atacante), "ataque").length);
      b.setAttribute("aria-pressed", String(b.dataset.tipo === tipo));
    }
    $("combate-atacantes").replaceChildren(...quem.length ? quem.map(x => escolha(x, x.id === atacante, () => {
      atacante = x.id;
      if (!alvos().some(p => p.id === alvo)) alvo = null;
      prepararAtaque(); desenharAtacar();
    })) : ["Coloque um NPC no mapa para atacar com ele."]);
    $("combate-alvos").replaceChildren(...lista.length ? lista.map(p => escolha({ nome: p.nome, foto: p.foto, inimigo: !p.jogador }, p.id === alvo, () => { alvo = p.id; avisar(null); desenharAtacar(); }))
      : ["Ninguém à vista no mapa."]);
    for (const b of atacar.querySelectorAll("[data-modo]")) {
      b.className = b.dataset.modo === modo ? "" : "leve"; b.disabled = corpo && b.dataset.modo === "pdf";
      b.setAttribute("aria-pressed", String(b.dataset.modo === modo));
    }
    // Vida, Mana e ficha do NPC: só quando o mestre liberou.
    const p = !mestre() && ficha(fichas[alvo]), caixa = $("combate-npc");
    caixa.hidden = !p;
    if (p) {
      personagens.porBarra(caixa.children[0], p.dados, "pv", "Vida"); personagens.porBarra(caixa.children[1], p.dados, "pm", "Mana");
      caixa.children[2].onclick = () => personagens.abrir("ficha", p.id);
    }
  }
  const MORTE = { 1: ["muito fraco", "Consciente: vê, ouve e fala, mas não luta, não anda e não gasta Mana."], 2: ["inconsciente", "Desmaiado, mas fora de perigo imediato."],
    3: ["muito ferido", "Inconsciente e precisando de tratamento."], 4: ["quase morto", "Ferimentos fatais: morre em poucos turnos se ninguém curar."] };
  const emTurnos = n => n === 1 ? "no próximo turno" : `em ${n} turnos`;
  function situacao(x) {
    if (x.morto) return ["morto", "Não resistiu aos ferimentos."];
    if (x.morte === 5) return [`morre ${emTurnos(x.morre_em)}`, "Só a cura antes disso salva."];
    return MORTE[x.morte] || ["fora", ""];
  }
  // A ordem, de quem é a vez e o que dá para fazer nela.
  const larga = (texto, classe, acao) => criarBotao(texto, classe + " largo", texto, acao);
  function desenharTurnos() {
    const vez = naVez(), eu = minhaVez(), acoes = [], textos = [], rolando = turno && turno.estado === "iniciativa";
    const foto = x => { const i = document.createElement("img"); i.className = "foto"; i.alt = ""; personagens.porFoto(i, x.foto); return i; };
    iniciar.hidden = !!turno; $("combate-turnos").hidden = !turno; $("combate-morrendo").replaceChildren();
    if (!turno) return desenharInicio();
    $("combate-titulo").textContent = rolando ? "Iniciativa" : !vez ? "Fim do combate" : `Rodada ${turno.rodada}: ${eu && !mestre() ? "sua vez" : `vez de ${vez.nome}`}`;
    $("turnos-ordem").hidden = rolando; $("turnos-lista").hidden = !rolando;
    $("turnos-ordem").replaceChildren(...turno.lista.map(x => {
      const s = document.createElement("span");
      s.className = [x.npc && "inimigo", x.caido && "caido", x.vez && "vez"].filter(Boolean).join(" ");
      s.append(foto(x), x.nome + (x.caido ? `, ${situacao(x)[0]}` : x.no_chao ? ", no chão" : x.sem_arma ? ", sem arma" : "") + (x.surpreso ? ", surpreso" : "") + (x.pula ? ", perde a próxima vez" : "") + x.males.map(m => `, ${MAL[m.tipo][0]}`).join(""));
      return s;
    }));
    const meu = meuLiberado(), l = meu && meu.liberado, bloco = $("turnos-liberado");
    bloco.hidden = !l;
    if (l) {
      const surpresa = l.tipo === "surpresa", preso = surpresa ? rolando || !eu : turno.pendente || meu.no_chao || meu.males.some(m => m.tipo === "gelo");
      personagens.porFoto(bloco.children[0], l.foto); bloco.children[0].classList.toggle("amigo", !l.npc);
      bloco.children[1].textContent = `O mestre liberou um ${NOME[l.tipo]} para você contra ${l.alvo}. ${surpresa ? eu ? "É a sua vez: ataque. O alvo só se defende se passar num teste de Habilidade." : "Use na sua vez. O alvo só se defende se passar num teste de Habilidade." : "Ataque agora, sem gastar a sua vez. O alvo só se defende se passar num teste de Habilidade."}`
        + (!surpresa && meu.no_chao ? " Primeiro você precisa levantar." : !surpresa && preso && !turno.pendente ? " Congelado, você ainda não consegue atacar." : "");
      if (!preso && !(surpresa && (eu.no_chao || eu.sustentar[0]))) acoes.push(larga(`${surpresa ? "Ataque surpresa" : "Ataque de oportunidade"} contra ${l.alvo}`, "", async () => { especial = l.tipo; abrir("atacar"); }));
    }
    for (const x of turno.lista) if (x.liberado && x !== meu) textos.push(`${x.nome} tem um ${NOME[x.liberado.tipo]} contra ${x.liberado.alvo}.`);
    if (rolando) {
      textos.push(`1d${turno.lados}, começa quem tirar o ${turno.maior ? "maior" : "menor"} número.`);
      $("turnos-lista").replaceChildren(...turno.lista.map(x => {
        const li = document.createElement("li"), n = document.createElement("span"), r = document.createElement(x.iniciativa.length ? "b" : "span");
        n.className = "cresce"; n.textContent = x.nome; r.textContent = x.iniciativa.join(" e "); r.className = x.iniciativa.length ? "" : "suave";
        if (!x.iniciativa.length) r.textContent = "falta rolar";
        else if (x.falta) { const e = document.createElement("span"); e.className = "suave"; e.textContent = " empate"; n.append(document.createElement("br"), e); }
        li.append(foto(x), n, r);
        if (x.falta && (x.meu || manda())) li.append(criarBotao(x.iniciativa.length ? "De novo" : "Rolar", x.meu ? "" : "leve", `Rolar a iniciativa de ${x.nome}`, () => agir("rolar_iniciativa", { p_combatente: x.id })));
        return li;
      }));
    } else {
      const u = turno.ultimo;
      if (u && u.levantou != null) textos.push(u.levantou ? `${u.quem} levantou.` : `${u.quem} não conseguiu levantar e perdeu a vez.`);
      else if (u && u.aliviou) textos.push(`${u.quem} ${MAL[u.aliviou][4]}.`);
      else if (u && u.pegou) textos.push(`${u.quem} pegou a arma do chão.`);
      else if (u) textos.push(`${u.quem} usou ${u.nome}${u.quem === u.alvo ? "" : ` em ${u.alvo}`}${u.campo && u.valor != null ? `: +${u.valor} de ${u.campo === "pv" ? "Vida" : "Mana"}` : ""}.`);
      for (const x of turno.sofreu) textos.push(x.surpreso ? `${x.quem} foi pego de surpresa e perdeu o primeiro turno.` : x.reforcou ? `${x.quem} ajudou com uma magia antes e perdeu esta vez.` : x.congelado ? `${x.quem} está congelado e perdeu a vez${x.faltam ? `. ${x.faltam > 1 ? `Faltam ${x.faltam} turnos` : "Falta 1 turno"}` : ""}.` : `${x.quem} perdeu ${x.perde} de Vida: ${juntar(x.males.map(m => MAL[m][1]))}.`);
      for (const x of turno.acabaram) textos.push(`${x.nome} de ${x.quem} acabou${x.mana ? ": a Mana não dava para mais um turno" : ""}.`);
      for (const x of turno.lista) {
        if (x.caido && (x.morte || x.morto)) textos.push(`${x.nome}: ${situacao(x).join(". ")}`);
        if (x.rolar_morte) {
          textos.push(`${x.nome} chegou a 0 de Vida e precisa rolar o dado da morte.`);
          if (x.meu || manda()) acoes.push(larga(x.meu ? "Rolar o dado da morte" : `Rolar o dado da morte por ${x.nome}`, x.meu ? "" : "leve", () => agir("rolar_morte", { p_combatente: x.id })));
        }
      }
      if (reforco()) {
        textos.push(faltamAjudar());
        if (manda()) acoes.push(larga("Seguir sem esperar", "leve", () => agir("seguir_sem_reforco", { p_sala: sala.id })));
      }
      if (turno.pendente) textos.push(`Esperando ${turno.esperando} se defender.`);
      for (const x of turno.lista) if ((x.meu || supervisando) && x.efeitos) for (const e of x.efeitos) textos.push(`${mestre() ? x.nome + ": " : ""}${e.nome}, ${[personagens.efeito({ ...e, rodadas: 0 }), e.protege && "invulnerável"].filter(Boolean).map(t => t + ", ").join("")}${e.custo ? `gasta ${e.custo} de Mana por turno` : e.restam > 1000 ? "até o fim do combate" : e.restam > 1 ? `mais ${e.restam} turnos` : "último turno"}.`);
      const manter = eu && eu.sustentar[0], tem = manter && ((ficha(eu.personagem) || { dados: {} }).dados.pm ?? 0);
      if (manter) { // uma pergunta de cada vez, antes de agir
        const responder = p_continua => async () => { // sem fechar a janela: a pessoa responde e já escolhe a ação
          const id = idSala;
          await pedir(sb.rpc("sustentar", { p_personagem: eu.personagem, p_efeito: manter.id, p_continua }));
          avisarSala();
          await personagens.buscar(id); await buscar(id);
        };
        textos.push(`Continuar com ${manter.nome}${manter.em ? ` em ${manter.em}` : ""}? Gasta ${manter.custo} de Mana neste turno e ${mestre() ? eu.nome + " tem" : "você tem"} ${tem}. Responder não gasta o turno.`);
        if (tem >= manter.custo) acoes.push(larga(`Continuar com ${manter.nome}`, "", responder(true)));
        acoes.push(larga(`Encerrar ${manter.nome}`, "leve", responder(false)));
      } else if (eu && eu.no_chao) {
        textos.push(`${mestre() ? eu.nome + " está" : "Você está"} no chão. Com 1, 2 ou 3 no dado, levanta e ainda age. Com 4, 5 ou 6, perde a vez.`);
        acoes.push(larga("Tentar levantar", "", () => agir("levantar", { p_personagem: eu.personagem })), larga("Passar a vez", "leve", () => agir("passar_vez", { p_sala: sala.id })));
      } else if (eu) {
        for (const m of eu.males) if (MAL[m.tipo][3]) acoes.push(larga(MAL[m.tipo][3], "leve", () => agir("aliviar", { p_personagem: eu.personagem, p_mal: m.tipo })));
        if (eu.sem_arma) acoes.push(larga("Pegar a arma do chão", "leve", () => agir("pegar_arma", { p_personagem: eu.personagem })));
        acoes.push(larga("Atacar", "", async () => abrir("atacar")), larga("Magia de suporte", "leve", async () => abrir("magia")), larga("Usar item da mochila", "leve", async () => abrir("item")),
          larga("Transferir item", "leve", async () => abrir("transferir")),
          larga("Trocar arma, escudo ou armadura", "leve", async () => abrir("trocar")), larga("Passar a vez", "leve", () => agir("passar_vez", { p_sala: sala.id })));
        textos.push("Cada ação gasta o turno. Andar não gasta: feche esta janela, ande no mapa e volte pela espada.");
      } else if (vez && manda() && !turno.pendente) acoes.push(larga(`Passar a vez de ${vez.nome}`, "leve", () => agir("passar_vez", { p_sala: sala.id })));
    }
    for (const a of ataques.filter(x => x.estado === "esperando")) if (a.defendo || mestre()) acoes.unshift(larga(a.defendo ? `Defender ${a.alvo} do ataque de ${a.atacante}` : `Ver o ataque de ${a.atacante}`, a.defendo ? "" : "leve", async () => abrir(a.id)));
    if (!supervisando && turno.lista.length > 1) acoes.push(larga(manda() ? "Marcar os grupos" : "Grupos", "leve", async () => abrir("grupos")));
    if (manda() && (vez || rolando) && turno.lista.some(x => !x.npc && !x.caido)) acoes.push(larga("Liberar ataque de oportunidade ou surpresa", "leve", async () => { libera = liberaAlvo = null; liberaTipo = rolando ? "surpresa" : "oportunidade"; abrir("liberar"); }));
    const ultimo = ataques.findLast(a => a.estado === "resolvido");
    if (vez && ultimo) acoes.push(larga("Ver o último resultado", "leve", async () => abrir(ultimo.id)));
    if (manda()) acoes.push(larga("Encerrar combate", "perigo", async () => {
      if (await confirmar("Encerrar o combate?", "A ordem e as habilidades em uso acabam. Vida e Mana ficam como estão.", "Encerrar")) await agir("encerrar_combate", { p_sala: sala.id });
    }));
    $("turnos-texto").textContent = textos.join("\n");
    $("turnos-acoes").replaceChildren(...acoes);
  }
  function desenharInicio() {
    $("combate-titulo").textContent = "Iniciar combate";
    $("combate-morrendo").replaceChildren(...personagens.lista().filter(p => p.jogador_id && p.morre_em).map(p => { const d = document.createElement("div"); d.className = "opcao bloco"; d.append(...personagens.blocoDaMorte(p)); return d; }));
    const gente = [...new Map(mapa.pecas().filter(p => p.personagem).map(p => [p.personagem, p])).values()];
    if (gente.length) participantes ??= new Set(gente.filter(p => !p.oculta).map(p => p.personagem));
    $("iniciar-quem").replaceChildren(...gente.length ? gente.map(p => escolha({ nome: p.nome, foto: p.foto, inimigo: !p.jogador }, participantes.has(p.personagem), () => {
      if (!participantes.delete(p.personagem)) participantes.add(p.personagem);
      desenharInicio();
    })) : ["Coloque as peças no mapa para começar."]);
    for (const b of iniciar.querySelectorAll("[data-maior]")) {
      const sim = (b.dataset.maior === "1") === maior;
      b.className = sim ? "" : "leve"; b.setAttribute("aria-pressed", String(sim));
    }
  }
  // Magia de suporte, item da mochila e transferência usam a mesma tela.
  const SUPORTE = {
    magia: { titulo: "Magia de suporte", nome: "Magia", botao: "Usar magia", vazio: "Nenhuma magia de suporte na ficha.", lista: p => magias(p, "suporte") },
    item: { titulo: "Usar item", nome: "Item", botao: "Usar item", vazio: "Nenhum item comum na mochila.", lista: p => itens(p, "item") },
    transferir: { titulo: "Transferir item", nome: "Item", botao: "Oferecer", vazio: "A mochila está vazia.", lista: p => p && p.dados.itens || [] }
  };
  const escolhidoSuporte = () => SUPORTE[vista].lista(ficha(agindo())).find(x => ref(x) === suporte.elements.ref.value);
  const minhaPeca = p => mestre() ? p.personagem === agindo() : p.minha;
  // Quem está à vista no mapa. Quem age vem primeiro e pode usar em si mesmo até sem peça no mapa.
  function ajudaveis() {
    const pecas = mapa.pecas().filter(p => mestre() ? p.personagem : p.jogador || p.nome !== "Grupo"), eu = pecas.filter(minhaPeca).slice(0, 1), outros = pecas.filter(p => !minhaPeca(p));
    if (vista === "transferir") return outros;
    const f = ficha(agindo());
    return [...eu.length ? eu : f ? [{ id: null, nome: f.dados.nome || "Eu", foto: f.foto, jogador: !!f.jogador_id }] : [], ...outros];
  }
  function prepararSuporte() {
    const lista = ajudaveis();
    if (!lista.some(p => p.id === ajudado)) ajudado = vista === "transferir" ? null : lista.length ? lista[0].id : null;
    suporte.elements.ref.replaceChildren(...SUPORTE[vista].lista(ficha(agindo())).map(e => new Option(e.nome + (e.qtd > 1 ? ` (${e.qtd})` : ""), ref(e))));
    suporte.elements.quantos.value = 1;
  }
  function desenharSuporte() {
    const s = SUPORTE[vista], e = escolhidoSuporte(), botao = suporte.querySelector("button.largo"), transferir = vista === "transferir", q = suporte.elements.quantos;
    $("combate-titulo").textContent = s.titulo; $("suporte-nome").textContent = s.nome; $("suporte-quem").textContent = transferir ? "Para quem?" : "Em quem?";
    suporte.elements.ref.closest("label").hidden = !e; botao.disabled = !e; botao.textContent = s.botao;
    q.closest("label").hidden = !transferir || !e; q.disabled = !transferir || !e; if (e) q.max = e.qtd || 1;
    $("suporte-tem").textContent = e ? `Quantidade (tem ${e.qtd})` : "";
    $("suporte-descricao").textContent = e ? [personagens.resumo(e), e.descricao].filter(Boolean).join("\n") : s.vazio;
    // Com dois no combate, o que ajuda vai em si mesmo, sem escolher. Se a pessoa tocou em alguém no mapa, vale o toque.
    const emMim = !transferir && !agente && turno && turno.lista.length === 2 && e && e.aumenta;
    if (emMim) { ajudado = null; $("suporte-quem").textContent = "Em si mesmo."; }
    $("suporte-alvos").hidden = !!emMim;
    const lista = ajudaveis();
    $("suporte-alvos").replaceChildren(...lista.length ? lista.map(p => escolha({ nome: p.nome, foto: p.foto, inimigo: !p.jogador }, p.id === ajudado, () => { ajudado = p.id; avisar(null); desenharSuporte(); })) : ["Ninguém à vista no mapa."]);
    $("suporte-aviso").textContent = [transferir && (mestre() ? "O item sai da mochila quando a outra pessoa aceitar." : "O item sai da mochila quando o mestre autorizar e a outra pessoa aceitar."), turno && "Gasta o turno."].filter(Boolean).join(" ");
  }

  const testou = a => a.teste ? `Teste de Habilidade: ${a.teste.saiu ? `tirou ${a.teste.saiu}, precisava de ${a.teste.precisa ? `1${a.teste.precisa > 1 ? ` a ${a.teste.precisa}` : ""}` : "Habilidade 1 ou mais"}. ` : ""}${a.alvo} ${a.teste.passou ? "percebeu o ataque" : "não percebeu o ataque"}.` : "";
  function desenharDefesa(a) {
    $("combate-titulo").textContent = `Defesa de ${a.alvo}`;
    personagens.porFoto(defender.querySelector("img"), a.atacante_foto);
    defender.querySelector(".agressor p").textContent = `${a.atacante} atacou${a.fa_critico ? ". Acerto crítico!" : ""}${a.fa_conta ? "\n" + a.fa_conta : ""}`;
    defender.querySelector(".fa b").textContent = a.fa;
    $("defender-teste").hidden = !a.teste; $("defender-teste").textContent = `${testou(a)} Defenda ou esquive.`;
    $("combate-esquiva").textContent = a.precisa
      ? `Esquiva se tirar ${a.precisa === 1 ? "1" : a.precisa === 2 ? "1 ou 2" : `de 1 a ${a.precisa}`} no d6. Se falhar, perde ${Math.max(0, a.fa)} de Vida.`
      : "Para esquivar, as duas fichas precisam ter um número em Hab.";
    defender.querySelector("[value=esquiva]").disabled = !a.precisa;
  }
  function lado(titulo, numero, conta) {
    const d = document.createElement("div"), t = document.createElement("small"), n = document.createElement("b"), c = document.createElement("small");
    t.textContent = titulo; n.textContent = numero; c.textContent = conta || "";
    d.append(t, n, c);
    return d;
  }
  function desenharResultado(a) {
    const [critico, conta, dano, nota, vida, desfazer] = $("combate-resultado").children, contra = document.createElement("span");
    const esperando = a.estado === "esperando", esquiva = a.forma === "esquiva", p = ficha(a.alvo_id);
    $("combate-titulo").textContent = esperando ? "Ataque feito" : a.estado === "desfeito" ? "Ataque desfeito" : "Resultado";
    contra.className = "suave"; contra.textContent = "contra";
    conta.replaceChildren(lado(`FA de ${a.atacante}`, a.fa, a.fa_conta),
      ...(a.fd == null ? [] : [contra, esquiva ? lado(`Esquiva de ${a.alvo}`, a.fd, `precisava tirar ${a.precisa === 1 ? "1" : `de 1 a ${a.precisa}`}`) : lado(`FD de ${a.alvo}`, a.fd, a.fd_conta)]));
    conta.style.gridTemplateColumns = a.fd == null ? "1fr" : "";
    critico.textContent = [a.fa_critico && `Acerto crítico de ${a.atacante}!`, a.fd_critico && `Defesa crítica de ${a.alvo}!`].filter(Boolean).join("\n");
    if (a.imune) conta.replaceChildren();
    const perde = `${a.alvo} perde ${a.dano} de Vida`;
    dano.className = "dano" + (a.estado === "resolvido" && a.dano ? " perdeu" : "");
    dano.textContent = a.estado === "desfeito" ? "O mestre desfez este ataque." : esperando ? `Esperando ${a.alvo} se defender.`
      : a.imune ? `O ataque não funcionou: ${a.alvo} está invulnerável (${a.imune})` : NOME[a.forma] ? `${a.forma === "surpresa" ? "Ataque surpresa" : "Ataque de oportunidade"}, sem defesa: ${perde}` : a.forma === "congelado" ? `O gelo quebrou, sem defesa: ${perde}` : esquiva ? a.dano ? `Não esquivou: ${perde}` : `${a.alvo} esquivou` : a.dano ? `${a.fa} − ${a.fd} = ${perde}` : `${a.alvo} não perde Vida`;
    const semVida = p && p.dados.pv == null;
    nota.textContent = a.estado !== "resolvido" || a.pv_tirado == null || a.pv_tirado === a.dano ? ""
      : semVida ? "A Vida não está preenchida na ficha, então nada foi descontado." : `Só tinha ${a.pv_tirado} de Vida. Parou em 0.`;
    if (a.derrubou && a.estado === "resolvido") nota.textContent = [nota.textContent, `${a.alvo} caiu no chão.`].filter(Boolean).join(" ");
    if (a.mal && a.estado === "resolvido") nota.textContent = [nota.textContent, `${a.mal.saiu ? `Teste de Resistência: tirou ${a.mal.saiu}, precisava de ${a.mal.precisa ? `1${a.mal.precisa > 1 ? ` a ${a.mal.precisa}` : ""}` : "Resistência 1 ou mais"}. ` : ""}${a.alvo} ${a.mal.pegou ? `está ${MAL[a.mal.tipo][0]}${a.mal.tipo === "gelo" ? ` por ${a.mal.turnos} ${a.mal.turnos > 1 ? "turnos" : "turno"} (1d6)` : ""}` : `resistiu a ${MAL[a.mal.tipo][2]}`}.`].filter(Boolean).join(" ");
    if (a.teste && a.estado !== "desfeito") nota.textContent = [testou(a), nota.textContent].filter(Boolean).join("\n");
    vida.hidden = !p || semVida || esperando;
    if (p) personagens.porBarra(vida, p.dados, "pv", "Vida");
    desfazer.hidden = !manda() || a.estado === "desfeito" || (!esperando && !a.pv_tirado && !a.pm);
    const volta = [a.pv_tirado && `${a.pv_tirado} de Vida`, a.pm && `${a.pm} de Mana`].filter(Boolean).join(" e ");
    desfazer.textContent = (esperando ? "Cancelar ataque" : "Desfazer") + (volta ? `: devolver ${volta}` : "");
  }
  function desenhar() {
    const a = typeof vista === "number" && ataques.find(x => x.id === vista), defesa = !!a && esperaDefesa(a);
    if (typeof vista === "number" && !a) { janela.close(); return; } // a ficha foi apagada
    iniciar.hidden = $("combate-turnos").hidden = true; $("combate-morrendo").replaceChildren();
    suporte.hidden = !SUPORTE[vista]; trocar.hidden = vista !== "trocar"; $("combate-grupos").hidden = vista !== "grupos"; liberar.hidden = vista !== "liberar";
    atacar.hidden = vista !== "atacar"; defender.hidden = !defesa; $("combate-resultado").hidden = !a || defesa;
    if (vista === "turnos") desenharTurnos(); else if (vista === "grupos") desenharGrupos(); else if (vista === "liberar") desenharLiberar(); else if (!suporte.hidden) desenharSuporte(); else if (!trocar.hidden) $("combate-titulo").textContent = "Trocar"; else if (!a) desenharAtacar(); else if (defesa) desenharDefesa(a); else desenharResultado(a);
  }

  // ---------- Ações ----------
  // Fecha para ver o dado rolar em cima do mapa e depois mostra o que aconteceu.
  async function depois(numero) {
    const id = idSala, ks = chaves();
    for (const k of ks) vistos.add(k); // não reabre o turno que acabou de ser usado enquanto o dado rola
    // Espera o aviso de fechado: em celular lento ele chegava depois do delete lá embaixo, e a ordem de turnos abria no lugar do resultado.
    if (janela.open) { const fechou = new Promise(r => janela.addEventListener("close", r, { once: true })); janela.close(); await fechou; }
    avisarSala();
    await buscarRolagens(id);
    await Promise.all([personagens.buscar(id), mapa.buscar(id), acoes.buscar(id), chat.buscar(id)]);
    mostrarDepois = numero;
    for (const k of ks) vistos.delete(k);
    await buscar(id);
  }
  async function agir(funcao, dados) { await pedir(sb.rpc(funcao, dados)); await depois(null); }
  for (const b of iniciar.querySelectorAll("[data-maior]")) b.onclick = () => { maior = b.dataset.maior === "1"; desenharInicio(); };
  aoEnviar("form-iniciar", c => agir("comecar_combate", { p_sala: sala.id, p_personagens: [...participantes || []], p_lados: +c.lados.value, p_maior: maior }));
  $("atacar-avulso").onclick = () => abrir("atacar");
  suporte.elements.ref.onchange = desenharSuporte;
  aoEnviar("form-suporte", c => {
    if (vista !== "transferir") return agir("usar_na_peca", { p_personagem: agindo(), p_origem: vista, p_ref: c.ref.value, p_peca: ajudado });
    if (!ajudado) throw "SEM_DESTINO";
    return agir("oferecer_item", { p_de: agindo(), p_ref: c.ref.value, p_qtd: c.quantos.valueAsNumber, p_peca: ajudado });
  });
  aoEnviar("form-trocar", c => agir("trocar_equipamento", { p_personagem: agindo(), p_equipar: { arma: c.arma.value, escudo: c.escudo.value, armadura: c.armadura.value } }));
  for (const b of atacar.querySelectorAll("[data-tipo]")) b.onclick = () => { tipo = b.dataset.tipo; $("atacar-habilidades").replaceChildren(); preencherAtaque(); desenharAtacar(); };
  for (const b of atacar.querySelectorAll("[data-modo]")) b.onclick = () => { modo = b.dataset.modo; preencherSoma(); desenharAtacar(); };
  aoEnviar("form-atacar", async c => {
    if (!atacante) throw "SEM_ATACANTE";
    const so = unico();
    if (!alvo && !so) throw "ALVO_INVALIDO";
    const p = ficha(atacante), normal = tipo === "normal", e = normal ? escolhido(c.arma, p, "arma") : magiaEscolhida();
    if (!normal && !e) throw "ITEM_INVALIDO";
    if (normal) { if (!semArma(p.id)) { lembrar(p, [["arma", c.arma]]); if (!e) guardarArma(atacar); } }
    await depois(await pedir(sb.rpc("atacar", { p_atacante: atacante, p_peca_alvo: so ? null : alvo, p_magia: normal ? null : ref(e), ...valores(c), p_rotulo: e ? e.nome : "Arma", p_equipar: normal ? { arma: c.arma.value } : {}, ...especial && { p_liberado: true } })));
  });
  defender.addEventListener("submit", ev => {
    ev.preventDefault();
    const forma = ev.submitter ? ev.submitter.value : "fd", numero = vista;
    const p = ficha((ataques.find(a => a.id === vista) || {}).alvo_id), f = defender.elements;
    if (p) lembrar(p, [["escudo", f.escudo], ["armadura", f.armadura]]);
    if (!f.escudo.value && !f.armadura.value) guardarArma(defender);
    executar(ev.submitter || defender.querySelector("[value=fd]"), async () => {
      await pedir(sb.rpc("defender", { p_ataque: numero, p_forma: forma, ...valores(f), p_equipar: { escudo: f.escudo.value, armadura: f.armadura.value } }));
      await depois(numero);
    });
  });
  $("combate-desfazer").onclick = ev => executar(ev.currentTarget, async () => {
    const id = idSala;
    await pedir(sb.rpc("desfazer_ataque", { p_ataque: vista }));
    avisarSala();
    await personagens.buscar(id);
    await buscar(id);
  });
  async function garantirFicha() {
    if (mestre() || personagens.lista().some(p => p.jogador_id === eu.id)) return;
    await pedir(sb.rpc("criar_personagem", { p_sala: sala.id, p_jogador: eu.id }));
    await personagens.buscar(sala.id);
  }
  for (const e of ENTRADAS) $(e).onclick = ev => executar(ev.currentTarget, async () => {
    if (supervisando && !turno) throw "SEM_COMBATE";
    await Promise.all([garantirFicha(), mapa.buscarPecas()]);
    abrir(turno || mestre() ? "turnos" : "atacar");
  });

  return {
    buscar, bloqueio, quemMorre, garantirFicha, caida, situacao: n => (MORTE[n] || ["fora", ""]).join(". "), participa: id => !!combatente(id),
    // Aberto pelo toque em uma peça: já vem com quem age e, se houver, com quem recebe.
    comecar(qual, personagem, peca) { agente = personagem; alvo = ajudado = peca; abrir(qual); },
    entrar(id) { idSala = id; primeira = true; },
    sair() {
      idSala = null; sofrer({}); if (caixa.open) caixa.close(); if (convite.open) convite.close(); if (premio.open) premio.close(); premiados = [];
      if (janela.open) janela.close();
      ataques = []; fichas = {}; vistos.clear(); vista = turno = recebido = agente = atacante = alvo = mostrarDepois = participantes = null;
    }
  };
}
