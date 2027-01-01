// Bestiário do mestre: escolhe o monstro do manual, ajusta a ficha e cria quantos quiser.
// Usa sb, sala, personagens e as funções de apoio do index.html. Os monstros ficam no banco, e só o mestre lê.
function iniciarBestiario() {
  const janela = $("bestiario"), tela = $("monstro"), c = $("form-monstro").elements;
  const simples = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  let monstros = null, escolhido = null, destino = null; // destino: o mapa, quando abre pela janela Peças

  async function abrir(mapa = null) {
    monstros = monstros || await pedir(sb.from("bestiario").select("id, nome, grupo, pagina, ficha, atributos, pv_fixo, pm_extra, vantagens, desvantagens, pericias").order("nome"));
    destino = mapa;
    $("procurar-monstro").value = "";
    procurar();
    janela.showModal(); janela.scrollTop = 0;
  }
  function procurar() {
    const t = simples($("procurar-monstro").value.trim()), achou = monstros.filter(m => simples(m.nome + " " + m.grupo).includes(t)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    $("sem-monstros").hidden = !!achou.length;
    $("lista-monstros").replaceChildren(...achou.map(m => {
      const li = linha(m.nome, "", criarBotao("Escolher", "", `Escolher ${m.nome}`, async () => escolher(m))), s = document.createElement("small");
      li.firstChild.className = "item-nome"; s.textContent = m.ficha; li.firstChild.append(s);
      return li;
    }));
  }
  $("procurar-monstro").oninput = procurar;

  function escolher(m) {
    escolhido = m;
    $("monstro-nome").textContent = m.nome;
    $("monstro-manual").textContent = `No manual: ${m.ficha}.\nBestiário Alpha, página ${m.pagina}.`;
    $("monstro-partes").hidden = !Object.values(m.atributos).some(a => a.partes);
    for (const k of ["nome", "vantagens", "desvantagens", "pericias"]) c[k].value = m[k];
    c.quantos.value = 1;
    const texto = $("monstro-texto");
    texto.parentElement.open = false; texto.textContent = "";
    nivelar("medio");
    avisar(null);
    tela.showModal(); tela.scrollTop = 0;
  }
  // Fraco é o menor número do manual, forte é o maior e médio é o do meio, arredondado para baixo.
  function nivelar(nivel) {
    for (const b of tela.querySelectorAll("[data-nivel]")) b.setAttribute("aria-pressed", b.dataset.nivel === nivel);
    for (const [a, { v, partes }] of Object.entries(escolhido.atributos)) {
      const fim = v[v.length - 1];
      c[a].value = nivel === "fraco" ? v[0] : nivel === "forte" ? fim : partes ? v[v.length >> 1] : Math.floor((v[0] + fim) / 2);
    }
    contar();
  }
  // Vida e Mana são Resistência x 5, e 1 com Resistência 0, mais o que o manual dá àquele monstro.
  function contar() {
    const r = c.res.valueAsNumber || 0, base = r * 5 || 1;
    c.pv.value = escolhido.pv_fixo ?? base; c.pm.value = base + escolhido.pm_extra;
  }
  c.res.oninput = contar;
  for (const b of tela.querySelectorAll("[data-nivel]")) b.onclick = () => nivelar(b.dataset.nivel);
  $("monstro-texto").parentElement.ontoggle = async ev => {
    const m = escolhido, p = $("monstro-texto");
    if (!ev.target.open || p.textContent) return;
    p.textContent = "Buscando...";
    try { m.texto ??= (await pedir(sb.from("bestiario").select("texto").eq("id", m.id).maybeSingle())).texto; if (escolhido === m) p.textContent = m.texto || "O manual não traz mais texto."; }
    catch (e) { p.textContent = ""; ev.target.open = false; avisar(e); }
  };

  aoEnviar("form-monstro", async () => {
    const id = sala.id, n = c.quantos.valueAsNumber, mapa = destino;
    if (mapa && n > mapa.vagas()) throw "PECAS_DEMAIS";
    const campos = { raca: escolhido.nome, historia: `Bestiário Alpha, página ${escolhido.pagina}.`, pv: c.pv.valueAsNumber, pv_max: c.pv.valueAsNumber, pm: c.pm.valueAsNumber, pm_max: c.pm.valueAsNumber };
    for (const k of ["nome", "for", "hab", "res", "arm", "pdf", "vantagens", "desvantagens", "pericias"]) campos[k] = c[k].value.trim();
    const novos = await pedir(sb.rpc("criar_monstros", { p_sala: id, p_campos: campos, p_quantos: n }));
    tela.close(); janela.close();
    avisarSala();
    await personagens.buscar(id);
    if (mapa) await mapa.colocar(novos);
    else { const li = $("lista-npcs").lastElementChild; if (li) li.scrollIntoView({ block: "center" }); }
  });
  $("abrir-bestiario").onclick = ev => executar(ev.currentTarget, () => abrir());

  return { abrir, sair() { monstros = escolhido = destino = null; for (const d of [tela, janela]) if (d.open) d.close(); } };
}
