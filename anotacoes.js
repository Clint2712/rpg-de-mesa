// Anotações secretas do mestre: uma geral e uma para cada jogador. Salvam sozinhas.
// Usa sb, eu, sala e as funções de apoio do index.html.
function iniciarAnotacoes() {
  const ESPERA = 800, GERAL = "geral";
  let campos = new Map(), idSala = null, versao = 0; // campos: chave do jogador ou "geral" para { li, titulo, texto, estado, ... }
  const mestre = comoMestre;

  function mostrarData(c) {
    const d = c.quando && new Date(c.quando);
    c.estado.textContent = d ? `Última alteração: ${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Nada anotado ainda";
  }
  function criarCampo(chave) {
    const c = { chave, sala: idSala, li: document.createElement("li"), titulo: document.createElement("h2"), texto: document.createElement("textarea"), estado: document.createElement("p"), quando: null, mudou: false, salvando: false, relogio: 0 };
    c.titulo.id = "anotacao-" + chave;
    c.texto.rows = 3; c.texto.maxLength = 20000; c.texto.placeholder = supervisando ? "" : "Escreva aqui"; c.texto.readOnly = supervisando;
    c.texto.setAttribute("aria-labelledby", c.titulo.id);
    c.estado.className = "suave";
    c.texto.oninput = () => {
      c.mudou = true; versao++;
      c.estado.textContent = "Salvando...";
      clearTimeout(c.relogio);
      c.relogio = setTimeout(() => salvar(c), ESPERA);
    };
    c.li.append(c.titulo, c.texto, c.estado);
    mostrarData(c);
    return c;
  }
  async function salvar(c) {
    clearTimeout(c.relogio);
    if (!c.mudou || c.salvando) return; // quem está salvando confere de novo no fim
    c.mudou = false; c.salvando = true; versao++;
    try {
      c.quando = await pedir(sb.rpc("salvar_anotacao", { p_sala: c.sala, p_jogador: c.chave === GERAL ? null : c.chave, p_texto: c.texto.value }));
      if (!c.mudou) mostrarData(c);
    } catch (e) {
      c.mudou = true;
      c.estado.textContent = "Não salvou. Tentando de novo...";
      if (c.sala !== idSala) return avisar(e); // já saiu da sala
      clearTimeout(c.relogio);
      c.relogio = setTimeout(() => salvar(c), 4000);
      return;
    } finally { c.salvando = false; versao++; }
    if (c.mudou) await salvar(c);
  }
  const salvarTudo = () => { for (const c of campos.values()) salvar(c); };

  async function buscar(id) {
    if (!$("anotacoes").open || !mestre() || sala.id !== id) return;
    const antes = versao;
    const notas = await pedir(sb.from("anotacoes").select("jogador_id, jogador_nome, texto, alterada_em").eq("sala_id", id));
    if (!mestre() || sala.id !== id || idSala !== id) return;
    const naSala = new Map(sala.sala_jogadores.map(j => [j.jogador_id, j.perfis.nome]));
    const titulos = new Map([[GERAL, "Geral"], ...naSala]);
    for (const n of notas) if (n.jogador_id && !naSala.has(n.jogador_id) && n.texto) titulos.set(n.jogador_id, `${n.jogador_nome} (saiu da sala)`);
    for (const [chave, c] of campos) if (!titulos.has(chave) && !c.mudou && !c.salvando) { c.li.remove(); campos.delete(chave); }
    for (const [chave, titulo] of titulos) {
      if (!campos.has(chave)) { campos.set(chave, criarCampo(chave)); $("lista-anotacoes").append(campos.get(chave).li); }
      const c = campos.get(chave), n = notas.find(x => (x.jogador_id || GERAL) === chave);
      if (c.titulo.textContent !== titulo) c.titulo.textContent = titulo;
      if (!n || versao !== antes || c.mudou || c.salvando) continue; // não troca o que o mestre acabou de escrever
      if (c.texto.value !== n.texto) c.texto.value = n.texto; // alterada em outro aparelho
      c.quando = n.alterada_em;
      mostrarData(c);
    }
    $("abrindo-anotacoes").hidden = true;
  }
  $("abrir-anotacoes").onclick = $("mapa-abrir-anotacoes").onclick = ev => executar(ev.currentTarget, async () => {
    idSala = sala.id;
    $("anotacoes").showModal();
    await buscar(idSala);
  });
  $("anotacoes").addEventListener("close", salvarTudo);
  document.addEventListener("visibilitychange", () => { if (document.hidden) salvarTudo(); }); // trocou de aplicativo

  function sair() {
    salvarTudo();
    idSala = null;
    if ($("anotacoes").open) $("anotacoes").close();
    campos = new Map();
    $("lista-anotacoes").replaceChildren();
    $("abrindo-anotacoes").hidden = false;
  }
  return { buscar, sair };
}
