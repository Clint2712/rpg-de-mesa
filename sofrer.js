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
      float bate=pow(max(0.,sin(t*3.6)),6.)+.6*pow(max(0.,sin(t*3.6-.9)),6.);float al=f*(1.02+.05*bate);
      float z=fbm(u*3.4+vec2(0.,t*.03));float x=al+(z-.5)*.55*min(1.,f*3.)-e;
      float co=u.x*13.,id=floor(co),k=fract(co)-.5;float de=(.12+.62*h(vec2(id,4.)))*(.25+f)*(.75+.25*sin(t*.35+id))*m.y*2.;float topo=m.y-u.y;
      float la=(.16+.16*h(vec2(id,9.)))*(1.+.4*exp(-pow((topo-de+.03)/.06,2.)));la*=sqrt(1.-pow(1.-clamp((de-topo)/.03,0.,1.),2.));float pinga=S(la,la-.10,abs(k+.12*sin(u.y*9.+id)))*step(.01,la)*step(.35,h(vec2(id,2.)));
      float corpo=S(.0,.16,x),a=corpo*mix(.6,.86,S(.05,.6,x));float beira=S(.10,.0,abs(x-.03))*S(0.,.05,f);
      vec3 c=mix(vec3(.62,.02,.02),vec3(.20,.0,.01),S(.0,.55,x+.3*(z-.5)));c=mix(c,vec3(.85,.07,.05),beira*.6);
      c*=.75+.5*fbm(u*7.+3.);
      vec3 cp=mix(vec3(.50,.01,.01),vec3(.95,.35,.30),S(.05,.0,abs(k+.12*sin(u.y*9.+id)+.07))*.55);c=mix(c,cp,pinga*(1.-corpo*.75));a=max(a,pinga*.94);
      float halo=S(al+.5,al-.1,e)*.34*(1.+.35*bate)*min(1.,f*3.);c=mix(vec3(.55,.0,.0),c,a/max(max(a,halo),.001));return vec4(c,max(a,halo));}`,
    veneno: `vec4 cena(vec2 u,vec2 m,float e){
      vec2 w=vec2(fbm(u*2.6+t*.11),fbm(u*2.6+7.-t*.09));float z=fbm(u*3.+w*1.7+vec2(0.,-t*.10));
      float x=f*1.04+(z-.5)*.75*min(1.,f*3.)-e;float corpo=S(-.02,.30,x);
      float v=pow(1.-abs(2.*fbm(u*4.+w*2.2+t*.05)-1.),7.);
      vec3 c=mix(vec3(.02,.17,.03),vec3(.30,.72,.10),z*z*1.9);c+=v*vec3(.30,.55,.08)*.7;float a=corpo*mix(.5,.82,S(.1,.7,x));
      for(int k=0;k<2;k++){float s=8.+float(k)*7.;vec2 g=u*s+vec2(.35*sin(t*.9+u.y*4.),-t*(.55+.35*float(k)));vec2 i=floor(g);float j=h(i+float(k)*9.);float R=.12+.22*j;vec2 q=fract(g)-.5+.22*(h2(i)-.5);float r=length(q);
        float b=step(.8,j)*S(-.12,.05,x);float aro=S(.05,.0,abs(r-R))*b,den=S(R,R-.05,r)*b;c=mix(c,vec3(.42,.86,.18),den*.45);c=mix(c,vec3(.80,1.,.45),aro*.85+S(.07,.0,length(q-vec2(-.4,.4)*R))*b);a=max(a,max(aro*.9,den*.6));}
      float halo=S(f+.55,f-.1,e)*.30*min(1.,f*3.);c=mix(vec3(.10,.45,.05),c,a/max(max(a,halo),.001));return vec4(c,max(a,halo));}`,
    gelo: `vec4 cena(vec2 u,vec2 m,float e){
      float z=fbm(u*5.);float x=f*.92+(z-.5)*.5-e;
      vec2 g=u*4.2+z*.35,i=floor(g),r=fract(g);float d1=9.,d2=9.;vec2 id=vec2(0.),o=vec2(0.);
      for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec2 q=vec2(float(k),float(y)),w=q+.1+.8*h2(i+q)-r;w=mat2(.9,.5,-.5,.9)*w*vec2(1.,.6);float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+q;o=w;}else if(d<d2)d2=d;}
      float b=sqrt(d2)-sqrt(d1),cel=S(-.10,.14,x+.30*(h(id)-.5));float luz=.5+.5*dot(normalize(vec3(-o,.5)),normalize(vec3(-.4,.8,.45)));
      vec2 q=u*7.+1.6*z;float gi=6.28*h(id+5.);q=mat2(cos(gi),sin(gi),-sin(gi),cos(gi))*q;float pena=pow(1.-abs(2.*fbm(vec2(q.x*.7,q.y*4.))-1.),4.)*.5+pow(1.-abs(2.*fbm(vec2(q.y*.7,q.x*4.)+5.)-1.),4.)*.5;
      vec3 c=mix(vec3(.22,.50,.72),vec3(.80,.94,1.),luz*.75+.25*h(id+3.));c=mix(vec3(.96,1.,1.),c,S(.0,.07,b));c=c*.86+pena*.22;
      float a=cel*mix(.45,.86,S(.0,.6,x));a=max(a,cel*S(.05,.0,b)*.95);
      float gea=S(-.55,.25,x)*(.22+.55*pena)*(1.-cel);c=mix(c,vec3(.88,.97,1.),1.-cel);a=max(a,gea);
      float ra=1.-abs(2.*fbm(u*2.3+3.)-1.);ra=S(.965,.995,ra)*f*.75;c=mix(c,vec3(1.),ra);a=max(a,ra);
      float br=pow(max(0.,sin(t*1.3+40.*h(id))),24.)*S(.9,1.,luz)*cel;c+=br*.5;return vec4(c,max(a,.13*f));}`,
    fogo: `vec4 cena(vec2 u,vec2 m,float e){
      float al=m.y*2.*(.12+.40*f),y=(u.y+m.y)/al,lado=(m.x-abs(u.x));
      vec2 q=vec2(u.x*5.2,u.y*2.3-t*2.1);float r=fbm(q+vec2(fbm(q+t*.25)*1.5,0.));
      float baixo=r*2.1+.35-y*1.35,ll=.05+.26*f;float cano=r*1.7+.35-lado/ll*1.05-S(.1,1.,(u.y+m.y)/(2.*m.y))*(.75-.55*f);
      float x=max(baixo,cano)-(1.-S(0.,.25,f))*.9;
      vec3 c=mix(vec3(.45,.02,.0),vec3(.95,.24,.02),S(0.,.35,x));float ca=min(x,.8)*.45+r*2.3-1.15-.15*y;c=mix(c,vec3(1.,.62,.1),S(.25,.7,ca));c=mix(c,vec3(1.,.93,.6),S(.7,1.05,ca));
      c*=.55+.9*S(.25,.6,r);float a=S(0.,.25,x)*.9;
      for(int k=0;k<2;k++){float s=9.+float(k)*8.;vec2 g=vec2(u.x*s+.5*sin(t*1.5+u.y*5.),u.y*s-t*(3.+2.*float(k)));vec2 i=floor(g),w=fract(g)-.2-.6*h2(i);float b=step(1.-.10*f-.02,h(i+3.))*S(.13,.0,length(w));c=mix(c,vec3(1.,.75,.25),b*(1.-a));a=max(a,b);}
      float br=.75+.25*n(vec2(t*6.,1.));float halo=S(.75,.0,e)*(.18+.30*f)*br;c=mix(vec3(.90,.22,.02),c,a/max(max(a,halo),.001));return vec4(c,max(a,halo));}`,
    // pouca Vida ou pouca Mana: quase desmaiando, a vista escurece e as pálpebras pesam, sobem e descem
    escuro: `vec4 cena(vec2 u,vec2 m,float e){float bate=pow(max(0.,sin(t*3.)),8.)+.6*pow(max(0.,sin(t*3.-.8)),8.);float z=fbm(u*2.2+t*.06);
      float x=f*1.05+(z-.5)*.35*f+.05*f*bate-e;float borda=S(-.45,.45,x)*mix(.95,.4,clamp(e,0.,1.));
      float s=t*1.25+.8*sin(t*.31);float pesa=pow(max(0.,sin(s)),2.)+.35*pow(max(0.,sin(s*2.3+1.)),4.);float fecha=f*(.14+.72*min(1.,pesa));
      float lado=u.x/m.x,y=abs(u.y+.03*m.y*sin(t*.7))/m.y;float palpebra=S(-.16,.10,y-(1.12-fecha)+.16*lado*lado)*S(0.,.25,f);
      return vec4(.02,.012,.018,max(borda,palpebra*.96));}`
  };
  const NOMES = [...Object.keys(CENAS), "impacto"], RITMO = { escuro: 24, corte: 24, veneno: 24, gelo: 8, fogo: 30 }; // imagens por segundo
  const alvo = {}, agora = {}, prontos = {}; for (const n of NOMES) alvo[n] = agora[n] = 0;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let caixa, quadro, gl, aves, rodando = 0, antes = 0;
  const AVE = `<svg viewBox="0 0 64 44" aria-hidden="true"><path class="rabo" d="M14 26 1 18l3 8-3 7z" fill="#e0a021" stroke="#4a2d05" stroke-width="2" stroke-linejoin="round"/><ellipse cx="29" cy="27" rx="18" ry="13" fill="#ffd34d" stroke="#4a2d05" stroke-width="2"/><circle cx="46" cy="17" r="11" fill="#ffd34d" stroke="#4a2d05" stroke-width="2"/><path d="m56 14 7 4-8 4z" fill="#f07a1a" stroke="#4a2d05" stroke-width="1.6" stroke-linejoin="round"/><circle cx="49" cy="14" r="3.4" fill="#fff"/><circle cx="50" cy="14.5" r="1.8" fill="#1b1005"/><path class="asa" d="M34 24C30 6 18 1 10 4c2 9 7 18 16 22z" fill="#f2b32c" stroke="#4a2d05" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const ESTRELA = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="m20 2 5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z" fill="#fff1a8" stroke="#8a5a0a" stroke-width="2" stroke-linejoin="round"/></svg>`;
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
#sofrer .aves svg{display:block;width:52px;margin:-20px 0 0 -26px;filter:drop-shadow(0 3px 3px #0008)}#sofrer .aves .e svg{width:26px;margin:-13px 0 0 -13px;animation:sf-gira 2.6s linear infinite}
#sofrer .asa{transform-origin:30px 25px;animation:sf-asa .22s infinite alternate ease-in-out}
@keyframes sf-x{from{transform:translateX(calc(min(38vw,210px)*-1))}to{transform:translateX(min(38vw,210px))}}@keyframes sf-y{from{transform:translateY(-30px) scale(.62)}to{transform:translateY(34px) scale(1.12)}}
@keyframes sf-vira{0%{transform:none}50%,100%{transform:scaleX(-1)}}@keyframes sf-asa{to{transform:scaleY(-.55) rotate(8deg)}}@keyframes sf-gira{to{transform:rotate(1turn)}}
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
    aves.innerHTML = Array.from({ length: 7 }, (_, i) => `<b style="--i:${i}"${i % 2 ? ' class="e"' : ""}><i><u>${i % 2 ? ESTRELA : AVE}</u></i></b>`).join("");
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
    const k = Math.min(1, 360 / Math.min(caixa.clientWidth, caixa.clientHeight)), w = Math.round(caixa.clientWidth * k), a = Math.round(caixa.clientHeight * k);
    if (quadro.width !== w || quadro.height !== a) { quadro.width = w; quadro.height = a; }
    gl.viewport(0, 0, w, a); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const n in CENAS) { if (agora[n] < .004) continue; const x = programa(n); if (!x) continue; gl.useProgram(x.x); gl.uniform2f(x.tela, w, a); gl.uniform1f(x.t, 20 + ms / 1000 % 600); gl.uniform1f(x.f, agora[n]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  function passo(ms) {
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
    document.body.classList.toggle("sofrendo", NOMES.some(n => alvo[n]));
    aves.classList.toggle("tem", alvo.impacto > 0); for (const p of document.querySelectorAll("[data-gira]")) { p.classList.toggle("tonto", alvo.impacto > 0); p.classList.toggle("zonzo", alvo.escuro > 0); p.style.setProperty("--z", alvo.escuro); }
    if (!rodando) { antes = performance.now(); rodando = requestAnimationFrame(passo); }
  };
  // Para os testes: desenha um instante parado.
  sofrer.parado = o => { if (!caixa) montar(); for (const n of NOMES) alvo[n] = agora[n] = o[n] || 0; desenhar(4000); };
})();
