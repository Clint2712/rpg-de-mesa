// Avisos no celular: notificação para o jogador ou o mestre que a mesa espera e que não está com o site aberto.
// O site só diz ao servidor quem está com a mesa na tela; o banco decide quem avisar e a função "avisar" envia.
// Usa sb, eu, sala, supervisando e as funções de apoio do index.html.
function iniciarAvisos() {
  const LIGADO = "avisos-ligados", painel = $("painel-avisos"), texto = $("texto-avisos"), ligar = $("ligar-avisos"), desligar = $("desligar-avisos");
  const funciona = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  let idSala = null, relogio, espera;
  const ligado = () => !!eu && funciona && Notification.permission === "granted" && localStorage.getItem(LIGADO) === eu.id;

  // ---------- Quem está na mesa ----------
  async function confirmar() {
    const id = idSala;
    if (!id || document.hidden) return;
    try { if (await pedir(sb.rpc("estou_na_mesa", { p_sala: id }))) await pedir(sb.functions.invoke("avisar", { body: { sala: id } })); }
    catch (e) { console.warn("Aviso não enviado", e); } // o jogo não para por causa de um aviso; tenta de novo em 20 segundos
  }
  const logo = () => { clearTimeout(espera); espera = setTimeout(confirmar, 800); }; // depois de uma ação
  const saiu = id => sb.rpc("sai_da_mesa", { p_sala: id }).then(() => {}, () => {});
  function entrar(id) {
    if (supervisando) return; // ninguém pode saber que há alguém supervisionando
    idSala = id; relogio = setInterval(confirmar, 20000);
    confirmar(); limpar();
  }
  function sair() {
    clearInterval(relogio); clearTimeout(espera);
    if (idSala && eu) saiu(idSala);
    idSala = null;
  }
  document.addEventListener("visibilitychange", () => {
    if (!idSala) return;
    if (document.hidden) saiu(idSala); else { confirmar(); limpar(); }
  });
  // Com a mesa aberta, as notificações dela já não servem.
  async function limpar() {
    const r = funciona && await navigator.serviceWorker.getRegistration();
    if (r) for (const n of await r.getNotifications()) if (n.data === idSala) n.close();
  }

  // ---------- Ligar e desligar ----------
  async function guardar() {
    await navigator.serviceWorker.register("sw.js");
    const r = await navigator.serviceWorker.ready;
    let s = await r.pushManager.getSubscription();
    if (!s) {
      const { chave } = await pedir(sb.functions.invoke("avisar", { body: {} }));
      s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    }
    const { endpoint, keys } = s.toJSON();
    await pedir(sb.rpc("ligar_avisos", { p_endereco: endpoint, p_chave: keys.p256dh, p_segredo: keys.auth }));
    localStorage.setItem(LIGADO, eu.id);
  }
  async function parar() {
    localStorage.removeItem(LIGADO);
    const r = funciona && await navigator.serviceWorker.getRegistration(), s = r && await r.pushManager.getSubscription();
    if (!s) return;
    await pedir(sb.rpc("desligar_avisos", { p_endereco: s.endpoint }));
    await s.unsubscribe();
  }
  ligar.onclick = () => executar(ligar, async () => {
    if (await Notification.requestPermission() === "granted") await guardar();
    desenhar();
  });
  desligar.onclick = () => executar(desligar, async () => { await parar(); desenhar(); });
  function desenhar() {
    const naMesa = !!sala && !supervisando, bloqueado = funciona && Notification.permission === "denied";
    painel.hidden = !naMesa || ligado() || !(funciona || iphone);
    desligar.hidden = !naMesa || !ligado();
    ligar.hidden = !funciona || bloqueado;
    texto.textContent = !funciona ? "No iPhone, abra este site no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois entre pelo ícone novo e ligue os avisos aqui."
      : bloqueado ? "Os avisos estão bloqueados neste navegador. Libere as notificações deste site nas configurações e abra a sala de novo."
      : "Com o site fechado, receba uma notificação quando a mesa esperar você, alguém falar no chat ou rolar um dado fora do combate.";
  }
  // O endereço do aparelho pode mudar com o tempo: confirma ao abrir o site.
  const conferir = () => { if (ligado()) guardar().catch(e => console.warn("Avisos não conferidos", e)); };
  return { entrar, sair, logo, desenhar, parar, conferir };
}
