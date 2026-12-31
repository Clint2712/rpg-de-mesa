// Tela de quem está sofrendo: fica por cima da mesa, sem bloquear os toques, até o efeito acabar.
// Uso: sofrer({ corte: .4, fogo: 1 }). Cada valor vai de 0 a 1; o que não vier some aos poucos.
(() => {
  const VERTICE = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  // f: força, de 0 a 1. e: 0 na borda da tela, 1 no centro.
  const BASE = `precision highp float;
uniform vec2 tela; uniform float t, f;
float h(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x);}
vec2 h2(vec2 v){return vec2(h(v),h(v+71.7));}
float n(vec2 v){vec2 i=floor(v),k=fract(v);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),k.x),k.y);}
float fbm(vec2 v){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(v);v=mat2(1.6,1.2,-1.2,1.6)*v;a*=.5;}return s;}
float S(float a,float b,float x){return smoothstep(a,b,x);}
vec4 cena(vec2 u,vec2 m,float e);
void main(){float menor=min(tela.x,tela.y);vec2 u=(gl_FragCoord.xy-.5*tela)/menor,m=.5*tela/menor,q=abs(u)/m;float e=1.-pow(pow(q.x,3.)+pow(q.y,3.),.3333);vec4 c=clamp(cena(u,m,e),0.,1.);c.a*=S(0.,.06,f);gl_FragColor=vec4(c.rgb*c.a,c.a);}
`;
  const CENAS = {
    corte: `vec4 cena(vec2 u,vec2 m,float e){
      float bate=pow(max(0.,sin(t*3.6)),6.)+.6*pow(max(0.,sin(t*3.6-.9)),6.);
      float z=fbm(u*3.4+vec2(0.,t*.03)),fino=fbm(u*9.+3.);float x=f*(.50+.04*bate)+(z-.5)*.55*min(1.,f*3.)-e;
      vec3 c=mix(vec3(.52,.02,.02),vec3(.15,.0,.01),S(-.1,.45,x))*(.7+.6*fino);float a=S(-.22,.42,x)*.80;
      float co=u.x*12.,id=floor(co),k=fract(co)-.5+.13*sin(u.y*5.+id*2.)+.05*sin(u.y*13.+id);
      float de=(.08+.62*h(vec2(id,4.)))*(.25+f)*(.80+.20*sin(t*.35+id))*m.y*2.,topo=m.y-u.y,fim=de-topo;
      float la=(.09+.09*h(vec2(id,9.)))*(1.+.35*S(.10,.0,topo)+.75*exp(-pow((fim-.026)/.030,2.)));la*=sqrt(1.-pow(1.-clamp(fim/.022,0.,1.),2.));
      float ha=step(.3,h(vec2(id,2.)))*step(.012,la),nx=k/max(la,.001);
      float sombra=S(1.9,.7,abs(nx-.35))*ha*.35;c=mix(c,vec3(.05,.0,.0),sombra*(1.-a));a=max(a,sombra);
      float pinga=S(1.,1.-.022*12./max(la*12.,.3),abs(nx))*ha;vec3 cp=mix(vec3(.54,.02,.025),vec3(.16,.0,.01),pow(abs(nx),1.5));
      cp+=vec3(.75,.22,.18)*S(.30,.0,abs(nx+.42))*(.35+.35*sin(u.y*17.+id)*sin(u.y*6.));cp+=vec3(1.,.75,.7)*S(.35,.0,length(vec2(nx+.35,(fim-.030)*30.)))*.8;
      c=mix(c,cp,pinga);return vec4(c,max(a,pinga*.96));}`,
    veneno: `vec4 cena(vec2 u,vec2 m,float e){
      vec2 w=vec2(fbm(u*2.6+t*.11),fbm(u*2.6+7.-t*.09));float z=fbm(u*3.+w*1.7+vec2(0.,-t*.10));
      float x=f*.62+(z-.5)*.85*min(1.,f*3.)-e,corpo=S(-.15,.40,x);
      float v=pow(1.-abs(2.*fbm(u*3.1+w*2.4+t*.05)-1.),9.),v2=pow(1.-abs(2.*fbm(u*5.5+w*3.+9.-t*.07)-1.),12.);float raio=(.8*v+.5*v2)*S(-.32,.30,x);
      vec3 c=mix(vec3(.05,.24,.05),vec3(.30,.80,.10),S(.3,.75,z));float a=corpo*mix(.34,.74,S(.25,.7,z));
      c=mix(c,vec3(.46,.96,.20),min(1.,raio));a=max(a,min(.80,raio*.85));
      for(int k=0;k<2;k++){float s=5.2+float(k)*3.6;vec2 g=u*s+vec2(.3*sin(t*.9+u.y*4.),-t*(.45+.3*float(k)));vec2 i=floor(g);float j=h(i+float(k)*9.),R=.14+.2*h(i+4.);vec2 q=fract(g)-.5+.3*(h2(i)-.5);float r=length(q),px=s*.0028;
        float b=step(.60,j)*S(-.85,-.30,x);float aro=S(px*2.2,px*.5,abs(r-R+px*2.))*b,den=S(R,R-px*2.,r)*b;
        float borda=den*pow(r/R,5.);vec2 l=q-vec2(-.38,.42)*R;float br=S(R*.24,R*.06,length(l*vec2(1.,1.5)))*b+.5*S(R*.16,R*.03,length(q-vec2(.42,-.45)*R))*b;
        c=mix(c,vec3(.55,.95,.40),borda*.6);a=max(a,max(den*.16,borda*.45));c=mix(c,vec3(.90,1.,.78),max(aro*.9,br));a=max(a,max(aro*.85,br*.95));}
      float halo=S(f+.35,f-.4,e)*.30*min(1.,f*3.);c=mix(vec3(.10,.42,.06),c,a/max(max(a,halo),.001));return vec4(c,max(a,halo));}`,
    gelo: `float racha(vec2 g){vec2 i=floor(g),r=fract(g);float d1=9.,d2=9.;
      for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec2 q=vec2(float(k),float(y)),w=q+.1+.8*h2(i+q)-r;float d=dot(w,w);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return sqrt(d2)-sqrt(d1);}
    vec4 cena(vec2 u,vec2 m,float e){
      float z=fbm(u*5.),z2=fbm(u*13.+4.),x=f*.42+(z-.5)*.55-e;
      vec2 torto=vec2(z,fbm(u*5.+9.))*.45;float b=racha(u*2.7+torto),b2=racha(u*6.3+torto*2.+5.);
      vec2 q=mat2(.8,.6,-.6,.8)*u;float dir=S(.42,.58,fbm(u*1.9+11.));float pena=mix(pow(1.-abs(2.*fbm(vec2(q.x*3.,q.y*17.))-1.),3.),pow(1.-abs(2.*fbm(vec2(q.y*3.,q.x*17.)+5.)-1.),3.),dir)*.75;
      vec3 c=mix(vec3(.20,.42,.56),vec3(.62,.84,.95),clamp(z*.7+pena*.6,0.,1.));float a=S(-.28,.40,x)*mix(.50,.88,pena);a=max(a,.10*f+.10*pena*f);
      float perto=S(-.75,.05,x),li=S(.030,.004,b)*mix(.45,1.,perto),li2=S(.035,.0,b2)*S(-.30,.15,x)*.7,brilho=S(.17,.0,b)*.40*perto;
      float veu=pow(1.-abs(2.*fbm(u*2.6+3.)-1.),16.)*(.35+.65*z2)*S(-.7,.1,x);
      float br=pow(max(0.,sin(t*1.3+u.x*7.+u.y*5.)),10.)*.25;float w=max(max(li,li2),max(brilho,veu*.75));c=mix(c,vec3(.93,.98,1.)+br,w);a=max(a,w*f*.95);
      float co=(u.x+.004*sin(u.y*40.))*11.,id=floor(co),lado=S(.18,.50,abs(id+.5)/11./(2.*m.x)*1.1),topo=m.y-u.y;float de=(.03+.20*h(vec2(id,3.)))*(.12+lado)*f*(.6+.8*m.y);
      float la=.48*pow(clamp(1.-topo/de,0.,1.),.75),nx=(fract(co)-.5)/max(la,.001);float pe=S(1.,.7,abs(nx))*step(topo,de);
      c=mix(c,mix(vec3(.50,.74,.88),vec3(.97,1.,1.),S(.55,.0,abs(nx+.3))+.3*z2),pe);a=max(a,pe*.86);
      vec2 g=u*16.+vec2(sin(t*.4+u.y*3.)*.6,t*.55),i=floor(g);float ne=step(.86,h(i+8.))*S(.13,.02,length(fract(g)-.2-.6*h2(i)))*f;c=mix(c,vec3(1.),ne);a=max(a,ne*.8);
      return vec4(c,a);}`,
    fogo: `vec4 cena(vec2 u,vec2 m,float e){
      float al=m.y*2.*(.12+.34*f),y=(u.y+m.y)/al,lado=m.x-abs(u.x);
      vec2 q=vec2(u.x*5.2,u.y*2.3-t*2.1);float r=fbm(q+vec2(fbm(q+t*.25)*1.5,0.)),r2=fbm(vec2(u.x*13.,u.y*5.-t*3.4)+r*2.);
      float baixo=r*2.1+.30-y*1.35,ll=.05+.17*f;float cano=r*1.7+.30-lado/ll*1.05-S(.1,1.,(u.y+m.y)/(2.*m.y))*(.65-.5*f);
      float x=max(baixo,cano)-(1.-S(0.,.25,f))*.9+(r2-.5)*.5;float ca=min(x,.8)*.40+r*1.5+r2*1.1-1.25-.12*y;
      vec3 c=mix(vec3(.62,.10,.02),vec3(.98,.36,.04),S(0.,.45,x));c=mix(c,vec3(1.,.66,.14),S(.15,.6,ca));c=mix(c,vec3(1.,.93,.62),S(.6,.95,ca));
      float a=S(0.,.55,x)*mix(.42,.95,S(-.15,.45,ca));
      for(int k=0;k<2;k++){float s=13.+float(k)*11.;vec2 g=vec2(u.x*s+.8*sin(t*1.5+u.y*5.),u.y*s-t*(3.+2.*float(k)));vec2 i=floor(g),w=fract(g)-.2-.6*h2(i);w=mat2(.8,.6,-.6,.8)*w;float b=step(1.-.14*f-.02,h(i+3.))*S(.11,.03,length(w*vec2(1.6,.8)));c=mix(c,vec3(1.,.72,.25),b*(1.-a));a=max(a,b);}
      float br=.8+.2*n(vec2(t*6.,1.)),halo=S(.65,.0,e)*(.14+.26*f)*br;c=mix(vec3(.78,.20,.03),c,a/max(max(a,halo),.001));return vec4(c,max(a,halo));}`,
    // pouca Vida ou pouca Mana: quase desmaiando, a vista escurece e as pálpebras pesam, sobem e descem
    escuro: `vec4 cena(vec2 u,vec2 m,float e){float bate=pow(max(0.,sin(t*3.)),8.)+.6*pow(max(0.,sin(t*3.-.8)),8.);
      float z=fbm(u*2.2+vec2(t*.05,-t*.03)+fbm(u*3.-t*.04));float x=f*.80+(z-.5)*.45*f+.05*f*bate-e;float borda=S(-.55,.45,x)*mix(.94,.45,clamp(e,0.,1.));
      float s=t*1.25+.8*sin(t*.31);float pesa=pow(max(0.,sin(s)),2.)+.35*pow(max(0.,sin(s*2.3+1.)),4.);float fecha=f*(.14+.72*min(1.,pesa));
      float lado=u.x/m.x,y=abs(u.y+.03*m.y*sin(t*.7))/m.y;float palpebra=S(-.16,.10,y-(1.12-fecha)+.16*lado*lado)*S(0.,.25,f);
      vec3 c=mix(vec3(.008,.010,.016),vec3(.085,.105,.155),S(.45,.85,z)*S(.75,.1,e));return vec4(mix(c,vec3(.01,.01,.016),palpebra*.7),max(borda,palpebra*.96));}`
  };
  const NOMES = [...Object.keys(CENAS), "impacto"], RITMO = { escuro: 24, corte: 24, veneno: 24, gelo: 8, fogo: 30 }; // imagens por segundo
  const FINO = { corte: 480, veneno: 400, gelo: 540 }; // pontos no lado menor da tela, quando o efeito está sozinho; os outros usam 360
  const alvo = {}, agora = {}, prontos = {}; for (const n of NOMES) alvo[n] = agora[n] = 0;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let caixa, quadro, gl, aves, rodando = 0, antes = 0;
  const AVE = `<img src="visual/passarinho.webp?v=30" alt=""><img class="asa" src="visual/passarinho.webp?v=30" alt="">`, ESTRELA = `<img src="visual/estrela.webp?v=30" alt="">`;
  const RASTRO = `<svg class="rastro" viewBox="0 0 440 150" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#ffd873" stroke-linecap="round"><ellipse cx="220" cy="75" rx="212" ry="56" stroke-width="2.2"/><ellipse cx="226" cy="78" rx="196" ry="44" stroke-width="1.4"/><ellipse cx="214" cy="72" rx="204" ry="66" stroke-width="1"/></g></svg>`;
  // Com o mapa aberto, o efeito fica dentro dele, abaixo dos botões; sem o mapa, por cima da página e acima do rodapé.
  function por() {
    const mapa = document.getElementById("mapa"), rodape = document.getElementById("rodape");
    (mapa.open ? document.getElementById("mapa-area") : document.body).append(caixa);
    caixa.style.position = mapa.open ? "absolute" : ""; caixa.style.bottom = mapa.open || rodape.hidden ? "" : rodape.offsetHeight + "px";
  }
  function montar() {
    const s = document.createElement("style");
    s.textContent = `#sofrer{position:fixed;inset:0;z-index:3;pointer-events:none;overflow:hidden}#sofrer canvas{position:absolute;inset:0;width:100%;height:100%}
#sofrer .aves{position:absolute;left:50%;top:max(80px,12vh);width:0;height:0;opacity:0;transition:opacity .5s}#sofrer .aves.tem{opacity:1}#sofrer .aves:not(.tem) *{animation:none}
#sofrer .aves b,#sofrer .aves i,#sofrer .aves u{position:absolute;display:block;left:0;top:0;animation:0s infinite;animation-delay:calc(var(--i)*-.7s)}
#sofrer .aves b{animation:sf-x 2.1s infinite alternate ease-in-out;animation-delay:calc(var(--i)*-.6s)}#sofrer .aves i{animation:sf-y 2.1s infinite alternate ease-in-out;animation-delay:calc(var(--i)*-.6s - 1.05s)}#sofrer .aves u{animation:sf-vira 4.2s infinite steps(1);animation-delay:calc(var(--i)*-.6s)}
#sofrer .aves img{display:block;width:60px;margin:-20px 0 0 -30px;filter:drop-shadow(0 3px 3px #0008)}#sofrer .aves .e img{width:26px;margin:-13px 0 0 -13px;filter:drop-shadow(0 0 6px #ffcf5a);animation:sf-gira 2.6s linear infinite}
#sofrer .aves img.asa{position:absolute;left:0;top:0;filter:none;clip-path:polygon(21% 20%,29% 21%,43% 34%,53% 48%,52% 62%,40% 66%,27% 58%,20% 40%);transform-origin:46% 60%;animation:sf-asa .22s infinite alternate ease-in-out}
#sofrer .rastro{position:absolute;left:calc(-1*min(41vw,226px));top:-73px;width:calc(2*min(41vw,226px));height:150px;filter:drop-shadow(0 0 4px #ffb52e)}#sofrer .rastro ellipse{stroke-dasharray:420 160 90 200;animation:sf-rastro 2.4s linear infinite}#sofrer .rastro ellipse+ellipse{animation-duration:3.3s}
@keyframes sf-x{from{transform:translateX(calc(min(38vw,210px)*-1))}to{transform:translateX(min(38vw,210px))}}@keyframes sf-y{from{transform:translateY(-30px) scale(.62)}to{transform:translateY(34px) scale(1.12)}}
@keyframes sf-vira{0%{transform:none}50%,100%{transform:scaleX(-1)}}@keyframes sf-asa{to{transform:rotate(-34deg) scaleY(.8)}}@keyframes sf-rastro{to{stroke-dashoffset:-870}}@keyframes sf-gira{to{transform:rotate(1turn)}}
.tonto{animation:sf-volta 1.5s cubic-bezier(.3,0,.3,1),sf-tonto 5.5s 1.5s linear infinite;transform-origin:50% 50%}
@keyframes sf-volta{to{transform:rotate(1turn)}}
@keyframes sf-tonto{0%,100%{transform:none}12%{transform:translate(1.5%,-.8%) rotate(3.5deg) scale(.97)}25%{transform:translate(2%,.4%) rotate(5deg) scale(.95)}37%{transform:translate(.6%,1.3%) rotate(2deg) scale(.97)}50%{transform:none}62%{transform:translate(-1.5%,.8%) rotate(-3.5deg) scale(.97)}75%{transform:translate(-2%,-.4%) rotate(-5deg) scale(.95)}87%{transform:translate(-.6%,-1.3%) rotate(-2deg) scale(.97)}}
/* quase desmaiando: balança devagar, mais forte quanto menos Vida ou Mana (--z, de 0 a 1) */
.zonzo{transform-origin:50% 50%;animation:sf-zonzo 8s ease-in-out infinite}
@keyframes sf-zonzo{0%,100%{transform:none}20%{transform:translateY(calc(var(--z)*2.4%)) rotate(calc(var(--z)*2.6deg)) scale(calc(1 + var(--z)*.05))}45%{transform:translateY(calc(var(--z)*-1.4%)) rotate(calc(var(--z)*-1deg)) scale(calc(1 + var(--z)*.02))}70%{transform:translateY(calc(var(--z)*2.8%)) rotate(calc(var(--z)*-3deg)) scale(calc(1 + var(--z)*.06))}}
@media (prefers-reduced-motion:reduce){.tonto,.zonzo{animation:none}#sofrer .aves *{animation-play-state:paused!important}}`;
    document.head.append(s);
    caixa = document.createElement("div"); caixa.id = "sofrer"; caixa.setAttribute("aria-hidden", "true");
    quadro = document.createElement("canvas"); aves = document.createElement("div"); aves.className = "aves";
    aves.innerHTML = RASTRO + Array.from({ length: 7 }, (_, i) => `<b style="--i:${i}"${i % 2 ? ' class="e"' : ""}><i><u>${i % 2 ? ESTRELA : AVE}</u></i></b>`).join("");
    caixa.append(quadro, aves); por();
    new MutationObserver(por).observe(document.getElementById("mapa"), { attributeFilter: ["open"] });
    gl = quadro.getContext("webgl", { alpha: true, antialias: false, depth: false });
    if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function programa(nome) {
    if (prontos[nome] || !gl || gl.isContextLost()) return prontos[nome];
    const x = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, BASE + CENAS[nome]]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(nome, gl.getShaderInfoLog(s));
      gl.attachShader(x, s);
    }
    gl.bindAttribLocation(x, 0, "a"); gl.linkProgram(x);
    return prontos[nome] = { x, ...Object.fromEntries(["tela", "t", "f"].map(n => [n, gl.getUniformLocation(x, n)])) };
  }
  function desenhar(ms) {
    if (!gl) return;
    const fino = window.telaLenta ? 360 : Math.max(360, ...Object.keys(FINO).filter(n => agora[n] > .004 && Object.keys(CENAS).every(o => o === n || agora[o] < .004)).map(n => FINO[n]));
    const k = Math.min(devicePixelRatio || 1, fino / Math.min(caixa.clientWidth, caixa.clientHeight)), w = Math.round(caixa.clientWidth * k), a = Math.round(caixa.clientHeight * k);
    if (quadro.width !== w || quadro.height !== a) { quadro.width = w; quadro.height = a; }
    gl.viewport(0, 0, w, a); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const n in CENAS) { if (agora[n] < .004) continue; const x = programa(n); if (!x) continue; gl.useProgram(x.x); gl.uniform2f(x.tela, w, a); gl.uniform1f(x.t, 20 + ms / 1000 % 600); gl.uniform1f(x.f, agora[n]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  let conta = 0, desde = 0;
  function passo(ms) {
    // Trinta quadros seguidos lentos: os efeitos passam a usar menos pontos.
    if (!conta++) desde = ms; else if (conta > 30) { if (ms - desde > 30 * 30 && ms - desde < 5000) window.telaLenta = true; conta = 0; }
    const vivos = Object.keys(CENAS).filter(n => alvo[n] || agora[n] > .004), mexe = vivos.some(n => Math.abs(alvo[n] - agora[n]) > .004);
    if (!vivos.length) { for (const n in CENAS) agora[n] = 0; desenhar(ms); rodando = 0; return; }
    const passou = ms - antes, ritmo = mexe ? 30 : Math.max(...vivos.map(n => RITMO[n]));
    if (passou > 1000 / ritmo - 4) {
      const d = 1 - Math.exp(-Math.min(passou, 100) / 420); for (const n of vivos) agora[n] = quieto.matches ? alvo[n] : agora[n] + (alvo[n] - agora[n]) * d;
      antes = ms; desenhar(quieto.matches ? 0 : ms);
      if (quieto.matches && vivos.every(n => alvo[n])) { rodando = 0; return; }
    }
    rodando = requestAnimationFrame(passo);
  }
  // O que gira na contusão são as partes marcadas com data-gira.
  window.sofrer = (o = {}) => {
    if (!caixa) montar();
    for (const n of NOMES) alvo[n] = Math.max(0, Math.min(1, o[n] || 0));
    document.body.classList.toggle("sofrendo", NOMES.some(n => alvo[n])); document.body.classList.toggle("congelado", alvo.gelo > 0);
    aves.classList.toggle("tem", alvo.impacto > 0); for (const p of document.querySelectorAll("[data-gira]")) { p.classList.toggle("tonto", alvo.impacto > 0); p.classList.toggle("zonzo", alvo.escuro > 0); p.style.setProperty("--z", alvo.escuro); }
    if (!rodando) { conta = 0; antes = performance.now(); rodando = requestAnimationFrame(passo); }
  };
  // Para os testes: desenha um instante parado.
  sofrer.parado = o => { if (!caixa) montar(); for (const n of NOMES) alvo[n] = agora[n] = o[n] || 0; desenhar(4000); };
})();
