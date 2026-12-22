// Manuais da sala: lista, envio de PDF ou link, perguntas e leitura.
// Usa sb, sala, eu e as funções de apoio do index.html. O pdf.js só é baixado quando precisa.
function iniciarManuais() {
  const LIMITE = 50 * 1024 * 1024;
  let lista = [], pdfjs = null, leitura = null; // leitura: { doc, pagina, zoom, tarefa }
  const mestre = () => sala && sala.mestre_id === eu.id;
  const arquivo = (idSala, id) => `${idSala}/${id}.pdf`;
  const arquivos = () => sb.storage.from("manuais");
  async function carregarPdfjs() {
    if (!pdfjs) {
      const base = document.baseURI.split("#")[0];
      const lib = await import(new URL("pdf.min.mjs", base));
      lib.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", base).href;
      pdfjs = lib;
    }
    return pdfjs;
  }

  // ---------- Lista ----------
  async function buscar(id) {
    if (!$("manuais").open || !sala || sala.id !== id) return;
    const novos = await pedir(sb.from("manuais").select("id, nome, link, tamanho, com_busca, liberado").eq("sala_id", id).order("criado_em"));
    if (!sala || sala.id !== id) return;
    const souMestre = mestre(), chave = JSON.stringify([id, souMestre, novos]);
    if ($("lista-manuais").dataset.chave === chave) return; // não tira o foco de quem está usando
    $("lista-manuais").dataset.chave = chave;
    lista = novos;
    $("lista-manuais").replaceChildren(...lista.map(m => {
      const li = document.createElement("li"), nome = document.createElement("span"), tipo = document.createElement("span"), acoes = document.createElement("span");
      tipo.className = "suave";
      tipo.textContent = m.link ? "Link, abre em outra aba e não entra na busca" : m.com_busca ? "PDF" : "PDF escaneado, não entra na busca";
      nome.append(m.nome, document.createElement("br"), tipo);
      if (souMestre) {
        const quemVe = document.createElement("span");
        quemVe.className = m.liberado ? "papel" : "suave";
        quemVe.textContent = m.liberado ? "Liberado para os jogadores" : "Só você vê";
        nome.append(document.createElement("br"), quemVe);
      }
      acoes.className = "acoes";
      acoes.append(criarBotao("Abrir", "", `Abrir ${m.nome}`, async () => {
        if (m.link) window.open(m.link, "_blank", "noopener,noreferrer"); else await ler(m, 1);
      }));
      if (souMestre) acoes.append(criarBotao(m.liberado ? "Ocultar" : "Liberar", "leve", `${m.liberado ? "Ocultar" : "Liberar"} ${m.nome}`, async () => {
        await pedir(sb.rpc("liberar_manual", { p_manual: m.id, p_liberado: !m.liberado }));
        avisarSala();
        await buscar(id);
      }), criarBotao("Apagar", "perigo", `Apagar ${m.nome}`, () => apagar(m)));
      li.append(nome, acoes);
      return li;
    }));
    $("sem-manuais").hidden = lista.length > 0;
    $("form-pergunta").hidden = !lista.some(m => m.com_busca);
    $("form-manual").hidden = !souMestre;
  }
  async function apagar(m) {
    if (!await confirmar(`Apagar ${m.nome}?`, "Os jogadores deixam de ver este manual.", "Apagar manual")) return;
    const idSala = sala.id;
    if (!m.link) await pedir(arquivos().remove([arquivo(idSala, m.id)]));
    await pedir(sb.rpc("apagar_manual", { p_manual: m.id }));
    limparResposta();
    avisarSala();
    await buscar(idSala);
  }
  $("abrir-manuais").onclick = ev => executar(ev.currentTarget, async () => {
    $("manuais").showModal();
    await buscar(sala.id);
  });

  // ---------- Adicionar (mestre) ----------
  function andamento(texto) { $("enviando-manual").textContent = texto; $("enviando-manual").hidden = !texto; }
  async function adicionar(acao) {
    const idSala = sala.id;
    avisar(null);
    $("form-manual").inert = true;
    try {
      await acao(idSala);
      $("form-manual").reset();
      avisarSala();
      await buscar(idSala);
      $("lista-manuais").lastElementChild.scrollIntoView({ block: "nearest" });
    } catch (e) { avisar(e); }
    finally { $("form-manual").inert = false; andamento(""); }
  }
  const nomeDigitado = () => $("form-manual").elements.nome.value.trim();
  $("arquivo-manual").onchange = ev => {
    const pdf = ev.target.files[0];
    ev.target.value = "";
    if (pdf) adicionar(async idSala => {
      if (pdf.size > LIMITE) throw "MANUAL_GRANDE";
      andamento("Abrindo o PDF...");
      const nome = nomeDigitado() || pdf.name.replace(/\.pdf$/i, "").slice(0, 80) || "Manual";
      const paginas = await extrair(pdf), id = crypto.randomUUID(), caminho = arquivo(idSala, id);
      andamento("Enviando o manual. Não feche esta tela...");
      await pedir(arquivos().upload(caminho, pdf, { contentType: "application/pdf" }));
      try { await pedir(sb.rpc("criar_manual", { p_sala: idSala, p_id: id, p_nome: nome, p_tamanho: pdf.size, p_paginas: paginas })); }
      catch (e) { await arquivos().remove([caminho]); throw e; } // não deixa arquivo perdido ocupando espaço
    });
  };
  aoEnviar("form-manual", async c => {
    const link = c.link.value.trim();
    if (!/^https:\/\/[^\s"<>]+$/.test(link)) throw "O link precisa começar com https://";
    await adicionar(async idSala => {
      const nome = nomeDigitado() || new URL(link).hostname.slice(0, 80);
      await pedir(sb.rpc("criar_manual", { p_sala: idSala, p_id: crypto.randomUUID(), p_nome: nome, p_link: link }));
    });
  });
  // Lê o texto de cada página no próprio aparelho. Volta vazio quando o PDF é escaneado.
  async function extrair(pdf) {
    const lib = await carregarPdfjs(), tarefa = lib.getDocument({ data: await pdf.arrayBuffer(), isEvalSupported: false });
    try {
      let doc;
      try { doc = await tarefa.promise; }
      catch (e) { throw e.name === "PasswordException" ? "Este PDF tem senha. Envie uma cópia sem senha." : "Este arquivo não abriu como PDF."; }
      if (doc.numPages > 3000) throw "MANUAL_GRANDE";
      const paginas = [];
      for (let i = 1; i <= doc.numPages; i++) {
        andamento(`Lendo a página ${i} de ${doc.numPages}...`);
        const p = await doc.getPage(i), { items } = await p.getTextContent();
        paginas.push(items.map(t => t.str + (t.hasEOL ? "\n" : "")).join("")
          .replace(/[\0\p{Cs}]/gu, "")); // o banco recusa esses caracteres
        p.cleanup();
      }
      const limpas = paginas.map(t => t.replace(/(\p{L})-\n(\p{Ll})/gu, "$1$2").replace(/[ \t]+/g, " ").trim());
      return limpas.join("").length >= 20 * Math.min(doc.numPages, 10) ? limpas : [];
    } finally { tarefa.destroy(); }
  }

  // ---------- Perguntar ----------
  function limparResposta() { $("resposta").hidden = true; $("fontes").replaceChildren(); }
  const simples = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  aoEnviar("form-pergunta", async c => {
    const pergunta = c.pergunta.value.trim(), idSala = sala.id;
    if (!pergunta) return c.pergunta.focus();
    limparResposta();
    $("procurando").hidden = false;
    try {
      const r = await pedir(sb.functions.invoke("perguntar", { body: { sala: idSala, pergunta } }));
      if (!sala || sala.id !== idSala) return;
      const fontes = r.fontes || [];
      $("resposta-texto").textContent = r.achou ? r.resposta
        : r.erro === "IA_LIMITE" ? "O limite grátis de perguntas acabou por agora. Tente mais tarde."
        : r.erro ? "A resposta não veio desta vez. Tente de novo." : "Não encontrei nos manuais.";
      $("fontes-titulo").textContent = r.achou ? "De onde veio" : "Trechos parecidos";
      $("fontes-titulo").hidden = !fontes.length;
      $("fontes").replaceChildren(...fontes.map(f => linhaTrecho(f, pergunta)));
      $("resposta").hidden = false;
    } finally { $("procurando").hidden = true; }
  });
  function linhaTrecho(f, pergunta) {
    const li = document.createElement("li"), t = document.createElement("b"), p = document.createElement("p");
    t.textContent = `${f.manual}, página ${f.pagina}`;
    p.append(...recortar(f.texto, pergunta));
    li.append(t, p, criarBotao("Abrir na página", "leve", `Abrir ${f.manual} na página ${f.pagina}`, async () => {
      const m = lista.find(x => x.id === f.manual_id);
      if (!m) throw "Este manual não está mais disponível.";
      await ler(m, f.pagina);
    }));
    return li;
  }
  // Pedaço da página com mais palavras da pergunta, com elas marcadas.
  function recortar(texto, pergunta) {
    const raizes = [...new Set((simples(pergunta).match(/[\p{L}\d]{4,}/gu) || []).map(w => w.slice(0, Math.max(4, w.length - 2))))];
    const partes = [...texto.replace(/\s+/g, " ").matchAll(/([\p{L}\p{M}\d]+)|([^\p{L}\p{M}\d]+)/gu)].map(x => {
      const s = x[1] && simples(x[1]);
      return { t: x[0], raiz: s ? raizes.findIndex(r => s.startsWith(r)) : -1 };
    });
    const TAMANHO = 110;
    let inicio = 0, melhor = -1;
    for (let i = 0; i < partes.length; i += 10) {
      const n = new Set(partes.slice(i, i + TAMANHO).map(x => x.raiz).filter(r => r >= 0)).size;
      if (n > melhor) { melhor = n; inicio = i; }
    }
    const nos = partes.slice(inicio, inicio + TAMANHO).map(x => {
      if (x.raiz < 0) return x.t;
      const m = document.createElement("mark"); m.textContent = x.t; return m;
    });
    if (inicio) nos.unshift("... ");
    if (inicio + TAMANHO < partes.length) nos.push(" ...");
    return nos;
  }

  // ---------- Ler ----------
  async function ler(m, pagina) {
    const lib = await carregarPdfjs();
    const { signedUrl } = await pedir(arquivos().createSignedUrl(arquivo(sala.id, m.id), 6 * 3600));
    fecharLeitura();
    const minha = leitura = { doc: null, pagina, zoom: 1, tarefa: null, pedido: 0 };
    $("leitor-nome").textContent = m.nome;
    $("leitor-total").textContent = "";
    $("leitor-pagina").value = pagina;
    $("leitor-folha").width = $("leitor-folha").height = 0;
    $("leitor-abrindo").hidden = false;
    $("leitor").showModal();
    // Baixa só os pedaços das páginas abertas, para gastar pouca internet.
    const pedacos = new lib.PDFDataRangeTransport(m.tamanho, null);
    minha.documento = lib.getDocument({ range: pedacos, length: m.tamanho, rangeChunkSize: 262144, disableAutoFetch: true, disableStream: true, isEvalSupported: false });
    const falhou = new Promise((_, erro) => { minha.falhar = erro; });
    falhou.catch(() => {});
    pedacos.requestDataRange = async (de, ate) => {
      for (let i = 0; i < 3 && leitura === minha; i++) {
        try {
          const r = await fetch(signedUrl, { headers: { Range: `bytes=${de}-${ate - 1}` } });
          if (!r.ok) throw r.status;
          const d = new Uint8Array(await r.arrayBuffer());
          return pedacos.onDataRange(de, r.status === 206 ? d : d.slice(de, ate));
        } catch { await esperar(600 * (i + 1)); }
      }
      minha.falhar("O manual não abriu. Verifique a internet e tente de novo.");
    };
    minha.falhou = falhou;
    try {
      const doc = await Promise.race([minha.documento.promise, falhou]);
      if (leitura !== minha) return;
      minha.doc = doc;
      $("leitor-total").textContent = `de ${doc.numPages}`;
      $("leitor-pagina").max = doc.numPages;
      await folhear(pagina);
    } catch (e) {
      if (leitura !== minha) return;
      $("leitor").close();
      throw typeof e === "string" ? e : "O manual não abriu. Verifique a internet e tente de novo.";
    }
  }
  async function folhear(pagina, zoom) {
    const l = leitura;
    if (!l || !l.doc) return;
    const outra = pagina !== l.pagina, caixa = $("leitor-caixa"), folha = $("leitor-folha");
    l.pagina = Math.max(1, Math.min(l.doc.numPages, Math.round(pagina) || 1));
    l.zoom = zoom ?? l.zoom;
    const pedido = ++l.pedido;
    $("leitor-pagina").value = l.pagina;
    $("leitor-antes").disabled = l.pagina === 1; $("leitor-depois").disabled = l.pagina === l.doc.numPages;
    $("leitor-menos").disabled = l.zoom <= 1; $("leitor-mais").disabled = l.zoom >= 4;
    $("leitor-abrindo").hidden = false;
    if (l.tarefa) l.tarefa.cancel();
    const p = await Promise.race([l.doc.getPage(l.pagina), l.falhou]);
    if (leitura !== l || pedido !== l.pedido) return;
    const base = p.getViewport({ scale: 1 }), largura = caixa.clientWidth * l.zoom, altura = largura * base.height / base.width;
    // Celulares não abrem desenhos grandes demais.
    const nitidez = Math.min(devicePixelRatio || 1, Math.sqrt(12e6 / (largura * altura)));
    const nova = document.createElement("canvas"), v = p.getViewport({ scale: largura * nitidez / base.width });
    nova.width = Math.floor(v.width); nova.height = Math.floor(v.height);
    l.tarefa = p.render({ canvasContext: nova.getContext("2d"), viewport: v });
    try { await Promise.race([l.tarefa.promise, l.falhou]); }
    catch (e) { if (e && e.name === "RenderingCancelledException") return; throw e; }
    if (leitura !== l || pedido !== l.pedido) return;
    const meioX = (caixa.scrollLeft + caixa.clientWidth / 2) / (folha.clientWidth || 1), meioY = (caixa.scrollTop + caixa.clientHeight / 2) / (folha.clientHeight || 1);
    folha.width = nova.width; folha.height = nova.height;
    folha.style.width = largura + "px"; folha.style.height = altura + "px";
    folha.getContext("2d").drawImage(nova, 0, 0);
    folha.setAttribute("aria-label", `Página ${l.pagina}`);
    if (outra) caixa.scrollTo(0, 0);
    else caixa.scrollTo(meioX * largura - caixa.clientWidth / 2, meioY * altura - caixa.clientHeight / 2);
    $("leitor-abrindo").hidden = true;
  }
  const virar = (pagina, zoom) => folhear(pagina, zoom).catch(avisar);
  function fecharLeitura() {
    const l = leitura;
    leitura = null;
    if (l && l.documento) l.documento.destroy();
  }
  $("leitor").addEventListener("close", fecharLeitura);
  $("leitor-antes").onclick = () => leitura && virar(leitura.pagina - 1);
  $("leitor-depois").onclick = () => leitura && virar(leitura.pagina + 1);
  $("leitor-menos").onclick = () => leitura && virar(leitura.pagina, Math.max(1, leitura.zoom - .5));
  $("leitor-mais").onclick = () => leitura && virar(leitura.pagina, Math.min(4, leitura.zoom + .5));
  $("leitor-pagina").onchange = ev => leitura && virar(ev.target.valueAsNumber || leitura.pagina);
  let espera;
  window.addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(() => leitura && virar(leitura.pagina), 200); }); // virou o celular

  function sair() {
    for (const j of ["leitor", "manuais"]) if ($(j).open) $(j).close();
    lista = [];
    delete $("lista-manuais").dataset.chave;
    $("lista-manuais").replaceChildren();
    $("form-pergunta").reset(); $("form-manual").reset();
    limparResposta();
  }
  return { buscar, sair };
}
