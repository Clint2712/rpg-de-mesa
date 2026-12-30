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
vec4 fogo(vec2 u,float alto){
  float sobe=faixa(.4,.55), y=u.y/alto;
  vec2 q=vec2(u.x*3.2,u.y*1.7-t*2.6);
  float r=fbm(q+vec2(fbm(q+t*.3)*1.6,0.));
  float f=r*1.75+sobe*1.75-1.05-y*1.35;
  vec3 c=mix(vec3(.45,.02,.0),vec3(.95,.24,.02),smoothstep(0.,.35,f));
  float calor=min(f,.8)*.55+r*1.5-.55-y*.25;
  c=mix(c,vec3(1.,.62,.1),smoothstep(.25,.7,calor)); c=mix(c,vec3(1.,.93,.6),smoothstep(.68,1.05,calor));
  float a=smoothstep(0.,.22,f);
  vec2 g=vec2(u.x*13.,u.y*13.-t*7.); vec2 i=floor(g); vec2 k=fract(g)-.2-.6*h2(i);
  float b=step(.93,h(i+3.))*smoothstep(.13,.0,length(k))*sobe;
  return vec4(mix(c,vec3(1.,.75,.25),b*(1.-a)),max(a,b));}
vec4 agua(vec2 u,float alto){
  float nivel=mix(-.25,1.25,faixa(.42,.55))*alto;
  float o=nivel+.07*sin(u.x*5.+t*4.)+.035*sin(u.x*12.-t*6.)+.05*(fbm(vec2(u.x*4.+t,t))-.5);
  float d=o-u.y;
  vec2 q=u*5.+vec2(0.,t*.9); q+=.6*vec2(fbm(q+t*.6),fbm(q+9.-t*.5));
  float l=pow(1.-abs(2.*fbm(q)-1.),9.);
  vec3 c=mix(vec3(.12,.62,.82),vec3(.01,.12,.34),clamp(d/alto*1.3,0.,1.))+l*vec3(.3,.6,.65);
  float esp=smoothstep(.09,.0,d-.05*fbm(u*22.+t*3.))*step(0.,d);
  c=mix(c,vec3(.92,.99,1.),esp);
  vec2 g=vec2(u.x*9.,u.y*9.-t*3.); vec2 i=floor(g); float raio=.1+.16*h(i+5.), m=length(fract(g)-.3-.4*h2(i));
  c+=step(.82,h(i))*smoothstep(.04,.0,abs(m-raio))*.5;
  return vec4(c,smoothstep(0.,.01,d)*.93);}
vec4 ar(vec2 u,float alto){
  float forte=faixa(.22,.6); vec2 c0=vec2(.5,.5*alto), v=u-c0;
  float r=length(v)+.02, an=atan(v.y,v.x)+1.9*log(r)+t*3.2;
  vec2 s=vec2(cos(an),sin(an));
  float a=fbm(s*2.6+vec2(r*2.,-t*.5)), f=pow(1.-abs(2.*fbm(s*7.+r*3.)-1.),5.);
  float k=smoothstep(.42,.85,a)*.75+f*.75;
  k*=smoothstep(.03,.3,r)*forte;
  vec3 c=mix(vec3(.55,.8,.86),vec3(.98,1.,1.),f);
  float folha=0.;
  for(int i=0;i<16;i++){float j=float(i);float w=t*(2.2+h(vec2(j,1.)))+j*2.4;float R=(.12+.055*j)*(1.+.12*sin(t*3.+j));
    vec2 z=v-vec2(cos(-w),sin(-w))*R; float e=w*1.7+j; z=mat2(cos(e),-sin(e),sin(e),cos(e))*z; folha=max(folha,smoothstep(.0,-.004,length(z*vec2(1.,2.6))-.022));}
  c=mix(c,vec3(.45,.72,.28),folha*forte);
  return vec4(c,clamp(max(k,folha*forte)+.16*forte,0.,.95));}
vec4 terra(vec2 u,float alto){
  u.x+=.008*sin(t*70.)*faixa(.1,.5); float sobe=faixa(.4,.58);
  vec2 g=u*5.5, i=floor(g), f=fract(g); float d1=9., d2=9.; vec2 id=vec2(0.), o=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=vec2(float(x),float(y)),w=k+.12+.76*h2(i+k)-f;float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+k;o=w;}else if(d<d2)d2=d;}
  float borda=sqrt(d2)-sqrt(d1), centro=(id.y+.5)/5.5/alto;
  float ha=sobe*1.5-centro-.22*h(id+2.);
  float luz=.62+.5*dot(normalize(vec3(-o,.55)),normalize(vec3(-.5,.8,.5)));
  float tx=fbm(u*26.)*.5+fbm(u*70.)*.25;
  vec3 c=mix(vec3(.36,.23,.13),vec3(.56,.43,.27),h(id))*luz*(.62+tx);
  c=mix(c,vec3(.25,.42,.13)*(.6+tx),smoothstep(.5,.75,fbm(u*7.+3.))*.75);
  c*=smoothstep(.0,.16,borda); c=mix(vec3(1.,.5,.12),c,smoothstep(.0,.07,borda+.03*tx+.02));
  float a=smoothstep(0.,.08,ha);
  float po=fbm(u*4.+vec2(t*.5,-t*.8))*faixa(.3,.6)*.85*(1.-.5*u.y/alto);
  return vec4(mix(vec3(.55,.42,.27),c,a),max(a,po*.8));}
