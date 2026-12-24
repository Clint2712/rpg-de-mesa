// Combate: ataque com FA, defesa com FD ou esquiva, e desconto automático de Vida e Mana.
// O servidor sorteia, faz a conta e esconde os números que a pessoa não pode ver.
// Usa sb, sala, eu, personagens, mapa e as funções de apoio do index.html.
function iniciarCombate() {
  const janela = $("combate"), atacar = $("form-atacar"), defender = $("form-defender");
  let idSala = null, ataques = [], fichas = {}, primeira = true, pedido = 0;
  let vista = null;               // "atacar" ou o número do ataque que está na tela
  let mostrarDepois = null;       // o ataque que acabei de fazer, para voltar à tela quando o dado parar
  const vistos = new Set();       // o que já foi mostrado, por ataque e estado
  const armas = new Map();        // o que cada personagem usou por último no ataque e na defesa, para não digitar de novo
  let atacante = null, alvo = null, modo = "for";
  const mestre = () => !!sala && sala.mestre_id === eu.id;
  const ficha = id => personagens.lista().find(p => p.id === id);
  const chave = a => `${a.id} ${a.estado}`;
  const esperaDefesa = a => a.estado === "esperando" && a.defendo;

  // ---------- Buscar ----------
  async function buscar(id) {
    if (idSala !== id) return;
    const meu = ++pedido;
    const novo = await pedir(sb.rpc("ver_combate", { p_sala: id }));
    await filaRolagens; // o resultado só aparece depois que o dado para
    if (idSala !== id || pedido !== meu) return;
    ({ ataques, fichas } = novo);
    if (primeira) for (const a of ataques) if (a.estado !== "esperando") vistos.add(chave(a));
    primeira = false;
    const n = ataques.filter(esperaDefesa).length, aviso = $("mapa-abrir-combate").querySelector(".novas");
    aviso.textContent = n; aviso.hidden = !n;
    if (typeof vista === "number") desenhar();
    else if (vista === "atacar") desenharPendentes();
    else if (ataques.some(a => a.id === mostrarDepois)) abrir(mostrarDepois);
    else proximo();
    mostrarDepois = null;
  }
  // Mostra sozinho o ataque que espera a minha defesa ou o resultado que acabou de sair.
  function proximo() {
    const a = ataques.find(x => !vistos.has(chave(x)) && esperaDefesa(x)) || ataques.find(x => !vistos.has(chave(x)) && x.estado === "resolvido");
    if (a) abrir(a.id);
  }
  function abrir(qual) {
    const outra = vista !== qual;
    vista = qual;
    if (outra) preencher();
    desenhar();
    if (!janela.open) janela.showModal();
    if (outra) janela.scrollTop = 0;
  }
  janela.addEventListener("close", () => {
    const a = ataques.find(x => x.id === vista);
    if (a) vistos.add(chave(a));
    vista = null;
    avisar(null);
    if (idSala) proximo();
  });

  // ---------- Formulários ----------
  for (const f of [atacar, defender]) f.elements.lados.append(...[4, 6, 8, 10, 12, 20, 100].map(l => new Option("d" + l, l, l === 6, l === 6)));
  const atributos = (p, ...nomes) => nomes.filter(([c]) => p && p.dados[c]).map(([c, nome]) => `${nome} ${p.dados[c]}`).join(" + ");
  function preencherSoma() {
    atacar.elements.somar.value = atributos(ficha(atacante), modo === "for" ? ["for", "For"] : ["pdf", "PdF"], ["hab", "Hab"]);
    textoMana(atacar, ficha(atacante));
  }
  const ARMA = ["qtd", "lados", "fixo"], chaveArma = f => `${f.id} ${f === atacar ? atacante : (ataques.find(a => a.id === vista) || {}).alvo_id}`;
  function guardarArma(f) { armas.set(chaveArma(f), ARMA.map(c => f.elements[c].value)); }
  function preencherArma(f) {
    const v = armas.get(chaveArma(f)) || [0, 6, 0];
    ARMA.forEach((c, i) => { f.elements[c].value = v[i]; });
  }
  function textoMana(f, p) { f.querySelector(".gastar").textContent = `Gastar Mana (tem ${p && p.dados.pm != null ? p.dados.pm : 0})`; }
  function preencher() {
    avisar(null);
    if (vista === "atacar") {
      const eus = atacantes();
      if (!eus.some(x => x.id === atacante)) atacante = eus.length === 1 ? eus[0].id : null;
      if (!alvos().some(p => p.id === alvo)) alvo = null;
      atacar.elements.pm.value = 0;
      preencherSoma(); preencherArma(atacar);
      return;
    }
    const a = ataques.find(x => x.id === vista);
    if (!a || !esperaDefesa(a)) return;
    const p = ficha(a.alvo_id);
    defender.reset();
    defender.elements.somar.value = atributos(p, ["arm", "Arm"], ["hab", "Hab"]);
    textoMana(defender, p); preencherArma(defender);
  }
  const valores = f => ({ p_somar: somar(f.somar.value), p_texto: f.somar.value, p_quantidade: f.qtd.valueAsNumber || 0, p_lados: +f.lados.value, p_fixo: f.fixo.valueAsNumber || 0, p_pm: f.pm.valueAsNumber || 0 });

  // O mestre ataca com os NPCs que estão no mapa; o jogador, com o próprio personagem.
  function atacantes() {
    if (!mestre()) return personagens.lista().filter(p => p.jogador_id === eu.id).map(p => ({ id: p.id }));
    const npcs = new Map(mapa.pecas().filter(p => p.personagem && !p.jogador).map(p => [p.personagem, p]));
    return [...npcs].map(([id, p]) => ({ id, nome: p.nome, foto: p.foto, inimigo: true }));
  }
  function alvos() {
    return mapa.pecas().filter(p => mestre() ? p.personagem && p.personagem !== atacante : !p.minha && (p.jogador || p.nome !== "Grupo"));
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
    $("combate-titulo").textContent = "Atacar";
    desenharPendentes();
    const quem = atacantes(), lista = alvos();
    $("combate-quem").hidden = !mestre();
    $("combate-atacantes").replaceChildren(...quem.length ? quem.map(x => escolha(x, x.id === atacante, () => {
      atacante = x.id;
      if (!alvos().some(p => p.id === alvo)) alvo = null;
      preencherSoma(); preencherArma(atacar); desenharAtacar();
    })) : ["Coloque um NPC no mapa para atacar com ele."]);
    $("combate-alvos").replaceChildren(...lista.length ? lista.map(p => escolha({ nome: p.nome, foto: p.foto, inimigo: !p.jogador }, p.id === alvo, () => { alvo = p.id; avisar(null); desenharAtacar(); }))
      : ["Ninguém à vista no mapa."]);
    for (const b of atacar.querySelectorAll("[data-modo]")) {
      b.className = b.dataset.modo === modo ? "" : "leve";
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
  function desenharDefesa(a) {
    $("combate-titulo").textContent = `Defesa de ${a.alvo}`;
    personagens.porFoto(defender.querySelector("img"), a.atacante_foto);
    defender.querySelector(".agressor p").textContent = `${a.atacante} atacou${a.fa_critico ? ". Acerto crítico!" : ""}${a.fa_conta ? "\n" + a.fa_conta : ""}`;
    defender.querySelector(".fa b").textContent = a.fa;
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
    const perde = `${a.alvo} perde ${a.dano} de Vida`;
    dano.className = "dano" + (a.estado === "resolvido" && a.dano ? " perdeu" : "");
    dano.textContent = a.estado === "desfeito" ? "O mestre desfez este ataque." : esperando ? `Esperando ${a.alvo} se defender.`
      : esquiva ? a.dano ? `Não esquivou: ${perde}` : `${a.alvo} esquivou` : a.dano ? `${a.fa} − ${a.fd} = ${perde}` : `${a.alvo} não perde Vida`;
    const semVida = p && p.dados.pv == null;
    nota.textContent = a.estado !== "resolvido" || a.pv_tirado == null || a.pv_tirado === a.dano ? ""
      : semVida ? "A Vida não está preenchida na ficha, então nada foi descontado." : `Só tinha ${a.pv_tirado} de Vida. Parou em 0.`;
    vida.hidden = !p || semVida || esperando;
    if (p) personagens.porBarra(vida, p.dados, "pv", "Vida");
    desfazer.hidden = !mestre() || a.estado === "desfeito" || (!esperando && !a.pv_tirado && !a.pm);
    const volta = [a.pv_tirado && `${a.pv_tirado} de Vida`, a.pm && `${a.pm} de Mana`].filter(Boolean).join(" e ");
    desfazer.textContent = (esperando ? "Cancelar ataque" : "Desfazer") + (volta ? `: devolver ${volta}` : "");
  }
  function desenhar() {
    const a = typeof vista === "number" && ataques.find(x => x.id === vista), defesa = !!a && esperaDefesa(a);
    if (vista !== "atacar" && !a) { janela.close(); return; } // a ficha foi apagada
    atacar.hidden = vista !== "atacar"; defender.hidden = !defesa; $("combate-resultado").hidden = !a || defesa;
    if (!a) desenharAtacar(); else if (defesa) desenharDefesa(a); else desenharResultado(a);
  }

  // ---------- Ações ----------
  // Fecha para ver o dado rolar em cima do mapa e depois mostra o que aconteceu.
  async function depois(numero) {
    const id = idSala;
    janela.close();
    avisarSala();
    await buscarRolagens(id);
    await personagens.buscar(id);
    mostrarDepois = numero;
    await buscar(id);
  }
  for (const b of atacar.querySelectorAll("[data-modo]")) b.onclick = () => { modo = b.dataset.modo; preencherSoma(); desenharAtacar(); };
  aoEnviar("form-atacar", async c => {
    if (!atacante) throw "SEM_ATACANTE";
    if (!alvo) throw "ALVO_INVALIDO";
    guardarArma(atacar);
    await depois(await pedir(sb.rpc("atacar", { p_atacante: atacante, p_peca_alvo: alvo, ...valores(c) })));
  });
  defender.addEventListener("submit", ev => {
    ev.preventDefault();
    const forma = ev.submitter ? ev.submitter.value : "fd", numero = vista;
    guardarArma(defender);
    executar(ev.submitter || defender.querySelector("[value=fd]"), async () => {
      await pedir(sb.rpc("defender", { p_ataque: numero, p_forma: forma, ...valores(defender.elements) }));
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
  $("mapa-abrir-combate").onclick = ev => executar(ev.currentTarget, async () => {
    if (!mestre() && !atacantes().length) {
      await pedir(sb.rpc("criar_personagem", { p_sala: sala.id, p_jogador: eu.id }));
      await personagens.buscar(sala.id);
    }
    abrir("atacar");
  });

  return {
    buscar,
    entrar(id) { idSala = id; primeira = true; },
    sair() {
      idSala = null;
      if (janela.open) janela.close();
      ataques = []; fichas = {}; vistos.clear(); vista = atacante = alvo = mostrarDepois = null;
    }
  };
}
