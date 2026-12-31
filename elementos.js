// Animação de tela cheia de cada elemento. Uso: animarElemento("fogo").
(() => {
  const NOMES = ["fogo", "agua", "ar", "terra", "luz", "trevas", "cura"], DURA = 2200;
  const VERTICE = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const DESENHO = `precision highp float;
uniform vec2 tela; uniform float t, p; uniform int qual;
float h(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x);}
vec2 h2(vec2 v){return vec2(h(v),h(v+71.7));}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 v){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(v);v=mat2(1.6,1.2,-1.2,1.6)*v;a*=.5;}return s;}
float faixa(float a,float b){return smoothstep(0.,a,p)*(1.-smoothstep(b,1.,p));}
#define S smoothstep
// b: 0 no centro, 1 na beira da tela
float beira(vec2 u,float alto){vec2 q=abs(u-vec2(.5,.5*alto))*2.*min(tela.x,tela.y*.8)/tela;return pow(pow(q.x,3.)+pow(q.y,3.),.3333);}
float fagulha(vec2 u,float s,float v,float q){vec2 g=vec2(u.x*s+.7*sin(t*1.5+u.y*5.),u.y*s-t*v),i=floor(g),w=fract(g)-.2-.6*h2(i);w=mat2(.8,.6,-.6,.8)*w;return step(1.-q,h(i+3.))*S(.13,.02,length(w*vec2(1.7,.8)));}
vec2 bolhas(vec2 u,float s,float v,float q){vec2 g=u*s+vec2(.3*sin(t*.9+u.y*4.),-t*v),i=floor(g);float j=h(i),R=.13+.2*h(i+4.);vec2 z=fract(g)-.5+.3*(h2(i)-.5);float l=length(z),e=s*.0034,b=step(1.-q,j);
  float br=S(R*.24,R*.06,length((z-vec2(-.38,.42)*R)*vec2(1.,1.5)))+.5*S(R*.16,R*.03,length(z-vec2(.42,-.45)*R));return b*vec2(max(S(e*2.,e*.5,abs(l-R+e*1.6))*.9,br),S(R,R-e*2.,l)*(.25+.75*pow(l/R,5.)));}
vec4 fogo(vec2 u,float alto){
  float sobe=faixa(.4,.55),e=beira(u,alto),y=u.y/alto;
  vec2 q=vec2(u.x*4.6,u.y*2.2-t*2.6); float r=fbm(q+vec2(fbm(q+t*.3)*1.6,0.)),r2=fbm(vec2(u.x*13.,u.y*5.-t*4.2)+r*2.);
  float f=r*1.9+(r2-.5)*.5+sobe*1.42-1.38-y*1.25+.75*S(.55,1.15,abs(u.x-.5)*2.*min(tela.x,tela.y*.8)/tela.x)*sobe*(1.-.5*y);
  float ca=min(f,.8)*.45+r*1.4+r2*1.0-1.15-.15*y;
  vec3 c=mix(vec3(.58,.08,.02),vec3(.97,.34,.04),S(0.,.45,f)); c=mix(c,vec3(1.,.66,.14),S(.12,.55,ca)); c=mix(c,vec3(1.,.94,.64),S(.55,.95,ca));
  float a=S(0.,.5,f)*mix(.46,.97,S(-.15,.42,ca)),ha=S(.2,1.2,e+.5*(1.-y))*.34*sobe; c=mix(vec3(.82,.24,.04),c,a/max(max(a,ha),.001)); a=max(a,ha);
  float b=max(fagulha(u,13.,5.,.14),fagulha(u,23.,7.,.12))*sobe; return vec4(mix(c,vec3(1.,.80,.36),b*(1.-.6*a)),max(a,b));}
vec4 agua(vec2 u,float alto){
  float nivel=mix(-.25,1.2,faixa(.42,.55))*alto;
  float o=nivel+.06*sin(u.x*5.+t*4.)+.03*sin(u.x*12.-t*6.)+.07*(fbm(vec2(u.x*4.+t,t))-.5),d=o-u.y;
  vec2 q=u*4.2+vec2(0.,t*.7); q+=.7*vec2(fbm(q+t*.5),fbm(q+9.-t*.4)); float z=fbm(q*.8+3.),l=pow(1.-abs(2.*fbm(q)-1.),12.),l2=pow(1.-abs(2.*fbm(q*1.9+5.)-1.),12.);
  float e=beira(u,alto),lu=S(.8,.0,abs(u.x-.5+.25*(u.y/alto-1.)+.10*sin(t*.6)))*pow(n(vec2((u.x+.35*u.y)*9.,t*.5)),2.)*u.y/alto;
  vec3 c=mix(vec3(.10,.50,.62),vec3(.015,.13,.28),clamp(d/alto*1.1+.35*(z-.5),0.,1.)); float a=mix(.46,.90,S(.15,1.1,e+.45*(z-.5)));
  c=mix(c,vec3(.62,.95,1.),min(1.,l*.75+l2*.35+lu*.7)); a=max(a,min(.92,l*.8+l2*.35));
  float cr=.05+.05*fbm(vec2(u.x*9.,t*2.)),esp=S(cr,.0,d-.06*fbm(u*24.+t*3.)); esp=max(esp,S(.55,.8,fbm(u*vec2(14.,26.)+vec2(t,t*2.)))*S(.22,.03,d)*.7); c=mix(c,mix(vec3(.62,.86,.92),vec3(1.),fbm(u*40.)*1.2),esp); a=max(a,esp*.95);
  vec2 b=bolhas(u,5.4,1.6,.30),b2=bolhas(u+4.,9.5,2.4,.18); float mi=max(b.y,b2.y),tr=max(b.x,b2.x); c=mix(c,vec3(.45,.85,.95),mi*.45); c=mix(c,vec3(.93,1.,1.),tr); a=max(a,tr*.9);
  a*=S(0.,.008,d); vec2 g=vec2(u.x*17.,(u.y-o)*17.+3.*t),i=floor(g); float r=length((fract(g)-.3-.4*h2(i))*vec2(1.2,.8)),go=step(.72,h(i))*S(.13,.06,r)*S(.0,-.02,d)*S(-.22,-.02,d)*faixa(.2,.7); c=mix(c,vec3(.75,.94,1.)+S(.05,.0,r),go); return vec4(c,max(a,go*.85));}
vec4 ar(vec2 u,float alto){
  float forte=faixa(.22,.6); vec2 v=u-vec2(.5,.5*alto); float r=length(v)+.02,an=atan(v.y,v.x)+1.9*log(r)+t*3.2; vec2 s=vec2(cos(an),sin(an));
  float a=fbm(s*2.6+vec2(r*2.,-t*.5)),f=pow(1.-abs(2.*fbm(s*8.+r*3.)-1.),9.),k=S(.45,.85,a)*.50+f*.85; k*=S(.10,.55,r)*forte;
  vec3 c=mix(vec3(.50,.70,.74),vec3(.97,1.,1.),clamp(f*1.3+k*.4,0.,1.)); float al=max(min(.90,k),S(.3,1.15,beira(u,alto))*.40*forte);
  float br=.5*exp(-abs(r-.10)*26.)*forte; c=mix(c,vec3(.95,1.,1.),br); al=max(al,br);
  for(int i=0;i<13;i++){float j=float(i),w=t*(2.2+h(vec2(j,1.)))+j*2.4,R=(.12+.065*j)*(1.+.12*sin(t*3.+j)); vec2 z=v-vec2(cos(-w),sin(-w))*R; float e=w*1.7+j; z=mat2(cos(e),-sin(e),sin(e),cos(e))*z; float vi=.45+.55*abs(sin(w*2.3)); z.y/=vi;
    float L=.030,x=z.x/L,la=.40*L*(1.-x*x)*(1.-.25*x),fo=S(.0015,-.0015,abs(z.y)-la)*step(abs(x),1.); vec3 cf=mix(vec3(.17,.33,.08),vec3(.62,.76,.26),S(-la,la,z.y))*(.65+.5*vi); cf=mix(cf,vec3(.85,.90,.50),S(.0016,.0,abs(z.y))*.7); c=mix(c,cf,fo*forte); al=max(al,fo*forte);}
  return vec4(c,al);}
vec4 terra(vec2 u,float alto){
  float bate=faixa(.1,.5); u.x+=.006*sin(t*70.)*bate; float sobe=faixa(.4,.58),e=beira(u,alto),ru=fbm(u*6.+2.);
  vec2 g=u*5.+(ru-.5)*.5,i=floor(g),f=fract(g); float d1=9.,d2=9.; vec2 id=vec2(0.),o=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=vec2(float(x),float(y)),w=k+.12+.76*h2(i+k)-f;float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+k;o=w;}else if(d<d2)d2=d;}
  float b=sqrt(d2)-sqrt(d1),ec=beira((id+.5)/5.,alto),ha=sobe*1.02-1.27+ec+.30*(h(id+2.)-.5)+.12*(1.-u.y/alto); float a=S(.0,.05,ha-.10*S(.10,.0,b));
  float gr=fbm(u*28.),gr2=fbm(u*75.),bi=S(.0,.22,b); vec3 no=normalize(vec3(-o*1.3+(vec2(gr,gr2)-.5)*1.4,.45+.4*bi)); float luz=.30+.95*max(0.,dot(no,normalize(vec3(-.5,.75,.5))));
  vec3 c=mix(vec3(.30,.24,.19),vec3(.52,.44,.34),h(id))*luz*(.65+.7*gr); c+=vec3(.55,.48,.38)*S(.16,.04,b)*S(.02,.05,b)*max(0.,dot(normalize(-o+.001),vec2(-.55,.83)))*.6;
  c=mix(c,vec3(.24,.34,.10)*(.45+.9*gr2)*luz*1.3,S(.52,.68,fbm(u*6.+7.))*.8); c*=S(.0,.10,b)*.88+.12;
  float so=S(-.16,.02,ha)*.55; c=mix(vec3(.05,.035,.025),c,a/max(max(a,so),.001)); a=max(a,so);
  for(int k=0;k<12;k++){float j=float(k),v=fract(h(vec2(j,3.))+p*1.3); vec2 z=vec2(.05+.9*h(vec2(j,1.)),alto*(.10+.75*h(vec2(j,2.)))+.30*v-.62*v*v),w=u-z; float q=t*(2.+3.*h(vec2(j,5.)))+j; w=mat2(cos(q),-sin(q),sin(q),cos(q))*w; float R=.008+.022*h(vec2(j,7.)),l=max(max(abs(w.x)*1.1,abs(w.y)),abs(w.x+w.y)*.78)-R,pe=S(.002,-.002,l)*sobe; c=mix(c,mix(vec3(.15,.11,.08),vec3(.66,.56,.42),S(-R,R,w.y-w.x*.5))*(.6+.8*n(w*150.+j)),pe); a=max(a,pe);}
  float po=S(.38,.85,fbm(u*3.4+vec2(t*.4,-t*.6)+ru))*faixa(.25,.6)*.62; c=mix(c,vec3(.60,.50,.37),po*(1.-.55*a)); return vec4(c,max(a,po));}
vec4 luzes(vec2 u,float alto){
  float f=faixa(.35,.5); vec2 v=u-vec2(.5,alto*.90); float r=length(v),an=atan(v.x,-v.y);
  float raio=.55*fbm(vec2(an*6.,t*.5))+.75*pow(n(vec2(an*14.+t*.30,3.)),2.)+.35*pow(n(vec2(an*37.-t*.45,8.)),2.);
  float k=(raio*exp(-r*.50)*2.5+.30*exp(-r*2.6)+.045/(r*r*9.+.05))*f; k=1.-exp(-k*1.25); vec3 c=mix(vec3(.86,.46,.08),vec3(1.,.93,.70),clamp(k*1.25-.1,0.,1.));
  float ha=S(.15,1.2,beira(u,alto))*.34*f; float a=max(k*.95,ha); c=mix(vec3(.30,.17,.05),c,k*.95/max(a,.001));
  float an2=S(.006,.0,abs(r-.17-.02*sin(t*2.)))+S(.004,.0,abs(r-.21-.02*sin(t*2.))); an2*=f*.8; c=mix(c,vec3(1.,.96,.80),min(1.,an2)); a=max(a,min(1.,an2)*.9);
  float b=0.; for(int w=0;w<2;w++){float s=8.+6.*float(w); vec2 g=vec2(u.x*s,u.y*s+t*(.7+.5*float(w))),i=floor(g),z=fract(g)-.5+.5*(h2(i)-.5); float vi=step(.76,h(i+1.))*pow(max(0.,sin(t*4.+h(i)*6.28)),2.); b+=vi*(S(.07,.0,length(z))+S(.30,.0,abs(z.x)+abs(z.y)*16.)+S(.30,.0,abs(z.y)+abs(z.x)*16.));}
  b=min(1.,b)*f; c=mix(c,vec3(1.,.97,.82),b); return vec4(c,max(a,b));}
vec4 trevas(vec2 u,float alto){
  float f=faixa(.45,.55); vec2 q=u*3.; q+=1.4*vec2(fbm(q+t*.7),fbm(q+5.-t*.6)); float s=fbm(q),e=beira(u,alto);
  float k=e*.95+s*1.15-1.75+f*1.52,a=S(.05,.95,k)*.97,fio=pow(1.-abs(2.*s-1.),9.)*S(.0,.7,k),nev=S(.4,.8,fbm(u*4.-vec2(0.,t*.4)+s));
  vec3 c=mix(vec3(.018,.010,.034),vec3(.115,.055,.19),nev)+vec3(.46,.20,.78)*fio*.75; a=max(a,.42*f*S(.0,.5,nev+.3)); a=max(a,fio*.8);
  float ol=0.,ha=0.,pu=0.; for(int i=0;i<5;i++){float j=float(i); vec2 z=u-vec2(.14+.72*h(vec2(j,4.)),alto*(.16+.15*j)); float T=.8+.5*h(vec2(j,6.)); z.x=abs(z.x)-.036*T; z.y+=-z.x*.35; float vi=S(.28+.03*j,.38+.03*j,p)*(1.-S(.64,.72,p)),pi=S(.0,.06,abs(fract(t*.45+h(vec2(j,8.)))-.5)); vec2 w=z/(.022*T); float la=.52*(1.-w.x*w.x)*pi,l=abs(w.y)-la;
    ol=max(ol,S(.10,-.10,l)*step(abs(w.x),1.)*vi); ha+=exp(-length(w)*.95)*vi; pu=max(pu,S(.16,.06,abs(w.x)*(1.+.8*abs(w.y)))*S(.05,-.05,l)*vi);}
  c=mix(c,vec3(.55,.16,.90),min(1.,ha*.75)); a=max(a,min(1.,ha*.6)); c=mix(c,vec3(1.,.72,.98),ol); c=mix(c,vec3(.10,.0,.16),pu); a=max(a,ol);
  float b=fagulha(u,15.,1.4,.12)*f; c=mix(c,vec3(.74,.45,1.),b*.8); return vec4(c,max(a,b*.8));}
float cruz(vec2 z,float s){z=abs(z);float a=.30*s;return min(max(z.x-a*(1.+.35*z.y/s),z.y-s),max(z.x-s,z.y-a*(1.+.35*z.x/s)));}
vec4 cura(vec2 u,float alto){
  float f=faixa(.3,.55),r=length((u-vec2(.5,.45*alto))*vec2(1.,.8)),x=u.x+.12*sin(u.y*2.4+t*1.4),nu=fbm(vec2(x*5.,u.y*1.1-t*1.2)),fi=pow(1.-abs(2.*fbm(vec2(x*7.,u.y*1.3-t*1.5))-1.),6.);
  vec3 c=mix(vec3(.05,.34,.20),vec3(.42,.80,.42),S(.3,.75,nu)); float a=(S(.20,1.15,beira(u,alto)+.5*(nu-.5))*.66+.12)*f; float g=clamp((.62*exp(-r*3.4)+fi*.55*S(.9,.1,abs(u.x-.5)*1.4))*f,0.,1.); c=mix(c,vec3(1.,.92,.60),g); a=max(a,g*.92);
  float an=0.; for(int i=0;i<3;i++){float v=fract(p*1.4+float(i)*.33),y=(u.y/alto-v)*alto; vec2 z=vec2((u.x-.5)*1.,y*3.4); an+=(S(.012,.0,abs(length(z)-.30))+.30*exp(-abs(length(z)-.30)*30.))*S(0.,.15,v)*S(1.,.7,v);} an=min(1.,an)*f*.8; c=mix(c,vec3(1.,.95,.70),an); a=max(a,an);
  float b=0.,br=0.,bo=0.; for(int i=0;i<10;i++){float j=float(i),s=.020+.030*h(vec2(j,2.)); vec2 z=u-vec2(.07+.86*h(vec2(j,7.))+.025*sin(t*3.+j),alto*(-.35+.75*h(vec2(j,9.))+p*(1.+.7*h(vec2(j,5.))))); float d=cruz(z,s); b=max(b,S(.002,-.002,d)); bo=max(bo,S(.0045,.001,abs(d+.004))); br+=exp(-max(d,0.)*42.)*.45;}
  c=mix(c,vec3(.75,1.,.62),min(1.,br)*f*.8); a=max(a,min(1.,br)*.7*f); c=mix(c,mix(vec3(.88,1.,.80),vec3(1.,.85,.42),bo),b*f); a=max(a,b*f);
  float fa=max(fagulha(u,12.,2.,.18),fagulha(u,21.,3.,.15))*f; c=mix(c,vec3(1.,.96,.68),fa); return vec4(c,max(a,fa));}
void main(){
  float menor=min(tela.x,tela.y*.8); vec2 u=gl_FragCoord.xy/menor; float alto=tela.y/menor;
  u.x-=(tela.x/menor-1.)*.5;
  vec4 c=qual==0?fogo(u,alto):qual==1?agua(u,alto):qual==2?ar(u,alto):qual==3?terra(u,alto):qual==4?luzes(u,alto):qual==5?trevas(u,alto):cura(u,alto);
  gl_FragColor=vec4(clamp(c.rgb,0.,1.)*c.a,c.a);}`;
  let quadro, gl, lugar, vez = 0;
  function preparar() {
    quadro = document.createElement("canvas");
    quadro.setAttribute("aria-hidden", "true");
    quadro.popover = "manual";
    quadro.style.cssText = "position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;pointer-events:none";
    gl = quadro.getContext("webgl", { alpha: true, antialias: false, depth: false });
    if (!gl) return;
    const programa = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, DESENHO]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(programa, s);
    }
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(programa);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(programa, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(programa, "a"), 2, gl.FLOAT, false, 0, 0);
    lugar = Object.fromEntries(["tela", "t", "p", "qual"].map(x => [x, gl.getUniformLocation(programa, x)]));
  }
  // parado: de 0 a 1, desenha só aquele momento (para os testes).
  window.animarElemento = (nome, parado) => {
    const qual = NOMES.indexOf(nome);
    if (qual < 0 || parado == null && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!quadro) preparar();
    if (!gl || gl.isContextLost()) return;
    // O popover fica acima das janelas abertas do site.
    document.body.append(quadro);
    quadro.showPopover();
    // Meia resolução: a imagem é macia e o celular aguenta. Se ele não acompanhar, diminui mais.
    const medir = () => {
      const escala = Math.min(1, (window.telaLenta ? 320 : 520) / Math.min(innerWidth, innerHeight));
      quadro.width = innerWidth * escala; quadro.height = innerHeight * escala;
      gl.viewport(0, 0, quadro.width, quadro.height); gl.uniform2f(lugar.tela, quadro.width, quadro.height);
    };
    medir(); gl.uniform1i(lugar.qual, qual);
    const minha = ++vez;
    let quadros = 0, inicio = null; // conta do segundo quadro, porque o primeiro pode demorar no celular
    const passo = agora => {
      if (minha !== vez) return;
      if (inicio !== null && ++quadros === 7 && !window.telaLenta && agora - inicio > 7 * 27) { window.telaLenta = true; medir(); }
      const p = parado ?? (inicio === null ? 0 : agora - inicio) / DURA;
      if (p >= 1) { quadro.remove(); return; }
      gl.uniform1f(lugar.t, 3 + p * DURA / 1000); gl.uniform1f(lugar.p, p);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (inicio === null && agora) { inicio = agora; if (parado == null) somDe(nome); }
      if (parado == null) requestAnimationFrame(passo);
    };
    passo(0);
  };
  // Monta o desenho antes do primeiro toque, para não travar na hora.
  window.animarElemento.preparar = () => { if (!quadro) preparar(); };
})();