vec4 luzes(vec2 u,float alto){
  float f=faixa(.35,.5); vec2 v=u-vec2(.5,alto*.86); float r=length(v), an=atan(v.x,-v.y);
  float raio=.55*fbm(vec2(an*7.,t*.6))+.6*pow(n(vec2(an*16.+t*.35,3.)),2.)+.3*n(vec2(an*34.-t*.5,8.));
  float k=raio*exp(-r*.55)*1.35+.36*exp(-r*2.2)+.09/(r*r*9.+.07);
  k*=f; vec3 c=mix(vec3(1.,.58,.08),vec3(1.,.95,.72),clamp(k*k*1.1,0.,1.));
  vec2 g=vec2(u.x*11.,u.y*11.+t*.8), i=floor(g); vec2 z=fract(g)-.5+.5*(h2(i)-.5);
  float b=step(.8,h(i+1.))*pow(max(0.,sin(t*4.+h(i)*6.28)),2.)*(smoothstep(.09,0.,length(z))+smoothstep(.3,0.,abs(z.x)+abs(z.y)*14.)+smoothstep(.3,0.,abs(z.y)+abs(z.x)*14.));
  return vec4(c+b*.4,clamp(k+b*f,0.,.98));}
vec4 trevas(vec2 u,float alto){
  float f=faixa(.45,.55); vec2 v=(u-vec2(.5,.5*alto))/vec2(1.,alto); float r=length(v)*1.45;
  vec2 q=u*3.; q+=1.4*vec2(fbm(q+t*.7),fbm(q+5.-t*.6)); float s=fbm(q);
  float k=r+s*1.3-1.75+f*2.1, a=smoothstep(.35,1.,k);
  float fio=pow(1.-abs(2.*s-1.),7.);
  vec3 c=vec3(.03,.008,.06)+vec3(.36,.1,.62)*fio*.85+vec3(.2,.03,.35)*smoothstep(1.,.45,k)*.8;
  float olhos=0.; for(int i=0;i<5;i++){float j=float(i);vec2 z=u-vec2(.14+.72*h(vec2(j,4.)),alto*(.16+.15*j));z.x=abs(z.x)-.034;z.y+=z.x*.35;
    olhos=max(olhos,smoothstep(.0,-.004,length(z*vec2(1.,2.1))-.015)*smoothstep(.3+.03*j,.4+.03*j,p)*(1.-smoothstep(.62,.7,p)));}
  c=mix(c,vec3(.95,.45,1.),olhos);
  return vec4(c,max(a*.98,olhos));}
float cruz(vec2 z,float s){z=abs(z);float a=.32*s;return min(max(z.x-a,z.y-s),max(z.x-s,z.y-a));}
vec4 cura(vec2 u,float alto){
  float f=faixa(.3,.55), y=u.y/alto; vec3 c=mix(vec3(.12,.55,.3),vec3(1.,.93,.6),smoothstep(.2,.9,1.-length(u-vec2(.5,.45*alto))*1.1));
  float x=u.x+.12*sin(u.y*2.4+t*1.4); float k=(.42+.5*pow(fbm(vec2(x*6.,u.y*.9-t*1.5)),1.6))*f;
  k+=.45*exp(-3.*length(u-vec2(.5,.45*alto)))*f; float b=0., br=0.;
  for(int i=0;i<16;i++){float j=float(i),s=.022+.045*h(vec2(j,2.));vec2 z=u-vec2(.05+.9*h(vec2(j,7.))+.025*sin(t*3.+j),alto*(-.35+.75*h(vec2(j,9.))+p*(1.+.7*h(vec2(j,5.)))));float d=cruz(z,s);
    b=max(b,smoothstep(.004,-.004,d));br+=exp(-max(d,0.)*38.)*.4;}
  c=mix(c+br*vec3(.5,.55,.3)*f,vec3(1.,1.,.94),b*f);
  return vec4(c,clamp(max(k+br*.45*f,b*f),0.,.97));}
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
    // Meia resolução: a imagem é macia e o celular aguenta.
    const escala = Math.min(1, 520 / Math.min(innerWidth, innerHeight));
    quadro.width = innerWidth * escala; quadro.height = innerHeight * escala;
    gl.viewport(0, 0, quadro.width, quadro.height);
    gl.uniform2f(lugar.tela, quadro.width, quadro.height); gl.uniform1i(lugar.qual, qual);
    const minha = ++vez;
    let inicio = null; // conta do segundo quadro, porque o primeiro pode demorar no celular
    const passo = agora => {
      if (minha !== vez) return;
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
