// Mapa da sala: imagem, grade, peças, riscos, régua e névoa.
// Usa sb, sala, eu, personagens e as funções de apoio do index.html.
function iniciarMapa() {
  const CORES = [["#ff4d3d", "Vermelho"], ["#ffd23f", "Amarelo"], ["#2f8cff", "Azul"], ["#14110d", "Preto"]];
  const area = $("mapa-area"), cena = $("mapa-cena"), desenho = $("mapa-desenho"), caixaPecas = $("mapa-pecas");
  let idSala = null, m = null, escolhido = null; // escolhido: mapa que o mestre abriu sem mostrar
  let ferramenta = "mover", selecionada = null, cor = 0, cobrindo = false;
  let versao = 0, imagemDe = null, visao = { x: 0, y: 0, l: 0 }; // l: largura da imagem na tela
  let traco = null, medida = null, casas = null;
  const dedos = new Map();
  let gesto = null;
  let combinada = null, espera = null, quadro = 0; // combinada: parte do mapa que o mestre mostra a todos
  const mestre = comoMestre; // quem supervisiona vê o mesmo, sem os botões que mudam algo
  const aberto = () => $("mapa").open;
  const naTela = el => el.getBoundingClientRect();

  // ---------- Buscar ----------
  // Com o mapa fechado, o combate aberto pela mesa ou pelo chat ainda precisa saber quem está nele.
  let fora = null;
  async function buscarFora(id) {
    const novo = await pedir(sb.rpc("ver_mapa", { p_sala: id, p_mapa: mestre() ? escolhido : null, p_marca: fora && fora.marca }));
    if (idSala !== id || aberto()) return;
    if (!novo && mestre() && escolhido) { escolhido = null; return buscarFora(id); }
    if (novo && fora && novo.marca === fora.marca) return;
    if (supervisando && novo) for (const p of novo.pecas) p.minha = false;
    fora = novo;
  }
  async function buscar(id) {
    if (idSala !== id) return;
    if (!aberto()) return $("combate").open ? buscarFora(id) : undefined;
    const antes = versao, pedido = mestre() ? escolhido : null;
    const novo = await pedir(sb.rpc("ver_mapa", { p_sala: id, p_mapa: pedido, p_marca: m && m.marca }));
    if (idSala !== id || versao !== antes) return; // mexeu no mapa enquanto a busca vinha
    if (supervisando && novo && novo.pecas) { for (const p of novo.pecas) p.minha = false; for (const r of novo.riscos) r.meu = false; }
    if (!novo && pedido) { escolhido = null; return buscar(id); } // o mapa aberto foi apagado
    if (novo && m && novo.marca === m.marca) return;
    const outro = !novo || !m || novo.id !== m.id;
    const outraGrade = !outro && ["colunas", "dx", "dy"].some(c => novo[c] !== m[c]);
    m = novo;
    if (outro || outraGrade) { selecionada = medida = null; largar(); }
    if (m && !m.pecas.some(p => p.id === selecionada)) selecionada = null;
    if (m && outro) enquadrar();
    desenhar();
  }
  // Aplica já na tela, manda ao servidor e avisa os outros.
  async function mudar(funcao, dados, aplicar) {
    versao++;
    if (aplicar) { aplicar(); m.marca = null; desenhar(); }
    avisar(null);
    try { await pedir(sb.rpc(funcao, dados)); avisarSala(); }
    catch (e) { if (m) m.marca = null; avisar(e); }
    versao++;
    await buscar(idSala);
  }
  async function carregarImagem() {
    if (!m || imagemDe === m.id) return;
    const id = imagemDe = m.id, img = $("mapa-imagem");
    img.removeAttribute("src");
    try {
      const fonte = await pedir(sb.rpc("imagem_do_mapa", { p_mapa: id }));
      if (imagemDe !== id) return;
      img.onerror = () => { if (imagemDe === id) avisar("A imagem deste mapa não abriu. Se ela veio de um link, o link pode ter saído do ar."); };
      img.src = fonte;
    } catch (e) { if (imagemDe === id) imagemDe = null; avisar(e); }
  }

  // ---------- Medidas ----------
  const casa = () => visao.l / m.colunas; // lado do quadrado na tela
  const alto = () => m.altura / m.largura;
  function menorLargura() { const r = naTela(area); return Math.min(r.width - 56, r.height / alto()); }
  function enquadrar() {
    if (!mestre() || (combinada && combinada.mapa === m.id)) { cancelAnimationFrame(quadro); visao = visaoDoMestre(); return; }
    const r = naTela(area), cabe = menorLargura();
    visao.l = m.tipo === "mundo" ? cabe : Math.max(cabe, Math.min(m.colunas * 56, r.height / alto()));
    visao.x = visao.l <= r.width - 56 ? 52 + (r.width - 56 - visao.l) / 2 : (r.width - visao.l) / 2;
    visao.y = (r.height - visao.l * alto()) / 2;
    limitar();
  }
  // Nunca deixa o mapa sair da tela.
  // Sobra folga embaixo para alcançar o que a faixa de ações cobre.
  function limitar() {
    const r = naTela(area), eixo = (v, tela, mapa, antes, depois) => {
      const cabe = mapa <= tela - antes;
      return Math.max(Math.min(0, tela - mapa) - depois, Math.min(cabe ? tela - mapa : antes + 80, v));
    };
    visao.x = eixo(visao.x, r.width, visao.l, 52, visao.l <= r.width - 52 ? 0 : 80);
    visao.y = eixo(visao.y, r.height, visao.l * alto(), 0, 120);
  }
  function aproximar(fator, cx, cy) {
    const l = Math.max(menorLargura() * .9, Math.min(m.colunas * 130, visao.l * fator)), f = l / visao.l;
    visao.x = cx - (cx - visao.x) * f; visao.y = cy - (cy - visao.y) * f; visao.l = l;
  }
  // ---------- O zoom do mestre vale para todos ----------
  // O mestre manda a parte do mapa que está vendo, em frações da imagem; cada tela mostra essa parte inteira.
  function compartilhar() {
    if (espera || supervisando || !mestre() || !aberto() || !m || !m.mostrado) return;
    const r = naTela(area), fracao = v => Math.round(Math.max(0, Math.min(1, v)) * 10000) / 10000, h = visao.l * alto();
    const nova = { mapa: m.id, x: fracao((52 - visao.x) / visao.l), y: fracao(-visao.y / h), ateX: fracao((r.width - visao.x) / visao.l), ateY: fracao((r.height - visao.y) / h) };
    if (JSON.stringify(nova) === JSON.stringify(combinada)) return;
    combinada = nova;
    enviarVisao();
    espera = setTimeout(() => { espera = null; compartilhar(); }, 150);
  }
  function enviarVisao() { if (canal && combinada) canal.send({ type: "broadcast", event: "visao", payload: combinada }); }
  function pedirVisao() { if (canal && !mestre() && aberto()) canal.send({ type: "broadcast", event: "pedir-visao", payload: {} }); }
  function visaoDoMestre() {
    const v = combinada && combinada.mapa === m.id ? combinada : { x: 0, y: 0, ateX: 1, ateY: 1 }; // sem o mestre, o mapa inteiro
    const r = naTela(area), livre = r.width - 52, antes = visao;
    const l = Math.min(livre / Math.max(.01, v.ateX - v.x), r.height / (Math.max(.01, v.ateY - v.y) * alto()));
    visao = { l, x: 52 + livre / 2 - (v.x + v.ateX) / 2 * l, y: r.height / 2 - (v.y + v.ateY) / 2 * l * alto() };
    limitar();
    const alvo = visao;
    visao = antes;
    return alvo;
  }
  function receberVisao(v) {
    if (mestre()) return;
    combinada = v;
    if (!m || !aberto() || v.mapa !== m.id) return;
    cancelAnimationFrame(quadro);
    const de = visao, alvo = visaoDoMestre(), inicio = performance.now();
    const passo = agora => {
      const t = Math.max(0, Math.min(1, (agora - inicio) / 180)), entre = c => de[c] + (alvo[c] - de[c]) * t;
      if (!m || !aberto()) return;
      visao = { x: entre("x"), y: entre("y"), l: entre("l") };
      posicionar();
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }
  const noMapa = p => ({ x: (p.x - visao.x) / casa() + m.dx, y: (p.y - visao.y) / casa() + m.dy }); // em quadrados
  const dentro = c => c.x >= m.dx && c.y >= m.dy && c.x <= m.colunas + m.dx && c.y <= m.colunas * alto() + m.dy;

  // ---------- Desenhar ----------
  function posicionar() {
    cena.style.transform = `translate(${visao.x}px, ${visao.y}px)`;
    cena.style.width = visao.l + "px"; cena.style.height = visao.l * alto() + "px";
    cena.style.setProperty("--casa", casa() + "px");
    if (medida) desenharMedida();
    compartilhar();
  }
  function desenhar() {
    if (!sala || !aberto()) return;
    const souMestre = mestre();
    $("mapa-vazio").hidden = !!m;
    $("mapa-vazio-texto").textContent = souMestre ? supervisando ? "Nenhum mapa na tela dos jogadores." : "Nenhum mapa aberto. Adicione ou escolha um." : "O mestre ainda não mostrou nenhum mapa.";
    $("mapa-escolher").hidden = !souMestre;
    cena.hidden = !m;
    for (const b of document.querySelectorAll("#mapa-barra [data-ferramenta]")) {
      const f = b.dataset.ferramenta;
      b.hidden = (b.dataset.mestre !== undefined && !souMestre) || (f !== "mover" && !m) || (supervisando && (f === "desenhar" || f === "nevoa")) || (f === "regua" && !!m && m.tipo === "mundo");
      if (b.hidden && ferramenta === f) ferramenta = "mover";
      b.setAttribute("aria-pressed", String(ferramenta === f));
    }
    for (const b of document.querySelectorAll("#mapa-barra [data-so-mestre]")) b.hidden = !souMestre || (b.id === "mapa-abrir-pecas" && (!m || supervisando));
    if (m) {
      carregarImagem();
      posicionar();
      desenharFundo();
      caixaPecas.replaceChildren(...m.pecas.map(desenharPeca));
    }
    desenharTira();
  }
  function forma(tag, atributos) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    return e;
  }
  // Coordenadas do desenho: a largura da imagem vale 10000.
  function desenharFundo() {
    const q = 10000 / m.colunas, H = 10000 * alto(), partes = [];
    desenho.setAttribute("viewBox", `0 0 10000 ${H}`);
    if (m.grade) partes.push(forma("path", { class: "grade", d: linhasDaGrade(m, H) }));
    for (const r of m.riscos) partes.push(risco(r.pontos.split(",").map(Number), r.cor));
    if (traco) partes.push(risco(traco, cor));
    if (m.nevoa || casas) {
      let d = "";
      for (let y = 0; y < m.linhas; y++) for (let x = 0; x < m.cols; x++) {
        let fim = x;
        while (fim < m.cols && coberta(y * m.cols + fim)) fim++;
        if (fim > x) { d += `M${(x - m.dx) * q} ${(y - m.dy) * q}H${(fim - m.dx) * q}v${q}H${(x - m.dx) * q}z`; x = fim; }
      }
      partes.push(forma("path", { class: "nevoa" + (mestre() ? " clara" : ""), d }));
    }
    desenho.replaceChildren(...partes);
  }
  const coberta = i => casas && casas.has(i) ? cobrindo : m.nevoa[i] === "1";
  const risco = (p, c) => forma("polyline", { class: "risco", points: p.join(" "), stroke: CORES[c][0] });
  function linhasDaGrade({ colunas, dx, dy }, H) {
    const q = 10000 / colunas;
    let d = "";
    for (let x = (1 - dx) % 1 * q; x <= 10001; x += q) d += `M${x} 0V${H}`;
    for (let y = (1 - dy) % 1 * q; y <= H + 1; y += q) d += `M0 ${y}H10000`;
    return d;
  }
  function desenharPeca(p) {
    const e = document.createElement("div"), img = document.createElement("img"), nome = document.createElement("span");
    e.className = `peca${p.jogador || p.nome === "Grupo" && !p.personagem ? "" : " inimigo"}${p.oculta ? " oculta" : ""}${p.id === selecionada ? " escolhida" : ""}`;
    e.dataset.peca = p.id;
    e.style.left = `calc(var(--casa) * ${p.x + .5 - m.dx})`; e.style.top = `calc(var(--casa) * ${p.y + .5 - m.dy})`;
    img.alt = ""; img.draggable = false; personagens.porFoto(img, p.foto);
    nome.textContent = p.nome;
    e.append(img, nome);
    return e;
  }
  function desenharMedida() {
    const { de, ate } = medida, linha = $("mapa-regua"), texto = $("mapa-medida"), q = casa();
    const px = c => ({ x: (Math.floor(c.x) + .5 - m.dx) * q, y: (Math.floor(c.y) + .5 - m.dy) * q }), a = px(de), b = px(ate);
    linha.setAttribute("d", `M${a.x} ${a.y}L${b.x} ${b.y}`);
    const n = Math.max(Math.abs(Math.floor(ate.x) - Math.floor(de.x)), Math.abs(Math.floor(ate.y) - Math.floor(de.y)));
    texto.textContent = `${n} ${n === 1 ? "quadrado" : "quadrados"}`;
    texto.style.left = (a.x + b.x) / 2 + "px"; texto.style.top = (a.y + b.y) / 2 - 18 + "px";
  }
  function botaoTira(texto, classe, acao, marcado) {
    const b = criarBotao(texto, classe, texto, acao);
    if (marcado !== undefined) b.setAttribute("aria-pressed", String(marcado));
    return b;
  }
  // Faixa de baixo: o que dá para fazer agora com a ferramenta escolhida.
  function desenharTira() {
    const p = m && m.pecas.find(x => x.id === selecionada), souMestre = mestre(), botoes = [];
    let texto = "";
    $("mapa-regua-caixa").hidden = $("mapa-medida").hidden = !medida;
    if (!m) texto = "";
    else if (ferramenta === "desenhar") {
      texto = "Arraste o dedo para riscar.";
      CORES.forEach(([c, nome], i) => {
        const b = botaoTira("", "cor", async () => { cor = i; desenharTira(); }, cor === i);
        b.style.background = c; b.setAttribute("aria-label", nome); botoes.push(b);
      });
      if (m.riscos.some(r => r.meu)) botoes.push(botaoTira("Desfazer", "leve", () => mudar("apagar_riscos", { p_mapa: m.id, p_todos: false })));
      if (souMestre && m.riscos.length) botoes.push(botaoTira("Apagar tudo", "perigo", async () => {
        if (await confirmar("Apagar todos os riscos?", "Os riscos dos jogadores também somem.", "Apagar tudo")) await mudar("apagar_riscos", { p_mapa: m.id, p_todos: true });
      }));
    } else if (ferramenta === "regua") texto = "Arraste de um quadrado até outro para medir.";
    else if (ferramenta === "nevoa") {
      texto = "Passe o dedo nos quadrados.";
      for (const [nome, v] of [["Revelar", false], ["Cobrir", true]]) botoes.push(botaoTira(nome, cobrindo === v ? "" : "leve", async () => { cobrindo = v; desenharTira(); }, cobrindo === v));
      botoes.push(botaoTira("Cobrir tudo", "leve", () => mudar("cobrir_mapa", { p_mapa: m.id, p_cobrir: true })));
      if (m.nevoa) botoes.push(botaoTira("Revelar tudo", "leve", async () => {
        if (await confirmar("Revelar o mapa inteiro?", "Os jogadores passam a ver tudo o que está coberto.", "Revelar tudo")) await mudar("cobrir_mapa", { p_mapa: m.id, p_cobrir: false });
      }));
    } else if (p) {
      texto = `Toque para onde ${p.nome} vai.${p.oculta ? " Os jogadores não veem esta peça." : ""}`;
      botoes.push(botaoTira("Cancelar", "leve", async () => { selecionada = null; desenhar(); }));
    } else if (souMestre && !m.mostrado) {
      texto = supervisando ? `Os jogadores não veem "${m.nome}".` : `Só você vê "${m.nome}".`;
      if (!supervisando) botoes.push(botaoTira("Mostrar aos jogadores", "", () => mostrar(m.id)));
    }
    $("mapa-dica").textContent = texto;
    $("mapa-acoes").replaceChildren(...botoes);
    $("mapa-tira").hidden = !texto;
  }

  // ---------- Dedos e mouse ----------
  // Com contusão o mapa balança: o toque volta para o lugar que a pessoa está vendo.
  const ponto = ev => {
    const r = naTela(area), giro = getComputedStyle($("mapa-gira")).transform, meio = { x: r.width / 2, y: r.height / 2 };
    const p = new DOMPoint(ev.clientX - r.left - meio.x, ev.clientY - r.top - meio.y).matrixTransform(new DOMMatrix(giro === "none" ? "" : giro).inverse());
    return { x: p.x + meio.x, y: p.y + meio.y };
  };
  function largar() { traco = casas = gesto = null; }
  area.addEventListener("pointerdown", ev => {
    if (!m || ev.button > 0 || ev.target.closest("button, #mapa-tira, #mapa-barra")) return;
    area.setPointerCapture(ev.pointerId);
    const p = ponto(ev);
    dedos.set(ev.pointerId, p);
    if (dedos.size > 1) { // dois dedos: aproxima e arrasta, em qualquer ferramenta
      const tinha = traco || casas;
      largar();
      gesto = "pinca";
      if (tinha) desenharFundo();
      return;
    }
    gesto = { inicio: p, andou: false };
    const c = noMapa(p);
    if (ferramenta === "regua" && dentro(c)) { medida = { de: c, ate: c }; desenharTira(); desenharMedida(); }
    if (ferramenta === "desenhar") { traco = []; riscarAte(c); }
    if (ferramenta === "nevoa") { casas = new Set(); pintar(c); }
  });
  area.addEventListener("pointermove", ev => {
    const antes = dedos.get(ev.pointerId);
    if (!antes || !m) return;
    const p = ponto(ev);
    if (gesto === "pinca") {
      if (!mestre()) return; // só o mestre mexe no mapa
      const outro = [...dedos].find(([id]) => id !== ev.pointerId);
      dedos.set(ev.pointerId, p);
      if (!outro) return;
      const o = outro[1], dist = a => Math.max(20, Math.hypot(a.x - o.x, a.y - o.y));
      visao.x += (p.x - antes.x) / 2; visao.y += (p.y - antes.y) / 2;
      aproximar(dist(p) / dist(antes), (p.x + o.x) / 2, (p.y + o.y) / 2);
      limitar(); posicionar();
      return;
    }
    if (!gesto) return;
    if (!gesto.andou && Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < 8) return;
    gesto.andou = true;
    dedos.set(ev.pointerId, p);
    const c = noMapa(p);
    if (ferramenta === "mover") { if (!mestre()) return; visao.x += p.x - antes.x; visao.y += p.y - antes.y; limitar(); posicionar(); }
    else if (ferramenta === "regua" && medida && dentro(c)) { medida.ate = c; desenharMedida(); }
    else if (ferramenta === "desenhar" && traco) riscarAte(c);
    else if (ferramenta === "nevoa" && casas) { // preenche o caminho, mesmo com o dedo rápido
      const a = noMapa(antes), n = Math.ceil(Math.max(Math.abs(c.x - a.x), Math.abs(c.y - a.y)) * 2) || 1;
      for (let i = 1; i <= n; i++) pintar({ x: a.x + (c.x - a.x) * i / n, y: a.y + (c.y - a.y) * i / n });
    }
  });
  function soltar(ev) {
    if (!dedos.delete(ev.pointerId)) return;
    if (gesto === "pinca") { if (!dedos.size) gesto = null; return; }
    const g = gesto, t = traco, c = casas;
    largar();
    if (!m || !g) return;
    if (ev.type === "pointercancel") { if (t || c) desenharFundo(); return; }
    if (t) {
      const pontos = simplificar(t).join(",");
      if (t.length < 4) return desenharFundo();
      mudar("riscar", { p_mapa: m.id, p_cor: cor, p_pontos: pontos }, () => m.riscos.push({ cor, pontos, meu: true }));
    } else if (c) {
      if (c.size) mudar("cobrir_mapa", { p_mapa: m.id, p_cobrir: cobrindo, p_casas: [...c] }, () => {
        const n = Array.from({ length: m.cols * m.linhas }, (_, i) => c.has(i) ? cobrindo : m.nevoa[i] === "1");
        m.nevoa = n.some(Boolean) ? n.map(v => v ? "1" : "0").join("") : "";
      });
    } else if (ferramenta === "mover" && !g.andou) tocar(g.inicio);
  }
  area.addEventListener("pointerup", soltar);
  area.addEventListener("pointercancel", soltar);
  area.addEventListener("wheel", ev => {
    if (!m || ev.target.closest("#mapa-tira, #mapa-barra")) return;
    ev.preventDefault();
    if (!mestre()) return;
    const p = ponto(ev);
    aproximar(Math.exp(-ev.deltaY / 400), p.x, p.y); limitar(); posicionar();
  }, { passive: false });
  let tamanho = null;
  new ResizeObserver(() => { // ao girar o celular, o meio da tela continua no meio
    const r = naTela(area);
    if (m && aberto() && !mestre()) { enquadrar(); posicionar(); }
    else if (m && aberto()) { if (tamanho) { visao.x += (r.width - tamanho.width) / 2; visao.y += (r.height - tamanho.height) / 2; } limitar(); posicionar(); }
    tamanho = r;
  }).observe(area);

  function riscarAte(c) {
    const lim = (v, max) => Math.round(Math.max(0, Math.min(max, v))), q = 10000 / m.colunas;
    traco.push(lim((c.x - m.dx) * q, 10000), lim((c.y - m.dy) * q, 10000 * alto()));
    desenharFundo();
  }
  // Tira pontos quase iguais até caber no limite do servidor.
  function simplificar(t) {
    for (let folga = 15; ; folga *= 1.6) {
      const s = t.slice(0, 2);
      for (let i = 2; i < t.length; i += 2)
        if (i === t.length - 2 || Math.hypot(t[i] - s.at(-2), t[i + 1] - s.at(-1)) >= folga) s.push(t[i], t[i + 1]);
      if (s.join(",").length <= 3000) return s;
    }
  }
  function pintar(c) {
    const x = Math.floor(c.x), y = Math.floor(c.y);
    if (!dentro(c) || x >= m.cols || y >= m.linhas) return;
    const i = y * m.cols + x;
    if (casas.has(i) || (m.nevoa[i] === "1") === cobrindo) return;
    casas.add(i);
    desenharFundo();
  }
  function tocar(p) {
    const c = noMapa(p), lado = casa();
    const distancia = x => Math.hypot(x.x + .5 - c.x, x.y + .5 - c.y) * lado;
    // Com uma peça escolhida o toque é exato; sem nenhuma, vale perto, para o dedo acertar.
    const perto = m.pecas.filter(x => (x.minha || !selecionada) && distancia(x) <= (selecionada ? lado / 2 : Math.max(lado / 2, 24)))
      .sort((a, b) => distancia(a) - distancia(b))[0];
    const atual = m.pecas.find(x => x.id === selecionada);
    if (perto) { const mesma = perto.id === selecionada; selecionada = null; if (!mesma) acoes.abrir(perto.id); }
    else if (atual && dentro(c)) {
      const livre = m.tipo === "mundo", max = (v, n) => Math.max(0, Math.min(n - 1, v));
      const x = max(livre ? c.x - .5 : Math.floor(c.x), m.cols), y = max(livre ? c.y - .5 : Math.floor(c.y), m.linhas);
      selecionada = null;
      mudar("mover_peca", { p_peca: atual.id, p_x: x, p_y: y }, () => { atual.x = x; atual.y = y; });
      return;
    } else selecionada = null;
    desenhar();
  }

  // ---------- Barra ----------
  for (const b of document.querySelectorAll("#mapa-barra [data-ferramenta]")) b.onclick = () => {
    ferramenta = b.dataset.ferramenta; selecionada = medida = null; desenhar();
  };
  // A ficha, a mochila e os dados são os mesmos da sala: mudam de lugar enquanto o mapa está aberto.
  const lugares = [];
  function trazer(id, destino) { const e = $(id), marca = document.createComment(id); e.replaceWith(marca); $(destino).append(e); lugares.push([marca, e]); }
  async function abrir() {
    if (aberto()) return;
    trazer("rodape", "mapa-rodape"); trazer("painel-dados", "dados-mapa-caixa");
    ferramenta = "mover"; m = null; imagemDe = null;
    $("mapa").showModal();
    desenhar();
    pedirVisao();
    await buscar(idSala);
  }
  $("mapa").addEventListener("close", () => {
    for (const j of ["dados-mapa", "mapas", "pecas", "mapa-form", "acoes"]) if ($(j).open) $(j).close();
    for (const [marca, e] of lugares.splice(0)) marca.replaceWith(e);
    fora = m; m = selecionada = medida = null; largar(); dedos.clear();
    $("mapa-imagem").removeAttribute("src");
    if (sala) desenharBotao();
  });
  $("abrir-mapa").onclick = ev => executar(ev.currentTarget, abrir);
  $("mapa-abrir-dados").onclick = () => $("dados-mapa").showModal();
  $("mapa-abrir-mapas").onclick = $("mapa-escolher").onclick = ev => executar(ev.currentTarget, abrirMapas);
  $("mapa-abrir-pecas").onclick = ev => executar(ev.currentTarget, async () => { desenharOpcoes(); $("pecas").showModal(); });
  function desenharBotao() {
    const tem = !!sala.mapa_mostrado;
    $("texto-mapa").textContent = tem ? "Tem um mapa na mesa." : mestre() ? "Nenhum mapa na tela dos jogadores." : "O mestre ainda não mostrou nenhum mapa.";
    $("abrir-mapa").hidden = !tem && !mestre();
  }

  // ---------- Peças (mestre) ----------
  function desenharOpcoes() {
    const lista = personagens.lista(), tem = id => m.pecas.some(p => p.personagem === id);
    const opcao = (nome, detalhe, foto, jaTem, id, npc) => {
      const li = document.createElement("li"), img = document.createElement("img"), n = document.createElement("span");
      img.className = "foto"; img.alt = ""; personagens.porFoto(img, foto);
      n.className = "cresce"; n.textContent = nome;
      if (detalhe) {
        const s = document.createElement("span"); s.className = "papel"; s.textContent = detalhe;
        n.append(document.createElement("br"), s);
      }
      const b = criarBotao(jaTem ? npc ? "Colocar outro" : "No mapa" : "Colocar", jaTem ? "leve" : "", `Colocar ${nome}`, async () => {
        $("pecas").close();
        await colocar([await id()]);
      });
      b.disabled = jaTem && !npc;
      li.append(img, n);
      if (npc) li.append(criarBotao("Ficha", "leve", `Abrir a ficha de ${nome}`, () => personagens.abrir("ficha", npc)));
      li.append(b);
      return li;
    };
    const jogadores = sala.sala_jogadores.map(j => {
      const p = lista.find(x => x.jogador_id === j.jogador_id);
      return opcao((p && p.dados.nome) || j.perfis.nome, "", p && p.foto, !!p && tem(p.id),
        async () => p ? p.id : pedir(sb.rpc("criar_personagem", { p_sala: sala.id, p_jogador: j.jogador_id })));
    });
    const npcs = lista.filter(p => !p.jogador_id).map(p => opcao(p.dados.nome || "Personagem sem nome", "", p.foto, tem(p.id), async () => p.id, p.id));
    const grupo = m.tipo === "mundo" ? [opcao("Grupo", "Uma peça para todos", null, tem(null), async () => null)] : [];
    $("pecas-npcs").replaceChildren(...npcs);
    $("pecas-jogadores").replaceChildren(...grupo, ...jogadores);
    $("sem-pecas").hidden = jogadores.length > 0;
  }
  aoEnviar("form-npc", async (c, f) => {
    const nome = c.nome.value.trim();
    if (!nome) return c.nome.focus();
    const id = await pedir(sb.rpc("criar_personagem", { p_sala: sala.id }));
    await pedir(sb.rpc("salvar_personagem", { p_personagem: id, p_campos: { nome } }));
    f.reset();
    await personagens.buscar(sala.id);
    desenharOpcoes();
    $("pecas-npcs").lastElementChild.scrollIntoView({ block: "nearest" });
  });
  $("pecas-bestiario").onclick = ev => executar(ev.currentTarget, () => bestiario.abrir({
    vagas: () => 100 - m.pecas.length,
    colocar: novos => { $("pecas").close(); return colocar(novos); }
  }));
  $("ficha").addEventListener("close", () => { if (m && $("pecas").open) desenharOpcoes(); }); // nome ou foto podem ter mudado
  // Entra no quadrado livre mais perto do meio da tela.
  async function colocar(novos) {
    for (const p of novos) await colocarUm(p);
    await personagens.buscar(sala.id);
  }
  async function colocarUm(personagem) {
    const r = naTela(area), meio = noMapa({ x: r.width / 2, y: r.height / 2 });
    const cx = Math.max(0, Math.min(m.cols - 1, Math.floor(meio.x))), cy = Math.max(0, Math.min(m.linhas - 1, Math.floor(meio.y)));
    let melhor = null;
    for (let y = 0; y < m.linhas; y++) for (let x = 0; x < m.cols; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if ((!melhor || d < melhor.d) && !m.pecas.some(p => Math.round(p.x) === x && Math.round(p.y) === y)) melhor = { x, y, d };
    }
    melhor ??= { x: cx, y: cy };
    ferramenta = "mover";
    await mudar("colocar_peca", { p_mapa: m.id, p_personagem: personagem, p_x: melhor.x, p_y: melhor.y });
  }

  // ---------- Mapas (mestre) ----------
  async function mostrar(id) {
    await pedir(sb.rpc("mostrar_mapa", { p_sala: sala.id, p_mapa: id }));
    versao++;
    await telaSala(sala.id); avisarSala();
    await buscar(sala.id);
  }
  async function verMapa(id) { escolhido = id; ferramenta = "mover"; versao++; await buscar(sala.id); }
  async function listar() {
    const mapas = await pedir(sb.from("mapas").select("id, nome, tipo, largura, altura, grade, colunas, dx, dy, nevoa").eq("sala_id", sala.id).order("criado_em"));
    $("lista-mapas").replaceChildren(...mapas.map(x => {
      const mostrando = sala.mapa_mostrado === x.id, acoes = document.createElement("span");
      acoes.className = "acoes";
      acoes.append(
        criarBotao("Abrir", "leve", `Abrir ${x.nome}`, async () => { $("mapas").close(); await verMapa(x.id); }));
      if (!supervisando) acoes.append(
        criarBotao(mostrando ? "Parar de mostrar" : "Mostrar aos jogadores", mostrando ? "leve" : "", `${mostrando ? "Parar de mostrar" : "Mostrar aos jogadores"} ${x.nome}`, async () => {
          if (!mostrando) { $("mapas").close(); escolhido = x.id; }
          else if (!escolhido) escolhido = x.id; // continua aberto só para o mestre
          await mostrar(mostrando ? null : x.id);
          if (mostrando) await listar();
        }),
        criarBotao("Ajustar", "leve", `Ajustar ${x.nome}`, () => abrirForm(x)),
        criarBotao("Apagar", "perigo", `Apagar ${x.nome}`, async () => {
          if (!await confirmar(`Apagar ${x.nome}?`, "A imagem, as peças colocadas nele, os riscos e a névoa são apagados. As fichas continuam.", "Apagar mapa")) return;
          await pedir(sb.rpc("apagar_mapa", { p_mapa: x.id }));
          versao++;
          await telaSala(sala.id); avisarSala();
          await Promise.all([listar(), buscar(sala.id)]);
        }));
      return linha(x.nome, (x.tipo === "mundo" ? "Mundo" : "Batalha") + (mostrando ? ", na tela dos jogadores" : ""), acoes);
    }));
    $("sem-mapas").hidden = mapas.length > 0;
  }
  async function abrirMapas() { await listar(); $("mapas").showModal(); }

  // ---------- Novo mapa e ajuste da grade ----------
  const form = $("form-mapa").elements;
  let novo = null; // { id, imagem, largura, altura, dx, dy }
  const colunas = () => { const n = Number(form.colunas.value.replace(",", ".")); return n >= 4 && n <= 60 ? Math.round(n * 100) / 100 : null; };
  function erroMapa(texto) { $("erro-mapa").textContent = texto; $("erro-mapa").hidden = !texto; }
  function porColunas(n) { form.colunas.value = String(Math.round(Math.max(4, Math.min(60, n)) * 100) / 100).replace(".", ","); }
  async function abrirForm(x) {
    erroMapa("");
    $("form-mapa").reset();
    $("form-mapa-titulo").textContent = x ? "Ajustar mapa" : "Novo mapa";
    $("escolha-imagem").hidden = $("escolha-tipo").hidden = !!x;
    novo = x ? { id: x.id, imagem: await pedir(sb.rpc("imagem_do_mapa", { p_mapa: x.id })), largura: x.largura, altura: x.altura, dx: x.dx, dy: x.dy, nevoa: !!x.nevoa } : { dx: 0, dy: 0 };
    if (x) { form.nome.value = x.nome; form.tipo.value = x.tipo; form.grade.checked = x.grade; porColunas(x.colunas); }
    desenharForm();
    $("mapa-form").showModal(); $("mapa-form").scrollTop = 0;
  }
  function desenharForm() {
    const batalha = form.tipo.value === "batalha", n = colunas();
    $("previa").hidden = !novo.imagem;
    $("ajuste-grade").hidden = !batalha || !novo.imagem;
    if (!novo.imagem) return;
    if ($("previa-imagem").getAttribute("src") !== novo.imagem) $("previa-imagem").src = novo.imagem;
    $("previa").style.aspectRatio = `${novo.largura} / ${novo.altura}`;
    $("previa").classList.toggle("arrasta", batalha);
    const H = 10000 * novo.altura / novo.largura;
    $("previa-grade").setAttribute("viewBox", `0 0 10000 ${H}`);
    $("previa-grade").replaceChildren(...batalha && n ? [forma("path", { class: "grade forte", d: linhasDaGrade({ colunas: n, dx: novo.dx, dy: novo.dy }, H) })] : []);
  }
  $("form-mapa").addEventListener("input", desenharForm);
  for (const b of document.querySelectorAll("[data-colunas]")) b.onclick = () => { porColunas((colunas() || 20) + Number(b.dataset.colunas)); desenharForm(); };
  let arrasto = null;
  $("previa").addEventListener("pointerdown", ev => {
    if (form.tipo.value !== "batalha" || !colunas()) return;
    $("previa").setPointerCapture(ev.pointerId);
    arrasto = { x: ev.clientX, y: ev.clientY, dx: novo.dx, dy: novo.dy };
  });
  $("previa").addEventListener("pointermove", ev => {
    if (!arrasto) return;
    const lado = naTela($("previa")).width / colunas(), volta = v => Math.floor(((v % 1) + 1) % 1 * 100) / 100;
    novo.dx = volta(arrasto.dx - (ev.clientX - arrasto.x) / lado); novo.dy = volta(arrasto.dy - (ev.clientY - arrasto.y) / lado);
    desenharForm();
  });
  for (const t of ["pointerup", "pointercancel"]) $("previa").addEventListener(t, () => { arrasto = null; });
  async function usarImagem(preparar) {
    erroMapa("");
    $("mapa-form").inert = true; $("abrindo-mapa").hidden = false;
    try { Object.assign(novo, await preparar()); desenharForm(); }
    catch (e) { erroMapa(typeof e === "string" ? e : "A imagem não abriu. Tente de novo."); }
    finally { $("mapa-form").inert = false; $("abrindo-mapa").hidden = true; }
  }
  const medir = async imagem => { const i = await personagens.abrirLink(imagem); return { imagem, largura: i.naturalWidth, altura: i.naturalHeight }; };
  $("arquivo-mapa").onchange = ev => {
    const arquivo = ev.target.files[0];
    ev.target.value = "";
    if (arquivo) usarImagem(async () => medir(await personagens.reduzir(arquivo, 2400, 1600000)));
  };
  $("usar-link-mapa").onclick = () => usarImagem(() => medir(form.link.value.trim()));
  aoEnviar("form-mapa", async () => {
    erroMapa("");
    const batalha = form.tipo.value === "batalha", nome = form.nome.value.trim(), n = batalha ? colunas() : 12;
    if (!nome) return erroMapa("Escreva o nome do mapa.");
    if (!novo.imagem) return erroMapa("Escolha a imagem do mapa.");
    if (!n) return erroMapa("A largura precisa ter de 4 a 60 quadrados.");
    if (novo.altura > novo.largura * 4 || novo.largura > 20000 || novo.altura > 20000) return erroMapa("Essa imagem é comprida ou grande demais. Tente outra.");
    if (novo.id && novo.nevoa && !await confirmar("Salvar o ajuste?", "Se você mudou a grade, este mapa volta todo coberto pela névoa, e você revela de novo.", "Salvar")) return;
    const dados = { p_nome: nome, p_colunas: n, p_dx: batalha ? novo.dx : 0, p_dy: batalha ? novo.dy : 0, p_grade: batalha && form.grade.checked };
    try {
      if (novo.id) { await pedir(sb.rpc("ajustar_mapa", { p_mapa: novo.id, ...dados })); avisarSala(); }
      else escolhido = await pedir(sb.rpc("criar_mapa", { p_sala: sala.id, p_tipo: form.tipo.value, p_imagem: novo.imagem, p_largura: novo.largura, p_altura: novo.altura, ...dados }));
    } catch { return erroMapa("O mapa não foi salvo. Verifique a internet e tente de novo."); }
    versao++;
    $("mapa-form").close();
    if (novo.id) await listar(); else $("mapas").close();
    await buscar(sala.id);
  });
  $("novo-mapa").onclick = ev => executar(ev.currentTarget, () => abrirForm(null));

  return {
    buscar, desenharBotao, pecas: () => (m || !aberto() && fora || { pecas: [] }).pecas, buscarPecas: async () => { if (!aberto()) await buscarFora(idSala); }, batalha: () => !!m && m.tipo === "batalha",
    andar(id) { ferramenta = "mover"; medida = null; selecionada = id; desenhar(); },
    esconder: p => mudar("esconder_peca", { p_peca: p.id, p_oculta: !p.oculta }),
    tirar: p => mudar("tirar_peca", { p_peca: p.id }),
    entrar(id) { idSala = id; },
    ouvir() {
      canal.on("broadcast", { event: "visao" }, ev => receberVisao(ev.payload));
      canal.on("broadcast", { event: "pedir-visao" }, () => { if (mestre()) enviarVisao(); });
    },
    pedirVisao,
    sair() { if (aberto()) $("mapa").close(); clearTimeout(espera); idSala = escolhido = combinada = espera = fora = null; }
  };
}
